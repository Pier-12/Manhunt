import Bouton from "@/components/bouton";
import { C, F } from "@/constants/design";
import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Chat({ gameId }: { gameId: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [canal, setCanal] = useState("global");
  const [moi, setMoi] = useState<{ id: string; role: string | null } | null>(
    null,
  );
  const [messages, setMessages] = useState<any[]>([]);
  const [texte, setTexte] = useState("");

  useEffect(() => {
    if (!ouvert) return;
    async function charger() {
      const { data: auth } = await supabase.auth.getSession();
      const { data: joueur } = await supabase
        .from("players")
        .select("id, role")
        .eq("game_id", gameId)
        .eq("user_id", auth.session?.user.id)
        .single();
      setMoi(joueur);
      const { data } = await supabase
        .from("messages")
        .select("id, texte, player_id, players(pseudo)")
        .eq("game_id", gameId)
        .eq("channel", canal)
        .order("id", { ascending: false })
        .limit(50);
      if (data) setMessages(data);
    }
    charger();
    const channel = supabase
      .channel(`chat-${gameId}-${canal}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `game_id=eq.${gameId}`,
        },
        charger,
      )
      .subscribe();
    const secours = setInterval(charger, 5000);
    return () => {
      clearInterval(secours);
      supabase.removeChannel(channel);
    };
  }, [ouvert, canal, gameId]);

  async function envoyer() {
    const message = texte.trim();
    if (!message || !moi) return;
    setTexte("");
    const { error } = await supabase.from("messages").insert({
      game_id: gameId,
      player_id: moi.id,
      channel: canal,
      texte: message,
    });
    if (error) setTexte(message);
  }

  const canaux = moi?.role ? ["global", moi.role] : ["global"];

  return (
    <>
      <Bouton titre="Chat" secondaire onPress={() => setOuvert(true)} />
      <Modal
        visible={ouvert}
        animationType="slide"
        onRequestClose={() => setOuvert(false)}
      >
        <SafeAreaView style={s.page}>
          <KeyboardAvoidingView behavior="padding" style={s.page}>
            <View style={s.onglets}>
              {canaux.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => {
                    setMessages([]);
                    setCanal(c);
                  }}
                  style={[
                    s.onglet,
                    c === canal && { backgroundColor: C.orange },
                  ]}
                >
                  <Text style={s.titre}>
                    {c === "global"
                      ? "Global"
                      : c === "hunter"
                        ? "Hunters"
                        : "Runners"}
                  </Text>
                </Pressable>
              ))}
              <Pressable onPress={() => setOuvert(false)} style={s.onglet}>
                <Text style={s.titre}>Fermer</Text>
              </Pressable>
            </View>
            <FlatList
              inverted
              data={messages}
              keyExtractor={(m) => String(m.id)}
              renderItem={({ item }) => (
                <View style={[s.bulle, item.player_id === moi?.id && s.mienne]}>
                  <Text style={s.auteur}>{item.players?.pseudo}</Text>
                  <Text style={s.message}>{item.texte}</Text>
                </View>
              )}
            />
            <View style={s.saisie}>
              <TextInput
                style={s.champ}
                value={texte}
                onChangeText={setTexte}
                maxLength={300}
                placeholder="Message"
                placeholderTextColor={C.gris}
                onSubmitEditing={envoyer}
              />
              <Bouton titre="Envoyer" onPress={envoyer} />
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.fond },
  onglets: { flexDirection: "row", gap: 8, padding: 12 },
  onglet: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: C.panneau,
    alignItems: "center",
  },
  titre: { fontFamily: F.fort, color: C.encre },
  bulle: {
    alignSelf: "flex-start",
    maxWidth: "80%",
    margin: 6,
    padding: 10,
    borderRadius: 12,
    backgroundColor: C.panneau,
  },
  mienne: { alignSelf: "flex-end", backgroundColor: C.ligne },
  auteur: { fontFamily: F.fort, color: C.jaune },
  message: { fontFamily: F.texte, fontSize: 16, color: C.encre },
  saisie: { flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 12 },
  champ: {
    flex: 1,
    backgroundColor: C.panneau,
    borderRadius: 12,
    padding: 12,
    color: C.encre,
  },
});
