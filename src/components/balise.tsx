import { C } from "@/constants/design";
import { useEffect, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";

function Onde({ delai }: { delai: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.sequence([
      Animated.delay(delai),
      Animated.loop(
        Animated.timing(v, {
          toValue: 1,
          duration: 2400,
          useNativeDriver: true,
        }),
      ),
    ]);
    anim.start();
    return () => anim.stop();
  }, [v, delai]);
  return (
    <Animated.View
      style={[
        s.onde,
        {
          opacity: v.interpolate({
            inputRange: [0, 0.1, 1],
            outputRange: [0, 0.8, 0],
          }),
          transform: [
            {
              scale: v.interpolate({
                inputRange: [0, 1],
                outputRange: [0.5, 2],
              }),
            },
          ],
        },
      ]}
    />
  );
}

export default function Balise() {
  return (
    <View style={s.zone}>
      <Onde delai={0} />
      <Onde delai={800} />
      <Onde delai={1600} />
      <Svg width={96} height={96} viewBox="0 0 96 96">
        <Rect width={96} height={96} fill={C.blanc} />
        <Path d="M96 0 V96 H0 Z" fill={C.orange} />
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  zone: {
    width: 200,
    height: 200,
    alignItems: "center",
    justifyContent: "center",
  },
  onde: {
    position: "absolute",
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 2,
    borderColor: C.orange,
  },
});
