import {
  Animated,
  Image,
  View,
  StyleSheet,
  Platform,
  AccessibilityInfo,
} from "react-native";
import { useEffect, useRef, type ReactNode } from "react";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path, Circle } from "react-native-svg";
import { gold, pine } from "../theme/tokens";
import type {
  Biome,
  DaylightPhase,
  WeatherAtmosphere,
} from "../data/biomes";

// Calibrated to the exact landmarks across all 5 photorealistic Home plates:
// Trailhead (146,688) -> Campfire (224,588) -> Rocks (288,464) -> Castle (288,304) -> Summit Peak (124,208)
const TRAIL_PATH =
  "M146 688 C236 690 364 606 346 530 C332 478 296 474 288 464 C266 440 242 426 276 406 C332 374 374 344 288 304 C216 272 198 242 124 208";
const CAMPFIRE_BRANCH = "M224 588 C196 552 126 520 156 472 C188 422 214 396 276 406";
const PATH_LENGTH = 1380;

export function Scene({
  biome,
  atmosphere = "clear",
  daylight = "day",
  claimPct = 0,
  campfireHot = false,
  hideTrail = false,
  plate,
}: {
  biome: Biome;
  atmosphere?: WeatherAtmosphere;
  daylight?: DaylightPhase;
  claimPct?: number;
  campfireHot?: boolean;
  hideTrail?: boolean;
  plate?: ReactNode;
}) {
  const weatherAnim = useRef(new Animated.Value(0)).current;
  const smokeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const wLoop = Animated.loop(
      Animated.timing(weatherAnim, {
        toValue: 1,
        duration: atmosphere === "rain" ? 1900 : atmosphere === "snow" ? 7200 : 10500,
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      }),
    );
    const sLoop = Animated.loop(
      Animated.timing(smokeAnim, {
        toValue: 1,
        duration: 4600,
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      }),
    );
    const pLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1800,
          useNativeDriver: Platform.OS !== "web",
          isInteraction: false,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: Platform.OS !== "web",
          isInteraction: false,
        }),
      ]),
    );

    let alive = true;
    const apply = (reduced: boolean) => {
      if (!alive) return;
      if (reduced) {
        wLoop.stop();
        sLoop.stop();
        pLoop.stop();
      } else {
        wLoop.start();
        sLoop.start();
        pLoop.start();
      }
    };
    void AccessibilityInfo.isReduceMotionEnabled().then(apply);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", apply);
    return () => {
      alive = false;
      wLoop.stop();
      sLoop.stop();
      pLoop.stop();
      sub.remove();
    };
  }, [weatherAnim, smokeAnim, pulseAnim, atmosphere]);

  const litFraction = Math.min(1, Math.max(0.14, claimPct / 100));
  const dashOffset = PATH_LENGTH * (1 - litFraction);

  const skyTint: [string, string, string] =
    daylight === "night"
      ? ["#040d14c2", "#08171c55", "#061511b8"]
      : daylight === "sunset"
        ? ["#3c1d1066", "#d4843618", "#0b1e168c"]
        : atmosphere === "rain" || atmosphere === "mist"
          ? ["#17252680", "#2c3c3c18", "#081c1588"]
          : ["#081c1958", "#00000000", "#071f1972"];

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: pine }]}
    >
      {plate ?? (
        <Image
          source={biome.image}
          resizeMode="cover"
          style={{ width: "100%", height: "100%" }}
        />
      )}

      {/* Real Day / Sunset / Starry Twilight Atmosphere */}
      <LinearGradient colors={skyTint} style={StyleSheet.absoluteFill} />

      {/* Dynamic Claim Gold trail path over the real photographic landmarks */}
      {!hideTrail && (
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 400 800"
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
        >
          {/* Subtle valley branch leading from the Campfire clearing */}
          <Path
            d={CAMPFIRE_BRANCH}
            fill="none"
            stroke="#f5f0e6"
            strokeWidth={2}
            strokeDasharray="5 6"
            opacity={0.3}
          />

          {/* Unclaimed dim baseline path */}
          <Path
            d={TRAIL_PATH}
            fill="none"
            stroke="#f5f0e6"
            strokeWidth={2.4}
            strokeDasharray="6 6"
            opacity={0.36}
          />

          {/* Dynamic Claim Gold glowing path climbing higher as Park % grows */}
          {[14, 7, 3, 1.3].map((w, i) => (
            <Path
              key={w}
              d={TRAIL_PATH}
              fill="none"
              stroke={i === 3 ? "#fff2bf" : gold}
              strokeWidth={w}
              strokeDasharray={`${PATH_LENGTH} ${PATH_LENGTH}`}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
              opacity={[
                daylight === "night" ? 0.26 : 0.16,
                daylight === "night" ? 0.48 : 0.34,
                0.96,
                1,
              ][i]}
            />
          ))}

          {/* Glowing trail anchor nodes aligned to real plate landmarks */}
          {[
            [146, 688],
            [224, 588],
            [288, 464],
            [288, 304],
            [124, 208],
          ].map(([cx, cy], idx) => (
            <Circle
              key={idx}
              cx={cx}
              cy={cy}
              r={5.2}
              fill="#ffd670"
              stroke="#fff8e0"
              strokeWidth={1.6}
              opacity={0.94}
            />
          ))}
        </Svg>
      )}

      {/* ALWAYS-LIVE CAMPFIRE EMBER GLOW & RISING SMOKE WISPS AT REAL RIVER CAMPFIRE PIT (55%, 77.5%) */}
      <View
        style={{
          position: "absolute",
          left: "55%",
          top: "77.5%",
          width: 84,
          height: 150,
          marginLeft: -42,
          marginTop: -128,
        }}
      >
        {/* Soft feathered breathing hearth glow */}
        <Animated.View
          style={{
            position: "absolute",
            bottom: 8,
            left: 22,
            width: 40,
            height: 26,
            borderRadius: 20,
            backgroundColor: campfireHot ? "#ff7b24" : "#ffa83b",
            opacity: pulseAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [
                daylight === "night" ? 0.16 : 0.08,
                daylight === "night" ? 0.34 : 0.18,
              ],
            }),
            transform: [
              {
                scale: pulseAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.92, 1.18],
                }),
              },
            ],
          }}
        />
        <Animated.View
          style={{
            position: "absolute",
            bottom: 13,
            left: 33,
            width: 18,
            height: 12,
            borderRadius: 10,
            backgroundColor: "#ffd261",
            opacity: pulseAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.22, 0.45],
            }),
          }}
        />
        {/* 7 rising translucent smoke wisps */}
        {Array.from({ length: 7 }, (_, i) => {
          const p = Animated.modulo(Animated.add(smokeAnim, i / 7), 1);
          const wispSize = 16 + (i % 3) * 9;
          return (
            <Animated.View
              key={`smoke-${i}`}
              style={{
                position: "absolute",
                bottom: 22,
                left: 34 + ((i % 3) - 1) * 5,
                width: wispSize,
                height: wispSize,
                borderRadius: wispSize,
                backgroundColor: "#f3efe6",
                opacity: p.interpolate({
                  inputRange: [0, 0.2, 0.75, 1],
                  outputRange: [0, 0.28, 0.12, 0],
                }),
                transform: [
                  { translateY: Animated.multiply(p, -104) },
                  {
                    translateX: Animated.multiply(
                      p,
                      (i % 2 === 0 ? 1 : -1) * (9 + i * 2),
                    ),
                  },
                  {
                    scale: p.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.5, 2.1],
                    }),
                  },
                ],
              }}
            />
          );
        })}
        {/* Rising tiny warm sparks */}
        {Array.from({ length: 5 }, (_, i) => {
          const p = Animated.modulo(Animated.add(smokeAnim, (i * 0.21) % 1), 1);
          return (
            <Animated.View
              key={`spark-${i}`}
              style={{
                position: "absolute",
                bottom: 18,
                left: 40 + ((i * 7) % 12) - 6,
                width: 3,
                height: 3,
                borderRadius: 2,
                backgroundColor: "#ffd261",
                opacity: p.interpolate({
                  inputRange: [0, 0.15, 0.7, 1],
                  outputRange: [0, 0.95, 0.4, 0],
                }),
                transform: [
                  { translateY: Animated.multiply(p, -60) },
                  { translateX: Animated.multiply(p, Math.sin(i * 2) * 12) },
                ],
              }}
            />
          );
        })}
      </View>

      {/* REAL LIVE WEATHER LAYER: SNOW / RAIN / MIST / NIGHT FIREFLIES */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            opacity: weatherAnim.interpolate({
              inputRange: [0, 0.12, 0.88, 1],
              outputRange: [0.15, 1, 1, 0.15],
            }),
            transform: [
              {
                translateX: weatherAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange:
                    atmosphere === "rain"
                      ? [18, -32]
                      : atmosphere === "mist"
                        ? [-34, 34]
                        : [-14, 18],
                }),
              },
              {
                translateY: weatherAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange:
                    atmosphere === "snow"
                      ? [-24, 130]
                      : atmosphere === "rain"
                        ? [-30, 180]
                        : atmosphere === "mist"
                          ? [0, -10]
                          : [10, -45],
                }),
              },
            ],
          },
        ]}
      >
        {atmosphere === "snow" &&
          Array.from({ length: 42 }, (_, i) => {
            const size = 2.5 + (i % 4) * 1.1;
            return (
              <View
                key={`snow-${i}`}
                style={{
                  position: "absolute",
                  left: (((i * 29) % 100) + "%") as `${number}%`,
                  top: (((i * 19) % 100) + "%") as `${number}%`,
                  width: size,
                  height: size,
                  borderRadius: size,
                  backgroundColor: "#ffffff",
                  opacity: 0.4 + (i % 4) * 0.14,
                }}
              />
            );
          })}

        {atmosphere === "rain" &&
          Array.from({ length: 34 }, (_, i) => (
            <View
              key={`rain-${i}`}
              style={{
                position: "absolute",
                left: (((i * 31) % 100) + "%") as `${number}%`,
                top: (((i * 23) % 100) + "%") as `${number}%`,
                width: 1.5,
                height: 16 + (i % 3) * 6,
                borderRadius: 2,
                backgroundColor: "#dcecf2",
                opacity: 0.35 + (i % 3) * 0.12,
                transform: [{ rotate: "14deg" }],
              }}
            />
          ))}

        {atmosphere === "mist" &&
          Array.from({ length: 12 }, (_, i) => (
            <View
              key={`mist-${i}`}
              style={{
                position: "absolute",
                left: ((((i * 37) % 110) - 10) + "%") as `${number}%`,
                top: ((18 + (i * 13) % 62) + "%") as `${number}%`,
                width: 140 + (i % 3) * 55,
                height: 36 + (i % 2) * 18,
                borderRadius: 40,
                backgroundColor: "#ffffff",
                opacity: 0.08 + (i % 3) * 0.03,
              }}
            />
          ))}

        {atmosphere === "clear" &&
          daylight === "night" &&
          Array.from({ length: 18 }, (_, i) => (
            <View
              key={`star-${i}`}
              style={{
                position: "absolute",
                left: (((i * 41) % 98) + "%") as `${number}%`,
                top: (((i * 23) % 85) + "%") as `${number}%`,
                width: i > 10 ? 3 : 2,
                height: i > 10 ? 3 : 2,
                borderRadius: 3,
                backgroundColor: i > 10 ? "#ffd972" : "#ffffff",
                opacity: i > 10 ? 0.55 : 0.45,
              }}
            />
          ))}
      </Animated.View>
    </View>
  );
}
