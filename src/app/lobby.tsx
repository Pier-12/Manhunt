import { supabase } from "@/lib/supabase";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Button, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function LobbyScreen() {
  const { gameId, code } = useLocalSearchParams();
  const [players, setPlayers] = useState<{ id: string; pseudo: string }[]>([]);

  useEffect(() => {
    async function charger() {
      const { data } = await supabase
        .from("players")
        .select("id, pseudo")
        .eq("game_id", gameId);
      if (data) setPlayers(data);
    }
    const channel = supabase
      .channel(`lobby-${gameId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "players",
          filter: `game_id=eq.${gameId}`,
        },
        charger,
      )
      .subscribe(() => charger());
    return () => {
      supabase.removeChannel(channel);
    };
  }, [gameId]);

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.code}>{code}</Text>
      {players.map((p) => (
        <Text key={p.id} style={styles.player}>
          {p.pseudo}
        </Text>
      ))}
      <Button
        title="Voir la carte"
        onPress={() => router.push({ pathname: "/game", params: { gameId } })}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 12, backgroundColor: "#fff" },
  code: {
    fontSize: 40,
    fontWeight: "bold",
    textAlign: "center",
    color: "#111",
  },
  player: { fontSize: 20, color: "#111" },
});
