import type { Position } from "@/hooks/use-location";
import { useVibration } from "@/hooks/use-vibration";
import { distanceMetres, synchroniser } from "@/lib/game";
import { useEffect, useRef, useState } from "react";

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

// Garde l'état de la partie à jour : un échange avec la base toutes les 4 secondes
export function useGame(gameId: string, position: Position | null) {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [recuLe, setRecuLe] = useState(0);
  const [maintenant, setMaintenant] = useState(0);
  const [erreur, setErreur] = useState("");
  const dernierePosition = useRef(position);

  useEffect(() => {
    dernierePosition.current = position;
  }, [position]);

  // Échange avec la base. En cas de coupure, on réessaie tout seul.
  useEffect(() => {
    let actif = true;
    let attente: ReturnType<typeof setTimeout>;

    async function boucle() {
      const { data, error } = await synchroniser(
        gameId,
        dernierePosition.current,
      );
      if (!actif) return;
      if (data) {
        setEtat(data);
        setRecuLe(Date.now());
        setMaintenant(Date.now());
      }
      // Une erreur avec un code vient de la base, sinon c'est le réseau
      if (!error) setErreur("");
      else if (error.code) setErreur(error.message);
      else setErreur("Connexion perdue, nouvel essai…");
      if (data?.status !== "finished") attente = setTimeout(boucle, 4000);
    }
    boucle();

    return () => {
      actif = false;
      clearTimeout(attente);
    };
  }, [gameId]);

  // Fait avancer les compteurs chaque seconde entre deux échanges
  useEffect(() => {
    const horloge = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(horloge);
  }, []);

  // Vibre selon la distance du hunter. S'arrête si la connexion est perdue.
  useVibration(erreur === "" ? (etat?.proximite ?? 0) : 0);

  const ecoule = Math.max(0, (maintenant - recuLe) / 1000);
  const decompte = (secondes: number) => Math.max(0, secondes - ecoule);

  // Pendant l'avance, le minuteur de la partie ne bouge pas encore
  const avanceRestante = decompte(etat?.avanceRestante ?? 0);
  const tempsRestant =
    avanceRestante > 0
      ? (etat?.tempsRestant ?? 0)
      : decompte((etat?.tempsRestant ?? 0) + (etat?.avanceRestante ?? 0));

  // Mètres entre moi et le bord de la zone : négatif si je suis dehors
  const zone = etat?.zone ?? null;
  const distanceBord =
    zone && position
      ? Math.round(zone.rayon - distanceMetres(zone, position))
      : null;

  return {
    etat,
    erreur,
    avanceRestante,
    tempsRestant,
    prochaineRevelation:
      etat?.prochaineRevelation == null
        ? null
        : decompte(etat.prochaineRevelation),
    extractionDans:
      etat?.extractionDans == null ? null : decompte(etat.extractionDans),
    zone,
    distanceBord,
    horsZone: distanceBord !== null && distanceBord < 0,
  };
}
