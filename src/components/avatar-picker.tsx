import Bouton from "@/components/bouton";
import { C } from "@/constants/design";
import { supabase } from "@/lib/supabase";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

const AVATARS = ["🦊", "🐺", "🦅", "🐭", "🐱", "👻", "🥷", "🤖"];
const COULEURS = [
  "#FF5B14",
  "#FFD23F",
  "#2EC4B6",
  "#3A86FF",
  "#B75CFF",
  "#E5383B",
];

export default function AvatarPicker({ gameId }: { gameId: string }) {
  const [avatar, setAvatar] = useState(
    () => localStorage.getItem("avatar") ?? AVATARS[0],
  );
  const [couleur, setCouleur] = useState(
    () => localStorage.getItem("couleur") ?? COULEURS[0],
  );
  const [photo, setPhoto] = useState(() => localStorage.getItem("photo"));
  const [ouvert, setOuvert] = useState(false);

  useEffect(() => {
    localStorage.setItem("avatar", avatar);
    localStorage.setItem("couleur", couleur);
    supabase
      .rpc("set_avatar", {
        p_game_id: gameId,
        p_avatar: avatar,
        p_couleur: couleur,
      })
      .then(({ error }) => error && console.log(error.message));
  }, [gameId, avatar, couleur]);

  useEffect(() => {
    if (photo) localStorage.setItem("photo", photo);
    else localStorage.removeItem("photo");
    supabase
      .rpc("set_photo", { p_game_id: gameId, p_photo: photo })
      .then(({ error }) => error && console.log(error.message));
  }, [gameId, photo]);

  async function prendrePhoto() {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) return Alert.alert("Caméra refusée");
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      cameraType: ImagePicker.CameraType.front,
    });
    if (res.canceled) return;
    const image = await ImageManipulator.manipulate(res.assets[0].uri)
      .resize({ width: 160, height: 160 })
      .renderAsync();
    const petite = await image.saveAsync({
      format: SaveFormat.JPEG,
      compress: 0.6,
      base64: true,
    });
    setPhoto("data:image/jpeg;base64," + petite.base64);
  }

  return (
    <>
      <Bouton titre="Mon avatar" secondaire onPress={() => setOuvert(true)} />
      <Modal
        visible={ouvert}
        animationType="slide"
        onRequestClose={() => setOuvert(false)}
      >
        <View style={s.fenetre}>
          {photo && <Image source={{ uri: photo }} style={s.apercu} />}
          <Bouton
            titre={photo ? "Retirer la photo" : "Prendre une photo"}
            secondaire
            onPress={photo ? () => setPhoto(null) : prendrePhoto}
          />
          <View style={s.ligne}>
            {AVATARS.map((a) => (
              <Pressable
                key={a}
                onPress={() => setAvatar(a)}
                style={[s.case, a === avatar && { borderColor: couleur }]}
              >
                <Text style={s.emoji}>{a}</Text>
              </Pressable>
            ))}
          </View>
          <View style={s.ligne}>
            {COULEURS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setCouleur(c)}
                style={[
                  s.pastille,
                  { backgroundColor: c },
                  c === couleur && { borderColor: C.blanc },
                ]}
              />
            ))}
          </View>
          <Bouton titre="Terminé" onPress={() => setOuvert(false)} />
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  fenetre: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    gap: 24,
    backgroundColor: C.fond,
  },
  apercu: { width: 120, height: 120, borderRadius: 60, alignSelf: "center" },
  ligne: { flexDirection: "row", justifyContent: "space-between" },
  case: {
    padding: 3,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "transparent",
  },
  emoji: { fontSize: 24 },
  pastille: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: "transparent",
  },
});
