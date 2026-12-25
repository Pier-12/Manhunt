import Bouton from "@/components/bouton";
import { C } from "@/constants/design";
import { useLocation } from "@/hooks/use-location";
import type { Position } from "@/lib/suivi";
import { useEffect, useRef, useState } from "react";
import { BackHandler, StyleSheet, Text, View } from "react-native";
import MapView, { Circle, Marker } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

type Props = {
  centre: Position | null;
  rayon: number;
  rayonFinal: number;
  onValider: (centre: Position | null) => void;
  onAnnuler: () => void;
};

// Cadre la carte pour voir toute la zone
function cadrer(point: Position, rayon: number) {
  const delta = (rayon * 2.6) / 111195;
  return { ...point, latitudeDelta: delta, longitudeDelta: delta };
}

export default function ZonePicker({
  centre,
  rayon,
  rayonFinal,
  onValider,
  onAnnuler,
}: Props) {
  const { position, erreur } = useLocation();
  const [choix, setChoix] = useState(centre);
  const [prete, setPrete] = useState(false);
  const carte = useRef<MapView>(null);
  const cadree = useRef(false);

  // Au départ, on montre la zone déjà choisie, sinon ma position
  useEffect(() => {
    const point = centre ?? position;
    if (!prete || !point || cadree.current) return;
    cadree.current = true;
    carte.current?.animateToRegion(cadrer(point, rayon), 300);
  }, [prete, centre, position, rayon]);

  // La touche retour revient aux paramètres
  useEffect(() => {
    const ecoute = BackHandler.addEventListener("hardwareBackPress", () => {
      onAnnuler();
      return true;
    });
    return () => ecoute.remove();
  }, [onAnnuler]);

  function surMoi() {
    if (!position) return;
    setChoix(position);
    carte.current?.animateToRegion(cadrer(position, rayon), 300);
  }

  return (
    <View style={styles.ecran}>
      <MapView
        ref={carte}
        style={styles.carte}
        showsUserLocation={position !== null}
        onMapReady={() => setPrete(true)}
        onPress={(e) => setChoix(e.nativeEvent.coordinate)}
      >
        {choix && (
          <>
            <Marker coordinate={choix} title="Centre de la zone" />
            <Circle
              center={choix}
              radius={rayon}
              strokeColor={C.orange}
              fillColor="rgba(255,91,20,0.12)"
            />
            <Circle center={choix} radius={rayonFinal} strokeColor={C.danger} />
          </>
        )}
      </MapView>
      <SafeAreaView style={styles.bas} edges={["bottom"]}>
        <Text style={styles.texte}>
          {choix
            ? "Touche la carte pour déplacer la zone. Bleu : au début. Rouge : taille à la fin."
            : "Touche la carte pour placer le centre de la zone."}
        </Text>
        {erreur !== "" && <Text style={styles.texte}>{erreur}</Text>}
        <Bouton titre="Centrer sur moi" disabled={!position} onPress={surMoi} />
        <Bouton
          titre="Valider"
          disabled={!choix}
          onPress={() => onValider(choix)}
        />
        <Bouton
          titre="Automatique : au point de lancement"
          secondaire
          onPress={() => onValider(null)}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: C.fond },
  carte: { flex: 1 },
  bas: { gap: 8, padding: 16 },
  texte: { textAlign: "center", color: C.encre },
});
