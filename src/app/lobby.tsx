import AvatarPicker from "@/components/avatar-picker";
import Bouton from "@/components/bouton";
import Chat from "@/components/chat";
import Fond from "@/components/fond";
import { C, E, F } from "@/constants/design";
import { useConfirmerRetour } from "@/hooks/use-confirmer-retour";
import { lancerPartie, quitterSalle } from "@/lib/game";
import { supabase } from "@/lib/supabase";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Joueur = {
  id: string;
  pseudo: string;
  avatar: string;
  couleur: string;
  photo: string | null;
};

export default function LobbyScreen() {
  const { gameId, code } = useLocalSearchParams();
  const [players, setPlayers] = useState<Joueur[]>([]);
  const [hote, setHote] = useState(false);

  // Recharge les joueurs et la partie. Dès qu'elle est lancée, on ouvre la carte.
  useEffect(() => {
    let parti = false;

    async function charger() {
      const { data: auth } = await supabase.auth.getSession();
      const { data: joueurs } = await supabase
        .from("players")
        .select("id, pseudo, avatar, couleur, photo")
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
    <SafeAreaView style={styles.page}>
      <Fond />
      <View style={styles.ticket}>
        <Text style={styles.legende}>Code de la partie</Text>
        <Text style={styles.code}>{code}</Text>
        <Text
          style={styles.partager}
          onPress={() =>
            Share.share({ message: `Rejoins ma chasse : ${code}` })
          }
        >
          Partager le code
        </Text>
      </View>
      <Text style={styles.titre}>
        {players.length} joueur{players.length > 1 ? "s" : ""}
      </Text>
      <ScrollView contentContainerStyle={styles.liste}>
        {players.map((p) => (
          <View key={p.id} style={styles.joueur}>
            {p.photo ? (
              <Image
                source={{ uri: p.photo }}
                style={[styles.photo, { borderColor: p.couleur }]}
              />
            ) : (
              <Text style={[styles.avatar, { backgroundColor: p.couleur }]}>
                {p.avatar}
              </Text>
            )}
            <Text style={styles.pseudo}>{p.pseudo}</Text>
          </View>
        ))}
      </ScrollView>
      <AvatarPicker gameId={String(gameId)} />
      <Chat gameId={String(gameId)} />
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
        <Text style={styles.attente}>En attente du créateur…</Text>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  photo: { width: 40, height: 40, borderRadius: 20, borderWidth: 3 },
  avatar: { fontSize: 24, borderRadius: 8, padding: 4 },
  pseudo: { fontFamily: F.fort, fontSize: 20, color: C.encre },
  attente: {
    fontFamily: F.fort,
    fontSize: 18,
    textAlign: "center",
    color: C.jaune,
  },
});
