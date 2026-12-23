import { router } from "expo-router";
import { useState } from "react";
import { Alert, Button, StyleSheet, Text, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function HomeScreen() {
  const [pseudo, setPseudo] = useState("");
  const pseudoVide = pseudo.trim() === "";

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
      <Button
        title="Créer une partie"
        disabled={pseudoVide}
        onPress={() => Alert.alert("Créer", pseudo.trim())}
      />
      <Button
        title="Rejoindre une partie"
        disabled={pseudoVide}
        onPress={() =>
          router.push({ pathname: "/join", params: { pseudo: pseudo.trim() } })
        }
      />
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
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    color: "#111",
  },
});
