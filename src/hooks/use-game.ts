import { distanceMetres } from "@/lib/game";
import {
    abonner,
    demarrerArrierePlan,
    echanger,
    lireSuivi,
    noterPosition,
    type Position,
} from "@/lib/suivi";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";

// Garde l'état de la partie à jour : un échange avec la base toutes les 4 secondes
export function useGame(gameId: string, position: Position | null) {
  const suivi = useSyncExternalStore(abonner, lireSuivi);
  const [maintenant, setMaintenant] = useState(0);
  const { etat, recuLe, erreur } =
    suivi.gameId === gameId ? suivi : { etat: null, recuLe: 0, erreur: "" };
  const fini = etat?.status === "finished";

  useEffect(() => noterPosition(position), [position]);

  // Écran allumé : un échange régulier, et un tout de suite au retour dans l'app
  useEffect(() => {
    if (fini) return;
    echanger(gameId);
    const minuteur = setInterval(() => echanger(gameId), 4000);
    const retour = AppState.addEventListener("change", (etatApp) => {
      if (etatApp === "active") echanger(gameId);
    });
    return () => {
      clearInterval(minuteur);
      retour.remove();
    };
  }, [gameId, fini]);

  // Écran éteint : la suite est assurée par la tâche de suivi.ts
  const aSuivre =
    position !== null &&
    etat?.status === "playing" &&
    !etat.attrape &&
    !etat.extrait;
  useEffect(() => {
    if (aSuivre) demarrerArrierePlan(gameId);
  }, [aSuivre, gameId]);

  // Fait avancer les compteurs chaque seconde entre deux échanges
  useEffect(() => {
    const horloge = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(horloge);
  }, []);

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
