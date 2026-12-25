import Alertes from "@/components/alerts";
import CatchPanel from "@/components/catch-panel";
import { C, E, F } from "@/constants/design";
import { useGame } from "@/hooks/use-game";
import { useLocation } from "@/hooks/use-location";
import { formatTemps } from "@/lib/game";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import MapView, { Circle, Marker } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

const NUIT = [
  { elementType: "geometry", stylers: [{ color: "#143529" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8FB3A0" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0C241D" }] },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#2F5C48" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#0A2F3F" }],
  },
  {
    featureType: "poi",
    elementType: "labels",
    stylers: [{ visibility: "off" }],
  },
];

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
  const chasseur = etat?.role === "hunter";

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

  return (
    <View style={s.page}>
      <MapView
        ref={carte}
        style={s.carte}
        customMapStyle={NUIT}
        showsUserLocation={position !== null}
      >
        {zone && (
          <Circle
            center={zone}
            radius={zone.rayon}
            strokeWidth={4}
            strokeColor={C.orange}
            fillColor="rgba(255,91,20,0.08)"
          />
        )}
        {etat?.extraction && (
          <Circle
            center={etat.extraction}
            radius={etat.extraction.rayon}
            strokeColor={C.jaune}
            fillColor="rgba(255,210,63,0.35)"
          />
        )}
        {etat?.joueurs
          .filter((j) => j.latitude != null && j.precision > 0)
          .map((j) => (
            <Circle
              key={"flou-" + j.id}
              center={j}
              radius={j.precision}
              strokeColor={C.jaune}
              fillColor="rgba(255,210,63,0.2)"
            />
          ))}
        {etat?.joueurs
          .filter((j) => j.latitude != null && !j.precision)
          .map((j) => (
            <Marker
              key={j.id}
              coordinate={j}
              title={j.pseudo}
              pinColor={j.role === "hunter" ? "orange" : "yellow"}
            />
          ))}
      </MapView>
      <SafeAreaView style={s.panneau} edges={["bottom"]}>
        {etat?.status === "playing" && (
          <Alertes
            role={etat.role}
            avance={avanceRestante}
            deathtime={etat.deathTime}
            horsZone={etat.role === "runner" && horsZone}
          />
        )}
        <View style={s.entete}>
          <Text
            style={[s.role, { backgroundColor: chasseur ? C.orange : C.jaune }]}
          >
            {etat?.role ? (chasseur ? "HUNTER" : "RUNNER") : "..."}
          </Text>
          <Text style={s.temps}>
            {etat ? formatTemps(tempsRestant) : "--:--"}
          </Text>
        </View>
        {prochaineRevelation !== null && (
          <Text style={s.info}>
            Révélation dans {formatTemps(prochaineRevelation)}
          </Text>
        )}
        {(erreur || erreurGps) !== "" && (
          <Text style={s.info}>{erreur || erreurGps}</Text>
        )}
        <CatchPanel gameId={gameId} />
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.fond },
  carte: { flex: 1 },
  panneau: {
    backgroundColor: C.fond,
    borderTopWidth: 4,
    borderColor: C.orange,
    paddingHorizontal: E.m,
    paddingTop: E.s,
    gap: E.s,
  },
  entete: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  role: {
    fontFamily: F.titre,
    fontSize: 24,
    color: C.fond,
    paddingHorizontal: E.m,
    paddingVertical: 4,
    borderRadius: 8,
  },
  temps: { fontFamily: F.titre, fontSize: 48, color: C.encre },
  info: { fontFamily: F.fort, color: C.gris },
});
