import { synchroniser } from "@/lib/game";
import { isRunningInExpoGo } from "expo";
import * as Location from "expo-location";
import { Platform, Vibration } from "react-native";

// Le suivi de la partie : il envoie ma position et reçoit l'état du jeu.
// Écran allumé, c'est un minuteur qui le déclenche (use-game.ts).
// Écran éteint, Android arrête les minuteurs : c'est chaque nouvelle position
// GPS qui le déclenche, grâce à la tâche définie en bas de ce fichier.

export type Position = { latitude: number; longitude: number };
export type Role = "hunter" | "runner";
export type Cercle = Position & { rayon: number };

// precision : 0 = position exacte (un point), sinon rayon du cercle flou en mètres
export type Joueur = Position & {
  id: string;
  pseudo: string;
  role: Role;
  precision: number;
};

export type Resultat = {
  id: string;
  pseudo: string;
  role: Role;
  gagne: boolean;
  attrape: boolean;
  extrait: boolean;
};

export type Etat = {
  status: "waiting" | "playing" | "finished";
  gagnant: Role | null;
  role: Role | null;
  attrape: boolean;
  extrait: boolean;
  avanceRestante: number;
  tempsRestant: number;
  prochaineRevelation: number | null; // null pendant le DeathTime
  deathTime: boolean;
  runnersLibres: number;
  proximite: number;
  zone: Cercle | null;
  extractionDans: number | null; // null en mode temps
  extraction: Cercle | null; // null tant qu'elle n'est pas apparue
  joueurs: Joueur[];
  resultats: Resultat[]; // rempli à la fin
};

// ---------- Ce que l'écran affiche ----------

type Suivi = {
  gameId: string;
  etat: Etat | null;
  recuLe: number;
  erreur: string;
};
const VIDE: Suivi = { gameId: "", etat: null, recuLe: 0, erreur: "" };

let suivi = VIDE;
const abonnes = new Set<() => void>();

export const lireSuivi = () => suivi;

export function abonner(prevenir: () => void) {
  abonnes.add(prevenir);
  return () => {
    abonnes.delete(prevenir);
  };
}

function publier(nouveau: Suivi) {
  suivi = nouveau;
  abonnes.forEach((prevenir) => prevenir());
}

// ---------- L'échange avec la base ----------

let position: Position | null = null;
let positionLe = 0; // heure de cette position
let debut = 0; // heure du dernier échange commencé
let enCours = false;

export function noterPosition(nouvelle: Position | null) {
  if (!nouvelle) return;
  position = nouvelle;
  positionLe = Date.now();
}

export async function echanger(gameId: string) {
  const maintenant = Date.now();
  // Au plus un échange toutes les 3 secondes, et un seul à la fois.
  // Au bout de 12 secondes sans réponse, on considère qu'il est perdu.
  if (maintenant - debut < (enCours ? 12000 : 3000)) return;
  debut = maintenant;
  enCours = true;

  // Une position de plus d'une minute est trop vieille pour être envoyée
  const recente = maintenant - positionLe < 60000 ? position : null;
  const { data, error } = await synchroniser(gameId, recente);
  if (debut !== maintenant) return; // un échange plus récent a pris la suite
  enCours = false;

  const ancien = suivi.gameId === gameId ? suivi : { ...VIDE, gameId };
  if (data) {
    publier({ gameId, etat: data, recuLe: Date.now(), erreur: "" });
    vibrer(data.proximite);
    // Partie finie, ou joueur éliminé ou extrait : plus besoin de le localiser
    if (data.status === "finished" || data.attrape || data.extrait) {
      await arreterArrierePlan();
    }
  } else {
    // Une erreur avec un code vient de la base, sinon c'est le réseau
    const erreur = error?.code
      ? error.message
      : "Connexion perdue, nouvel essai…";
    publier({ ...ancien, erreur });
  }
}

// ---------- La vibration ----------

// Chaque échange lance environ 4 secondes de vibrations, jusqu'au suivant.
// Si la connexion se perd, elles s'arrêtent donc toutes seules.
// [pause, vibration, pause, vibration…] en millisecondes
const VIBRATIONS: Record<number, number[]> = {
  1: [0, 200], // hunter à moins de 100 m
  2: [0, 200, 1800, 200], // moins de 50 m
  3: [0, 200, 500, 200, 500, 200, 500, 200, 500, 200, 500, 200], // moins de 25 m
};

function vibrer(proximite: number) {
  const rythme = VIBRATIONS[proximite];
  if (rythme) Vibration.vibrate(rythme);
}

// ---------- L'écran éteint (APK seulement) ----------

const TACHE = "suivi-manhunt";
const CLE = "manhunt-partie-suivie";
// Expo Go ne permet pas la position en arrière-plan sur Android
const ARRIERE_PLAN = Platform.OS === "android" && !isRunningInExpoGo();

// À appeler écran allumé, une fois la localisation autorisée
export async function demarrerArrierePlan(gameId: string) {
  if (!ARRIERE_PLAN) return;
  localStorage.setItem(CLE, gameId);
  try {
    await Location.startLocationUpdatesAsync(TACHE, {
      accuracy: Location.Accuracy.High,
      timeInterval: 4000,
      distanceInterval: 0,
      foregroundService: {
        notificationTitle: "Manhunt : partie en cours",
        notificationBody: "Ta position est partagée, même écran éteint.",
      },
    });
  } catch (e) {
    console.warn("Suivi écran éteint impossible :", e);
  }
}

export async function arreterArrierePlan() {
  if (!ARRIERE_PLAN) return;
  localStorage.removeItem(CLE);
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TACHE)) {
      await Location.stopLocationUpdatesAsync(TACHE);
    }
  } catch (e) {
    console.warn("Arrêt du suivi impossible :", e);
  }
}

// Quand le joueur quitte volontairement la partie
export async function quitterSuivi() {
  Vibration.cancel();
  position = null;
  debut = 0; // ignore une réponse qui arriverait encore
  enCours = false;
  publier(VIDE);
  await arreterArrierePlan();
}

// Android appelle cette tâche à chaque nouvelle position, même écran éteint.
// Elle doit être définie dès l'ouverture de l'app, d'où l'import dans _layout.tsx.
if (ARRIERE_PLAN) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const TaskManager = require("expo-task-manager");
  TaskManager.defineTask(
    TACHE,
    async ({
      data,
      error,
    }: {
      data?: { locations: Location.LocationObject[] };
      error: unknown;
    }) => {
      const gameId = localStorage.getItem(CLE);
      if (!gameId) return arreterArrierePlan();
      const derniere = data?.locations.at(-1);
      if (error || !derniere) return;
      noterPosition({
        latitude: derniere.coords.latitude,
        longitude: derniere.coords.longitude,
      });
      await echanger(gameId);
    },
  );
}
