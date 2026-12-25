import Bouton from "@/components/bouton";
import { C } from "@/constants/design";
import { supabase } from "@/lib/supabase";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import { Alert, Modal, StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";

type Joueur = {
  id: string;
  role: string | null;
  is_caught: boolean;
  was_caught: boolean;
};

export default function CatchPanel({ gameId }: { gameId: string }) {
  const [moi, setMoi] = useState<Joueur | null>(null);
  const [code, setCode] = useState("");
  const [scan, setScan] = useState(false);
  const [permission, demanderPermission] = useCameraPermissions();
  const dejaScanne = useRef(false);

  useEffect(() => {
    async function charger() {
      const { data: auth } = await supabase.auth.getSession();
      const { data } = await supabase
        .from("players")
        .select("id, role, is_caught, was_caught")
        .eq("game_id", gameId)
        .eq("user_id", auth.session?.user.id)
        .single();
      if (!data) return;
      setMoi(data);
      const { data: secret } = await supabase
        .from("catch_codes")
        .select("code")
        .eq("player_id", data.id)
        .single();
      if (secret) setCode(secret.code);
    }
    const channel = supabase
      .channel(`catch-${gameId}`)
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
      .subscribe(() => charger());
    return () => {
      supabase.removeChannel(channel);
    };
  }, [gameId]);

  async function ouvrirCamera() {
    if (!permission?.granted && !(await demanderPermission()).granted) return;
    dejaScanne.current = false;
    setScan(true);
  }

  async function lire({ data }: { data: string }) {
    if (dejaScanne.current) return;
    dejaScanne.current = true;
    const { data: pseudo, error } = await supabase.rpc("scan_player", {
      p_code: data,
    });
    setScan(false);
    Alert.alert(error ? "Erreur" : "Attrapé !", error ? error.message : pseudo);
  }

  function confirmer() {
    Alert.alert("Tu es pris ?", "C'est définitif.", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Oui",
        onPress: async () => {
          const { error } = await supabase.rpc("be_caught", {
            p_game_id: gameId,
          });
          if (error) Alert.alert("Erreur", error.message);
        },
      },
    ]);
  }

  if (!moi) return null;

  return (
    <View style={styles.panneau}>
      {moi.is_caught && <Text style={styles.texte}>Tu es pris !</Text>}
      {moi.was_caught && moi.role === "hunter" && (
        <Text style={styles.texte}>Attrapé : tu es maintenant hunter !</Text>
      )}
      {!moi.is_caught && moi.role === "runner" && (
        <>
          {code !== "" && (
            <View style={styles.qr}>
              <QRCode value={code} size={120} />
            </View>
          )}
          <View style={styles.large}>
            <Bouton titre="Je suis pris" onPress={confirmer} />
          </View>
        </>
      )}
      {moi.role === "hunter" && (
        <View style={styles.large}>
          <Bouton titre="Scanner un runner" onPress={ouvrirCamera} />
        </View>
      )}
      {!moi.role && <Text style={styles.texte}>Rôle pas encore attribué</Text>}

      <Modal visible={scan} onRequestClose={() => setScan(false)}>
        <CameraView
          style={{ flex: 1 }}
          onBarcodeScanned={lire}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        />
        <View style={styles.fermer}>
          <Bouton titre="Fermer" onPress={() => setScan(false)} />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  panneau: { alignItems: "center", gap: 8, paddingBottom: 8 },
  large: { alignSelf: "stretch" },
  qr: { backgroundColor: C.blanc, padding: 10, borderRadius: 10 },
  texte: { color: C.encre },
  fermer: { backgroundColor: C.fond, padding: 16 },
});
