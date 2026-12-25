import Balise from "@/components/balise";
import Bouton from "@/components/bouton";
import Fond from "@/components/fond";
import { C, E, F } from "@/constants/design";
import { supabase } from "@/lib/supabase";
import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function HomeScreen() {
  const [pseudo, setPseudo] = useState("");
  const pseudoVide = pseudo.trim() === "";

  async function creer() {
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session) await supabase.auth.signInAnonymously();

    const { data, error } = await supabase.rpc("create_game", {
      p_pseudo: pseudo.trim(),
    });
    if (error) return Alert.alert("Erreur", error.message);

    router.push({
      pathname: "/lobby",
      params: { gameId: data.id, code: data.code },
    });
  }

  return (
    <SafeAreaView style={styles.page}>
      <Fond />
      <KeyboardAvoidingView behavior="padding" style={styles.contenu}>
        <View style={styles.hero}>
          <Balise />
          <Text style={styles.titre}>MANHUNT</Text>
          <Text style={styles.slogan}>Cache-toi. Ils arrivent.</Text>
        </View>
        <View style={styles.actions}>
          <TextInput
            style={styles.champ}
            placeholder="Ton pseudo"
            placeholderTextColor={C.gris}
            value={pseudo}
            onChangeText={setPseudo}
            maxLength={16}
          />
          <Bouton
            titre="Créer une partie"
            disabled={pseudoVide}
            onPress={creer}
          />
          <Bouton
            titre="Rejoindre une partie"
            secondaire
            disabled={pseudoVide}
            onPress={() =>
              router.push({
                pathname: "/join",
                params: { pseudo: pseudo.trim() },
              })
            }
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.fond },
  contenu: { flex: 1, padding: E.l },
  hero: { flex: 1, alignItems: "center", justifyContent: "center" },
  titre: {
    fontFamily: F.titre,
    fontSize: 88,
    letterSpacing: 3,
    color: C.encre,
  },
  slogan: { fontFamily: F.fort, fontSize: 18, color: C.jaune },
  actions: { gap: E.m },
  champ: {
    fontFamily: F.fort,
    fontSize: 20,
    color: C.encre,
    backgroundColor: C.panneau,
    borderWidth: 2,
    borderColor: C.ligne,
    borderRadius: 14,
    padding: E.m,
    textAlign: "center",
  },
});
