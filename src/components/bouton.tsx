import { C, F } from "@/constants/design";
import { Pressable, StyleSheet, Text, View } from "react-native";

type Props = {
  titre: string;
  onPress: () => void;
  disabled?: boolean;
  secondaire?: boolean;
};

export default function Bouton({
  titre,
  onPress,
  disabled,
  secondaire,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={disabled && { opacity: 0.4 }}
    >
      {({ pressed }) => (
        <View style={[s.socle, secondaire && { backgroundColor: C.ligne }]}>
          <View
            style={[
              s.face,
              secondaire && { backgroundColor: C.panneau },
              { transform: [{ translateY: pressed ? 0 : -6 }] },
            ]}
          >
            <Text style={s.texte}>{titre}</Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  socle: { backgroundColor: C.ombre, borderRadius: 14, marginTop: 6 },
  face: {
    backgroundColor: C.orange,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  texte: {
    fontFamily: F.titre,
    fontSize: 24,
    letterSpacing: 1,
    color: C.blanc,
  },
});
