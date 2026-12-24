import { enregistrerParametres, lireParametres } from "@/lib/game";
import { router, useLocalSearchParams } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";
import {
    Alert,
    Button,
    KeyboardAvoidingView,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Ces paramètres sont des choix. Tous les autres sont des nombres.
const CHOIX = ["zone_mode", "caught_mode", "victory_mode"];

export default function SettingsScreen() {
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  const [valeurs, setValeurs] = useState<Record<string, string> | null>(null);
  const [enCours, setEnCours] = useState(false);

  // À l'ouverture, on affiche les paramètres actuels
  useEffect(() => {
    lireParametres(gameId).then(({ data, error }) => {
      if (error) {
        Alert.alert("Erreur", error.message);
        return;
      }
      const textes: Record<string, string> = {};
      for (const [nom, valeur] of Object.entries(data)) {
        textes[nom] = String(valeur);
      }
      setValeurs(textes);
    });
  }, [gameId]);

  async function enregistrer() {
    if (!valeurs) return;
    const aEnvoyer: Record<string, string | number> = {};
    for (const [nom, texte] of Object.entries(valeurs)) {
      if (CHOIX.includes(nom)) {
        aEnvoyer[nom] = texte;
      } else if (/^\d{1,6}$/.test(texte)) {
        aEnvoyer[nom] = Number(texte);
      } else {
        Alert.alert("Erreur", "Remplis chaque case avec un nombre entier.");
        return;
      }
    }
    setEnCours(true);
    const erreur = await enregistrerParametres(gameId, aEnvoyer);
    setEnCours(false);
    if (erreur) Alert.alert("Erreur", erreur.message);
    else router.back();
  }

  if (!valeurs) {
    return (
      <SafeAreaView style={styles.ecran}>
        <Text style={styles.titre}>Chargement…</Text>
      </SafeAreaView>
    );
  }

  const modifier = (nom: string) => (texte: string) =>
    setValeurs({ ...valeurs, [nom]: texte });
  const champ = (nom: string) => ({
    valeur: valeurs[nom],
    onChange: modifier(nom),
  });

  return (
    <SafeAreaView style={styles.ecran}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          contentContainerStyle={styles.contenu}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.titre}>Paramètres</Text>

          <Section titre="Partie">
            <Nombre label="Nombre de hunters" {...champ("nb_hunters")} />
            <Nombre label="Durée" unite="min" {...champ("duration_min")} />
            <Nombre
              label="Avance des runners"
              unite="min"
              {...champ("head_start_min")}
            />
          </Section>

          <Section titre="Zone">
            <Nombre
              label="Rayon de départ"
              unite="m"
              {...champ("zone_radius_m")}
            />
            <Nombre label="Rayon final" unite="m" {...champ("zone_final_m")} />
            <Choix
              label="Réduction"
              options={[
                ["fixed", "Centre fixe"],
                ["moving", "Centre mobile"],
              ]}
              {...champ("zone_mode")}
            />
          </Section>

          <Section titre="Positions des runners">
            <Nombre
              label="Révélation toutes les"
              unite="min"
              {...champ("reveal_min")}
            />
            <Nombre
              label="Flou (0 = exact)"
              unite="% du rayon"
              {...champ("reveal_blur_pct")}
            />
            <Nombre
              label="DeathTime (0 = aucun)"
              unite="min"
              {...champ("deathtime_min")}
            />
          </Section>

          <Section titre="Runner attrapé">
            <Choix
              options={[
                ["eliminated", "Éliminé"],
                ["join_hunters", "Rejoint les hunters"],
              ]}
              {...champ("caught_mode")}
            />
          </Section>

          <Section titre="Victoire des runners">
            <Choix
              options={[
                ["time", "Survivre"],
                ["extraction", "Extraction"],
              ]}
              {...champ("victory_mode")}
            />
            {valeurs.victory_mode === "time" ? (
              <Nombre
                label="Tolérance hors zone à la fin"
                unite="m"
                {...champ("out_tolerance_m")}
              />
            ) : (
              <>
                <Nombre
                  label="Extraction après"
                  unite="min"
                  {...champ("extraction_after_min")}
                />
                <Nombre
                  label="Rayon de l'extraction"
                  unite="m"
                  {...champ("extract_radius_m")}
                />
              </>
            )}
          </Section>

          <Button
            title={enCours ? "Enregistrement…" : "Enregistrer"}
            disabled={enCours}
            onPress={enregistrer}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Section({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sousTitre}>{titre}</Text>
      {children}
    </View>
  );
}

type Champ = { valeur: string; onChange: (texte: string) => void };

function Nombre({
  label,
  unite,
  valeur,
  onChange,
}: Champ & { label: string; unite?: string }) {
  return (
    <View style={styles.ligne}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={valeur}
        onChangeText={onChange}
        keyboardType="number-pad"
        maxLength={6}
        selectTextOnFocus
        accessibilityLabel={label}
      />
      <Text style={styles.unite}>{unite}</Text>
    </View>
  );
}

function Choix({
  label,
  options,
  valeur,
  onChange,
}: Champ & { label?: string; options: [string, string][] }) {
  return (
    <View style={styles.choix}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.boutons}>
        {options.map(([code, texte]) => {
          const actif = code === valeur;
          return (
            <Pressable
              key={code}
              style={[styles.bouton, actif && styles.boutonActif]}
              onPress={() => onChange(code)}
              accessibilityRole="radio"
              accessibilityState={{ checked: actif }}
            >
              <Text style={[styles.texteBouton, actif && styles.texteActif]}>
                {texte}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: "#fff" },
  flex: { flex: 1 },
  contenu: { padding: 24, gap: 24 },
  titre: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    color: "#111",
  },
  section: { gap: 12 },
  sousTitre: { fontSize: 18, fontWeight: "bold", color: "#111" },
  ligne: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { flex: 1, fontSize: 16, color: "#111" },
  input: {
    width: 76,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    textAlign: "center",
    color: "#111",
  },
  unite: { width: 76, color: "#666" },
  choix: { gap: 8 },
  boutons: { flexDirection: "row", gap: 8 },
  bouton: {
    flex: 1,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
  },
  boutonActif: { backgroundColor: "#111", borderColor: "#111" },
  texteBouton: { textAlign: "center", color: "#111" },
  texteActif: { color: "#fff", fontWeight: "bold" },
});
