import "@/lib/suivi"; // en premier : prépare le suivi écran éteint
import { Stack } from "expo-router";

export default function RootLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
