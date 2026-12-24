import { useConfirmerRetour } from "@/hooks/use-confirmer-retour";
import { lancerPartie, quitterSalle } from "@/lib/game";
import { supabase } from "@/lib/supabase";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Button, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function LobbyScreen() {
  const { gameId, code } = useLocalSearchParams();
  const [players, setPlayers] = useState<{ id: string; pseudo: string }[]>([]);
  const [hote, setHote] = useState(false);

  // Recharge les joueurs et la partie. Dès qu'elle est lancée, on ouvre la carte.
  useEffect(() => {
    let parti = false;

    async function charger() {
      const { data: auth } = await supabase.auth.getSession();
      const { data: joueurs } = await supabase
        .from("players")
        .select("id, pseudo")
        .eq("game_id", gameId);
      const { data: partie } = await supabase
        .from("games")
        .select("host_id, status")
        .eq("id", gameId)
        .single();
      if (parti) return;
      if (joueurs) setPlayers(joueurs);
      if (!partie) return;
      setHote(partie.host_id === auth.session?.user.id);
      if (partie.status === "playing") {
        parti = true;
        clearInterval(secours);
        router.replace({ pathname: "/game", params: { gameId } });
      }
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
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "games",
          filter: `id=eq.${gameId}`,
        },
        charger,
      )
      .subscribe(() => charger());
    // Au cas où le direct serait coupé : une vérification toutes les 5 secondes
    const secours = setInterval(charger, 5000);

    return () => {
      parti = true;
      clearInterval(secours);
      supabase.removeChannel(channel);
    };
  }, [gameId]);

  // La touche retour demande confirmation, puis retire le joueur de la partie
  useConfirmerRetour(true, "Tu ne seras plus dans cette partie.", async () => {
    const erreur = await quitterSalle(gameId);
    if (erreur) return Alert.alert("Erreur", erreur.message);
    router.dismissTo("/");
  });

  async function lancer() {
    const erreur = await lancerPartie(gameId);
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
          title="Paramètres"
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
