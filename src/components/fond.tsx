import { C } from "@/constants/design";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

function courbe(cx: number, cy: number, r: number) {
  let d = "";
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const k =
      r * (1 + 0.13 * Math.sin(3 * a + r / 70) + 0.07 * Math.sin(5 * a));
    d += `${i ? "L" : "M"}${cx + k * Math.cos(a)} ${cy + k * Math.sin(a)}`;
  }
  return d + "Z";
}

export default function Fond() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        {[40, 75, 110, 145, 180, 215, 250, 285].map((r) => (
          <Path
            key={r}
            d={courbe(320, 140, r)}
            stroke={C.ligne}
            strokeWidth={1.5}
            fill="none"
          />
        ))}
        {[50, 90, 130, 170, 210].map((r) => (
          <Path
            key={"b" + r}
            d={courbe(0, 640, r)}
            stroke={C.ligne}
            strokeWidth={1.5}
            fill="none"
          />
        ))}
      </Svg>
    </View>
  );
}
