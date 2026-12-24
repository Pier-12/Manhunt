import Alertes from "@/components/alerts";
import CatchPanel from "@/components/catch-panel";
import { useConfirmerRetour } from "@/hooks/use-confirmer-retour";
import { useGame } from "@/hooks/use-game";
import { useLocation } from "@/hooks/use-location";
import { formatTemps } from "@/lib/game";
import { quitterSuivi } from "@/lib/suivi";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import MapView, { Circle, Marker } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

export default function GameScreen() {
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  const { position, erreur: erreurGps } = useLocation();
  const {
    etat,
    erreur,
    avanceRestante,
    tempsRestant,
    prochaineRevelation,
    zone,
    horsZone,
  } = useGame(gameId, position);
  const carte = useRef<MapView>(null);
  const centree = useRef(false);

  useEffect(() => {
    if (!position || centree.current || !carte.current) return;
    centree.current = true;
    carte.current.animateToRegion({
      ...position,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    });
  }, [position]);

  useEffect(() => {
    if (etat?.status === "finished")
      router.replace({ pathname: "/end", params: { gameId } });
  }, [etat?.status, gameId]);

  // Pendant la partie, la touche retour demande confirmation
  useConfirmerRetour(
    etat?.status !== "waiting",
    "Ta position ne sera plus envoyée. Tu pourras reprendre depuis l'accueil.",
    () => {
      quitterSuivi();
      router.dismissTo("/");
    },
  );

  return (
    <View style={styles.container}>
      <MapView
        ref={carte}
        style={styles.map}
        showsUserLocation={position !== null}
      >
        {zone && (
          <Circle
            center={zone}
            radius={zone.rayon}
            strokeColor="#2563eb"
            fillColor="rgba(37,99,235,0.1)"
          />
        )}
        {etat?.extraction && (
          <Circle
            center={etat.extraction}
            radius={etat.extraction.rayon}
            strokeColor="#f59e0b"
            fillColor="rgba(245,158,11,0.3)"
          />
        )}
        {etat?.joueurs
          .filter((j) => j.latitude != null && j.precision > 0)
          .map((j) => (
            <Circle
              key={"flou-" + j.id}
              center={j}
              radius={j.precision}
              strokeColor="#16a34a"
              fillColor="rgba(22,163,74,0.2)"
            />
          ))}
        {etat?.joueurs
          .filter((j) => j.latitude != null && !j.precision)
          .map((j) => (
            <Marker
              key={j.id}
              coordinate={j}
              title={j.pseudo}
              pinColor={j.role === "hunter" ? "red" : "green"}
            />
          ))}
      </MapView>
      <SafeAreaView style={styles.bandeau} edges={["bottom"]}>
        {etat?.status === "playing" && (
          <Alertes
            role={etat.role}
            avance={avanceRestante}
            deathtime={etat.deathTime}
            horsZone={etat.role === "runner" && horsZone}
          />
        )}
        <Text style={styles.texte}>
          Rôle : {etat?.role ?? "--"} | Temps :{" "}
          {etat ? formatTemps(tempsRestant) : "--:--"}
        </Text>
        {prochaineRevelation !== null && (
          <Text style={styles.texte}>
            Révélation dans {formatTemps(prochaineRevelation)}
          </Text>
        )}
        {(erreur || erreurGps) !== "" && (
          <Text style={styles.texte}>{erreur || erreurGps}</Text>
        )}
        <CatchPanel gameId={gameId} />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  bandeau: { backgroundColor: "#fff" },
  texte: { paddingTop: 8, textAlign: "center", color: "#111" },
});