import * as Location from "expo-location";
import { useEffect, useState } from "react";

export type Position = { latitude: number; longitude: number };

// Suit ma position GPS tant que l'écran est ouvert
export function useLocation() {
  const [position, setPosition] = useState<Position | null>(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    let actif = true;
    let suivi: Location.LocationSubscription | null = null;

    async function demarrer() {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          setErreur("Localisation refusée : les autres ne te voient pas");
          return;
        }
        suivi = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 3000,
            distanceInterval: 0,
          },
          ({ coords }) => {
            setErreur("");
            setPosition({
              latitude: coords.latitude,
              longitude: coords.longitude,
            });
          },
        );
        if (!actif) suivi.remove();
      } catch {
        setErreur("GPS introuvable : vérifie qu'il est activé");
      }
    }
    demarrer();

    return () => {
      actif = false;
      suivi?.remove();
    };
  }, []);

  return { position, erreur };
}
