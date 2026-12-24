import { supabase } from "@/lib/supabase";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Button, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Joueur = {
  id: string;
  pseudo: string;
  role: string;
  is_caught: boolean;
  was_caught: boolean;
};

export default function EndScreen() {
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  const [gagnant, setGagnant] = useState("");
  const [joueurs, setJoueurs] = useState<Joueur[]>([]);

  useEffect(() => {
    supabase
      .from("games")
      .select("winner")
      .eq("id", gameId)
      .single()
      .then(({ data }) => setGagnant(data?.winner ?? ""));
    supabase
      .from("players")
      .select("id, pseudo, role, is_caught, was_caught")
      .eq("game_id", gameId)
      .then(({ data }) => setJoueurs(data ?? []));
  }, [gameId]);

  function aGagne(j: Joueur) {
    return j.role === gagnant && !(j.role === "runner" && j.is_caught);
  }

  return (
    <SafeAreaView style={styles.page}>
      <Text style={styles.titre}>
        {gagnant === "hunter"
          ? "Victoire des hunters"
          : gagnant === "runner"
            ? "Victoire des runners"
            : "Fin de partie"}
      </Text>
      <ScrollView contentContainerStyle={styles.liste}>
        {joueurs.map((j) => (
          <Text key={j.id} style={styles.joueur}>
            {aGagne(j) ? "🏆" : "❌"} {j.pseudo} ({j.role})
            {j.was_caught ? " : pris" : ""}
          </Text>
        ))}
      </ScrollView>
      <Button
        title="Retour à l'accueil"
        onPress={() => router.dismissTo("/")}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 24, gap: 16, backgroundColor: "#fff" },
  titre: {
    fontSize: 30,
    fontWeight: "bold",
    textAlign: "center",
    color: "#111",
  },
  liste: { gap: 12 },
  joueur: { fontSize: 20, color: "#111" },
});
