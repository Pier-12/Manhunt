import Bouton from "@/components/bouton";
import Fond from "@/components/fond";
import { C, E, F } from "@/constants/design";
import { lancerPartie } from "@/lib/game";
import { supabase } from "@/lib/supabase";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, ScrollView, Share, StyleSheet, Text, View } from "react-native";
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
    const erreur = await lancerPartie(gameId);
    if (erreur) Alert.alert("Erreur", erreur.message);
  }

  return (
    <SafeAreaView style={s.page}>
      <Fond />
      <View style={s.ticket}>
        <Text style={s.legende}>Code de la partie</Text>
        <Text style={s.code}>{code}</Text>
        <Text
          style={s.partager}
          onPress={() =>
            Share.share({ message: `Rejoins ma chasse : ${code}` })
          }
        >
          Partager le code
        </Text>
      </View>
      <Text style={s.titre}>
        {players.length} joueur{players.length > 1 ? "s" : ""}
      </Text>
      <ScrollView contentContainerStyle={s.liste}>
        {players.map((p) => (
          <View key={p.id} style={s.joueur}>
            <View style={s.fanion} />
            <Text style={s.pseudo}>{p.pseudo}</Text>
          </View>
        ))}
      </ScrollView>
      {hote ? (
        <>
          <Bouton
            titre="Paramètres"
            secondaire
            onPress={() =>
              router.push({ pathname: "/settings", params: { gameId } })
            }
          />
          <Bouton titre="Lancer la partie" onPress={lancer} />
        </>
      ) : (
        <Text style={s.attente}>En attente du créateur…</Text>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, padding: E.l, gap: E.m, backgroundColor: C.fond },
  ticket: {
    backgroundColor: C.blanc,
    borderRadius: 18,
    borderTopWidth: 14,
    borderColor: C.orange,
    padding: E.m,
    alignItems: "center",
  },
  legende: { fontFamily: F.fort, color: C.ligne },
  code: { fontFamily: F.titre, fontSize: 68, letterSpacing: 8, color: C.fond },
  partager: { fontFamily: F.fort, fontSize: 16, color: C.orange, padding: E.s },
  titre: { fontFamily: F.titre, fontSize: 30, color: C.encre },
  liste: { gap: E.s },
  joueur: {
    flexDirection: "row",
    alignItems: "center",
    gap: E.m,
    padding: E.m,
    backgroundColor: C.panneau,
    borderRadius: 12,
  },
  fanion: {
    width: 0,
    height: 0,
    borderTopWidth: 20,
    borderRightWidth: 20,
    borderTopColor: C.orange,
    borderRightColor: C.blanc,
  },
  pseudo: { fontFamily: F.fort, fontSize: 20, color: C.encre },
  attente: {
    fontFamily: F.fort,
    fontSize: 18,
    textAlign: "center",
    color: C.jaune,
  },
});
