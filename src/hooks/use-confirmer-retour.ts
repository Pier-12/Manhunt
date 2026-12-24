import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { Alert, BackHandler } from "react-native";

// La touche ou le geste retour d'Android demande confirmation avant de quitter
export function useConfirmerRetour(
  actif: boolean,
  message: string,
  quitter: () => void,
) {
  const action = useRef(quitter);
  useEffect(() => {
    action.current = quitter;
  }, [quitter]);

  useFocusEffect(
    useCallback(() => {
      if (!actif) return;
      const ecoute = BackHandler.addEventListener("hardwareBackPress", () => {
        Alert.alert("Quitter la partie ?", message, [
          { text: "Rester", style: "cancel" },
          {
            text: "Quitter",
            style: "destructive",
            onPress: () => action.current(),
          },
        ]);
        return true; // on s'occupe nous-mêmes du retour
      });
      return () => ecoute.remove();
    }, [actif, message]),
  );
}
