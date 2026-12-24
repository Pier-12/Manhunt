import { supabase } from "@/lib/supabase";
import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// colonne, libellé, pas, minimum, maximum
const NOMBRES = [
  ["nb_hunters", "Hunters au début", 1, 1, 10],
  ["duration_min", "Durée (min)", 5, 5, 180],
  ["head_start_min", "Avance de départ (min)", 1, 0, 30],
  ["zone_radius_m", "Rayon de la zone (m)", 50, 50, 5000],
  ["reveal_min", "Révélation toutes les (min)", 1, 1, 60],
  ["deathtime_min", "DeathTime (min)", 1, 0, 60],
  ["extraction_after_min", "Extraction à la minute", 1, 1, 179],
] as const;

const CHOIX = [
  [
    "zone_mode",
    "Centre de la zone",
    [
      ["fixed", "Fixe"],
      ["moving", "Mobile"],
    ],
  ],
  [
    "caught_mode",
    "Runner attrapé",
    [
      ["eliminated", "Éliminé"],
      ["join_hunters", "Devient hunter"],
    ],
  ],
  [
    "victory_mode",
    "Victoire",
    [
      ["time", "Temps"],
      ["extraction", "Extraction"],
    ],
  ],
] as const;

export default function SettingsScreen() {
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  const [r, setR] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    supabase
      .from("games")
      .select("*")
      .eq("id", gameId)
      .single()
      .then(({ data }) => setR(data));
  }, [gameId]);

  if (!r) return null;
  const changer = (cle: string, valeur: string | number) =>
    setR({ ...r, [cle]: valeur });

  async function enregistrer() {
    if (!r) return;
    if (
      r.victory_mode === "extraction" &&
      r.extraction_after_min >= r.duration_min
    )
      return Alert.alert("L'extraction doit apparaître avant la fin");

    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted")
      return Alert.alert("Localisation nécessaire pour la zone");
    const { coords } = await Location.getCurrentPositionAsync({});

    const p: Record<string, any> = {
      zone_lat: coords.latitude,
      zone_lng: coords.longitude,
    };
    for (const [cle] of [...NOMBRES, ...CHOIX]) p[cle] = r[cle];

    const { error } = await supabase.rpc("save_settings", {
      p_game_id: gameId,
      p,
    });
    if (error) return Alert.alert("Erreur", error.message);
    router.back();
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.contenu}>
        {NOMBRES.map(([cle, nom, pas, min, max]) => (
          <View key={cle} style={styles.ligne}>
            <Text style={styles.nom}>{nom}</Text>
            <Button
              title="−"
              onPress={() => changer(cle, Math.max(min, r[cle] - pas))}
            />
            <Text style={styles.valeur}>{r[cle]}</Text>
            <Button
              title="+"
              onPress={() => changer(cle, Math.min(max, r[cle] + pas))}
            />
          </View>
        ))}
        {CHOIX.map(([cle, nom, options]) => (
          <View key={cle} style={styles.ligne}>
            <Text style={styles.nom}>{nom}</Text>
            {options.map(([valeur, texte]) => (
              <Button
                key={valeur}
                title={texte}
                color={r[cle] === valeur ? "#2563eb" : "#999"}
                onPress={() => changer(cle, valeur)}
              />
            ))}
          </View>
        ))}
        <Button title="Enregistrer" onPress={enregistrer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#fff" },
  contenu: { padding: 16, gap: 16 },
  ligne: { flexDirection: "row", alignItems: "center", gap: 8 },
  nom: { flex: 1, color: "#111" },
  valeur: { minWidth: 48, textAlign: "center", color: "#111" },
});
