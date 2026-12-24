import { formatTemps } from "@/lib/game";
import { useEffect } from "react";
import { Alert, StyleSheet, Text, Vibration } from "react-native";

function prevenir(titre: string, message: string) {
  Vibration.vibrate([0, 500, 200, 500]);
  Alert.alert(titre, message);
}

type Props = {
  role: string | null;
  avance: number;
  deathtime: boolean;
  horsZone: boolean;
};

export default function Alertes({ role, avance, deathtime, horsZone }: Props) {
  const enAvance = avance > 0;

  useEffect(() => {
    if (enAvance)
      prevenir(
        "Avance de départ",
        role === "hunter" ? "Attends avant de partir !" : "Fuis !",
      );
  }, [enAvance, role]);

  useEffect(() => {
    if (horsZone) prevenir("⚠️ Hors zone", "Reviens dans la zone !");
  }, [horsZone]);

  useEffect(() => {
    if (deathtime)
      prevenir("☠️ DeathTime", "Les runners sont visibles en direct.");
  }, [deathtime]);

  return (
    <>
      {enAvance && (
        <Text style={styles.info}>
          {role === "hunter" ? "Attends encore " : "Les hunters partent dans "}
          {formatTemps(avance)}
        </Text>
      )}
      {horsZone && <Text style={styles.danger}>⚠️ Hors zone : reviens !</Text>}
      {deathtime && <Text style={styles.danger}>☠️ DeathTime</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  info: {
    padding: 8,
    textAlign: "center",
    color: "#fff",
    backgroundColor: "#2563eb",
  },
  danger: {
    padding: 8,
    textAlign: "center",
    color: "#fff",
    backgroundColor: "#dc2626",
  },
});
