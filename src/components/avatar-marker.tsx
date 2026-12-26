import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { Marker } from "react-native-maps";

export type Look = {
  id: string;
  user_id: string;
  avatar: string;
  couleur: string;
  photo: string | null;
};

type Props = {
  look?: Look;
  pseudo: string;
  latitude: number;
  longitude: number;
};

export default function AvatarMarker({
  look,
  pseudo,
  latitude,
  longitude,
}: Props) {
  // Android doit redessiner le marqueur un instant, le temps de charger la photo
  const [suivre, setSuivre] = useState(true);
  useEffect(() => {
    setSuivre(true);
    const t = setTimeout(() => setSuivre(false), 1000);
    return () => clearTimeout(t);
  }, [look?.photo, look?.avatar, look?.couleur]);

  const rond = {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: look?.couleur ?? "#fff",
  };

  return (
    <Marker
      coordinate={{ latitude, longitude }}
      title={pseudo}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={suivre}
    >
      {look?.photo ? (
        <Image source={{ uri: look.photo }} style={rond} />
      ) : (
        <View
          style={[
            rond,
            {
              backgroundColor: look?.couleur,
              alignItems: "center",
              justifyContent: "center",
            },
          ]}
        >
          <Text style={{ fontSize: 20 }}>{look?.avatar ?? "📍"}</Text>
        </View>
      )}
    </Marker>
  );
}
