import { useEffect } from "react";
import { Vibration } from "react-native";

// Temps entre deux vibrations selon la proximité du hunter le plus proche :
// 1 = moins de 100 m, 2 = moins de 50 m, 3 = moins de 25 m
const INTERVALLES: Record<number, number> = { 1: 4000, 2: 2000, 3: 700 };

export function useVibration(proximite: number) {
  useEffect(() => {
    const intervalle = INTERVALLES[proximite];
    if (!intervalle) return; // 0 = aucun hunter proche

    Vibration.vibrate(200);
    const minuteur = setInterval(() => Vibration.vibrate(200), intervalle);
    return () => {
      clearInterval(minuteur);
      Vibration.cancel();
    };
  }, [proximite]);
}
