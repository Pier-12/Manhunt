import CatchPanel from "@/components/catch-panel";
import * as Location from "expo-location";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import MapView from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

export default function GameScreen() {
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  const carte = useRef<MapView>(null);
  const [autorise, setAutorise] = useState(false);

  useEffect(() => {
    async function localiser() {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return Alert.alert("Localisation refusée");
      setAutorise(true);
      try {
        const { coords } = await Location.getCurrentPositionAsync({});
        console.log("position :", coords.latitude, coords.longitude);
        carte.current?.animateToRegion({
          latitude: coords.latitude,
          longitude: coords.longitude,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        });
      } catch (e) {
        Alert.alert("Position introuvable", String(e));
      }
    }
    localiser();
  }, []);

  return (
    <View style={styles.container}>
      <MapView ref={carte} style={styles.map} showsUserLocation={autorise} />
      <SafeAreaView style={styles.bandeau} edges={["bottom"]}>
        <Text style={styles.texte}>Rôle : -- | Temps : --:--</Text>
        <CatchPanel gameId={gameId} />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  bandeau: { backgroundColor: "#fff" },
  texte: { padding: 12, textAlign: "center", color: "#111" },
});
