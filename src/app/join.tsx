import { supabase } from "@/lib/supabase";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Button, StyleSheet, Text, TextInput } from "react-native";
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
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Rejoindre</Text>
      <TextInput
        style={styles.input}
        placeholder="Code de la partie"
        placeholderTextColor="#888"
        value={code}
        onChangeText={setCode}
        autoCapitalize="characters"
        maxLength={6}
      />
      <Button title="Valider" disabled={code.length < 6} onPress={rejoindre} />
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
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    color: "#111",
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    color: "#111",
  },
});
