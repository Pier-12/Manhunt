import type { Position } from "@/hooks/use-location";
import { synchroniser } from "@/lib/game";
import { useEffect, useRef, useState } from "react";

export type Role = "hunter" | "runner";
export type Joueur = Position & { id: string; pseudo: string; role: Role };
export type Etat = {
  status: "waiting" | "playing" | "finished";
  gagnant: Role | null;
  role: Role | null;
  tempsRestant: number;
  prochaineRevelation: number;
  runnersLibres: number;
  joueurs: Joueur[];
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

  const ecoule = Math.max(0, (maintenant - recuLe) / 1000);
  return {
    etat,
    erreur,
    tempsRestant: Math.max(0, (etat?.tempsRestant ?? 0) - ecoule),
    prochaineRevelation: Math.max(0, (etat?.prochaineRevelation ?? 0) - ecoule),
  };
}
