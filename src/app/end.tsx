import Bouton from "@/components/bouton";
import Fond from "@/components/fond";
import { C, E, F } from "@/constants/design";
import { supabase } from "@/lib/supabase";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Joueur = {
  id: string;
  pseudo: string;
  role: string;
  was_caught: boolean;
  has_won: boolean | null;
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
      .select("id, pseudo, role, was_caught, has_won")
      .eq("game_id", gameId)
      .order("has_won", { ascending: false, nullsFirst: false })
      .then(({ data }) => setJoueurs(data ?? []));
  }, [gameId]);

  return (
    <SafeAreaView style={s.page}>
      <Fond />
      <Text style={s.titre}>
        {gagnant === "hunter"
          ? "Les hunters gagnent"
          : gagnant === "runner"
            ? "Les runners gagnent"
            : "Fin de partie"}
      </Text>
      <ScrollView contentContainerStyle={s.liste}>
        {joueurs.map((j) => (
          <View key={j.id} style={[s.ligne, j.has_won && s.gagnant]}>
            <View style={s.identite}>
              <Text style={s.pseudo}>{j.pseudo}</Text>
              <Text style={s.detail}>
                {j.role}
                {j.was_caught ? ", attrapé" : ""}
              </Text>
            </View>
            <Text style={[s.verdict, { color: j.has_won ? C.jaune : C.gris }]}>
              {j.has_won ? "GAGNÉ" : "PERDU"}
            </Text>
          </View>
        ))}
      </ScrollView>
      <Bouton
        titre="Retour à l'accueil"
        onPress={() => router.dismissTo("/")}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, padding: E.l, gap: E.l, backgroundColor: C.fond },
  titre: {
    fontFamily: F.titre,
    fontSize: 56,
    lineHeight: 60,
    color: C.encre,
    textAlign: "center",
  },
  liste: { gap: E.s },
  ligne: {
    flexDirection: "row",
    alignItems: "center",
    padding: E.m,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: C.panneau,
    backgroundColor: C.panneau,
  },
  gagnant: { borderColor: C.jaune },
  identite: { flex: 1 },
  pseudo: { fontFamily: F.fort, fontSize: 20, color: C.encre },
  detail: { fontFamily: F.texte, color: C.gris },
  verdict: { fontFamily: F.titre, fontSize: 26 },
});
