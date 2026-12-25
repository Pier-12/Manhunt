import Balise from "@/components/balise";
import Bouton from "@/components/bouton";
import Fond from "@/components/fond";
import { C, E, F } from "@/constants/design";
import { partieAReprendre, vientDeDemarrer } from "@/lib/game";
import { supabase } from "@/lib/supabase";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, StyleSheet, Text, TextInput, View, KeyboardAvoidingView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Partie = { id: string; code: string; status: string };

function ouvrir(partie: Partie) {
  if (partie.status === "playing") {
    router.push({ pathname: "/game", params: { gameId: partie.id } });
  } else {
    router.push({
      pathname: "/lobby",
      params: { gameId: partie.id, code: partie.code },
    });
  }
}

export default function HomeScreen() {
  const [pseudo, setPseudo] = useState("");
  const [reprise, setReprise] = useState<Partie | null>(null);
  const [horsLigne, setHorsLigne] = useState(false);
  const pseudoVide = pseudo.trim() === "";

  // Ai-je déjà une partie ? À l'ouverture de l'app, on y retourne tout de suite.
  // Ensuite, on propose seulement le bouton « Reprendre ».
  useFocusEffect(
    useCallback(() => {
      let actif = true;
      let attente: ReturnType<typeof setTimeout>;
      const demarrage = vientDeDemarrer();

      async function chercher() {
        const resultat = await partieAReprendre();
        if (!actif) return;
        setHorsLigne(resultat.horsLigne);
        setReprise(resultat.partie);
        if (resultat.horsLigne) attente = setTimeout(chercher, 3000);
        else if (demarrage && resultat.partie) ouvrir(resultat.partie);
      }
      chercher();

      return () => {
        actif = false;
        clearTimeout(attente);
      };
    }, []),
  );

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
          <TextInput style={styles.champ} placeholder="Ton pseudo" placeholderTextColor={C.gris}
            value={pseudo} onChangeText={setPseudo} maxLength={16} />
          {reprise && (
            <Bouton titre={`Reprendre la partie ${reprise.code}`} onPress={() => ouvrir(reprise)} />
          )}
          <Bouton titre="Créer une partie" disabled={pseudoVide} onPress={creer} />
          <Bouton titre="Rejoindre une partie" secondaire disabled={pseudoVide}
            onPress={() => router.push({ pathname: "/join", params: { pseudo: pseudo.trim() } })} />
          {horsLigne && <Text style={styles.info}>Pas de connexion, nouvel essai…</Text>}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.fond },
  contenu: { flex: 1, padding: E.l },
  hero: { flex: 1, alignItems: "center", justifyContent: "center" },
  titre: { fontFamily: F.titre, fontSize: 88, letterSpacing: 3, color: C.encre },
  slogan: { fontFamily: F.fort, fontSize: 18, color: C.jaune },
  actions: { gap: E.m },
  champ: { fontFamily: F.fort, fontSize: 20, color: C.encre, backgroundColor: C.panneau,
    borderWidth: 2, borderColor: C.ligne, borderRadius: 14, padding: E.m, textAlign: "center" },
  info: { fontFamily: F.fort, textAlign: "center", color: C.jaune },
});
