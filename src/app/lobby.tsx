import { lancerPartie } from "@/lib/game";
import { supabase } from "@/lib/supabase";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Button, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function LobbyScreen() {
  const { gameId, code } = useLocalSearchParams();
  const [players, setPlayers] = useState<{ id: string; pseudo: string }[]>([]);
  const [hote, setHote] = useState(false);

  useEffect(() => {
    async function verifier() {
      const { data: auth } = await supabase.auth.getSession();
      const { data } = await supabase
        .from("games")
        .select("host_id")
        .eq("id", gameId)
        .single();
      setHote(data?.host_id === auth.session?.user.id);
    }
    verifier();
  }, [gameId]);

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

  useEffect(() => {
    let parti = false;
    async function verifierStatut() {
      const { data } = await supabase
        .from("games")
        .select("status")
        .eq("id", gameId)
        .single();
      if (data?.status === "playing" && !parti) {
        parti = true;
        router.replace({ pathname: "/game", params: { gameId } });
      }
    }
    const channel = supabase
      .channel(`start-${gameId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "games",
          filter: `id=eq.${gameId}`,
        },
        verifierStatut,
      )
      .subscribe(() => verifierStatut());
    return () => {
      supabase.removeChannel(channel);
    };
  }, [gameId]);
  async function lancer() {
    const { data } = await supabase
      .from("games")
      .select("nb_hunters")
      .eq("id", gameId)
      .single();
    const erreur = await lancerPartie(gameId, data?.nb_hunters);
    if (erreur) return Alert.alert("Erreur", erreur.message);
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.code}>{code}</Text>
      {players.map((p) => (
        <Text key={p.id} style={styles.player}>
          {p.pseudo}
        </Text>
      ))}
      {hote && (
        <Button
          title="Réglages"
          onPress={() =>
            router.push({ pathname: "/settings", params: { gameId } })
          }
        />
      )}
      {hote && <Button title="Lancer la partie" onPress={lancer} />}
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
