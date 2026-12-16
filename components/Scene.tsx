import {
  Animated,
  Image,
  View,
  StyleSheet,
  Platform,
  AccessibilityInfo,
} from "react-native";
import { useEffect, useRef, ReactNode } from "react";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path } from "react-native-svg";
import { gold, pine } from "../theme/tokens";
import type { Biome } from "../data/biomes";
export function Scene({ biome, plate }: { biome: Biome; plate?: ReactNode }) {
  const drift = useRef(new Animated.Value(0)).current;
  const hot = ["high_desert", "appalachian_autumn"].includes(biome.id);
  const snow = biome.id === "alpine_snow";
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(drift, {
        toValue: 1,
        duration: 8500,
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      }),
    );
    let live = true;
    const motion = (reduced: boolean) => {
      if (live) {
        if (reduced) loop.stop();
        else loop.start();
      }
    };
    AccessibilityInfo.isReduceMotionEnabled().then(motion);
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      motion,
    );
    return () => {
      live = false;
      loop.stop();
      sub.remove();
    };
  }, [drift]);
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: pine }]}
    >
      {plate ?? (
        <Image source={biome.image} style={{ width: "100%", height: "100%" }} />
      )}
      <LinearGradient
        colors={["#081c19bc", "#182c230d", "#071f19aa"]}
        style={StyleSheet.absoluteFill}
      />
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 400 800"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        {[16, 8, 3, 1].map((w, i) => (
          <Path
            key={w}
            d="M160 820 Q210 745 112 688 C-20 602 346 643 272 560 S35 535 136 424 S377 393 284 280 S44 241 120 152"
            fill="none"
            stroke={i === 3 ? "#ffe38c" : gold}
            strokeWidth={w}
            opacity={[0.13, 0.32, 1, 1][i]}
          />
        ))}
      </Svg>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            opacity: drift.interpolate({
              inputRange: [0, 0.25, 0.75, 1],
              outputRange: [0, 1, 1, 0],
            }),
            transform: [
              {
                translateX: drift.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-18, 22],
                }),
              },
              {
                translateY: drift.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, hot ? -95 : snow ? 110 : -32],
                }),
              },
            ],
          },
        ]}
      >
        {Array.from({ length: 40 }, (_, i) => {
          const size = hot || snow ? 2 + (i % 4) : 25 + (i % 6) * 11;
          return (
            <View
              key={i}
              style={{
                position: "absolute",
                left: (((i * 37) % 101) + "%") as `${number}%`,
                top: (((i * i * 17) % 103) + "%") as `${number}%`,
                width: size,
                height: size,
                borderRadius: size,
                backgroundColor: hot ? "#ffc552" : "white",
                opacity: hot || snow ? 0.35 + (i % 4) * 0.15 : 0.024,
              }}
            />
          );
        })}
      </Animated.View>
    </View>
  );
}
