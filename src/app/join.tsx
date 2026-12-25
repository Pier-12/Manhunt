import Bouton from "@/components/bouton";
import Fond from "@/components/fond";
import { C, E, F } from "@/constants/design";
import { supabase } from "@/lib/supabase";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  StyleSheet,
  Text,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function JoinScreen() {
  const { pseudo } = useLocalSearchParams();
  const [code, setCode] = useState("");

  async function rejoindre() {
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session) await supabase.auth.signInAnonymously();

    const { data, error } = await supabase.rpc("join_game", {
      p_code: code,
      p_pseudo: pseudo,
    });
    if (error) return Alert.alert("Erreur", error.message);

    router.replace({
      pathname: "/lobby",
      params: { gameId: data.id, code: data.code },
    });
  }

  return (
    <SafeAreaView style={s.page}>
      <Fond />
      <KeyboardAvoidingView behavior="padding" style={s.contenu}>
        <Text style={s.titre}>Rejoins la chasse</Text>
        <TextInput
          style={s.champ}
          placeholder="CODE"
          placeholderTextColor={C.ligne}
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          maxLength={6}
        />
        <Bouton
          titre="Valider"
          disabled={code.length < 6}
          onPress={rejoindre}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.fond },
  contenu: { flex: 1, justifyContent: "center", padding: E.l, gap: E.l },
  titre: {
    fontFamily: F.titre,
    fontSize: 48,
    color: C.encre,
    textAlign: "center",
  },
  champ: {
    fontFamily: F.titre,
    fontSize: 52,
    letterSpacing: 10,
    textAlign: "center",
    color: C.fond,
    backgroundColor: C.blanc,
    borderRadius: 18,
    borderTopWidth: 14,
    borderColor: C.orange,
    padding: E.m,
  },
});
