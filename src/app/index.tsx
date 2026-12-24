import { partieAReprendre, vientDeDemarrer } from "@/lib/game";
import { supabase } from "@/lib/supabase";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Button, StyleSheet, Text, TextInput } from "react-native";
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
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Manhunt</Text>
      <TextInput
        style={styles.input}
        placeholder="Ton pseudo"
        placeholderTextColor="#888"
        value={pseudo}
        onChangeText={setPseudo}
        maxLength={16}
      />
      <Button title="Créer une partie" disabled={pseudoVide} onPress={creer} />
      <Button
        title="Rejoindre une partie"
        disabled={pseudoVide}
        onPress={() =>
          router.push({ pathname: "/join", params: { pseudo: pseudo.trim() } })
        }
      />
      {reprise && (
        <Button
          title={`Reprendre la partie ${reprise.code}`}
          color="#15803d"
          onPress={() => ouvrir(reprise)}
        />
      )}
      {horsLigne && (
        <Text style={styles.info}>Pas de connexion, nouvel essai…</Text>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    gap: 16,
    backgroundColor: "#fff",
  },
  title: {
    fontSize: 36,
    fontWeight: "bold",
    textAlign: "center",
    color: "#111",
  },
  info: { textAlign: "center", color: "#c00" },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    color: "#111",
  },
});
