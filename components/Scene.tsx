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
import Svg, {
  Defs,
  LinearGradient as Wash,
  Stop,
  Path,
  Circle,
} from "react-native-svg";
import { gold, pine } from "../theme/tokens";
import type {
  Biome,
  DaylightPhase,
  WeatherAtmosphere,
} from "../data/biomes";

const TRAIL_PATH =
  "M148 790 Q190 735 126 686 C36 626 322 630 264 562 S62 528 148 432 S348 390 278 290 S64 240 124 158";
const PATH_LENGTH = 1320;

export function Scene({
  biome,
  atmosphere = "clear",
  daylight = "day",
  claimPct = 0,
  campfireHot = false,
  plate,
}: {
  biome: Biome;
  atmosphere?: WeatherAtmosphere;
  daylight?: DaylightPhase;
  claimPct?: number;
  campfireHot?: boolean;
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
      ? ["#040d14d4", "#08171c77", "#061511cc"]
      : daylight === "sunset"
        ? ["#3c1d1088", "#d4843628", "#0b1e16ad"]
        : atmosphere === "rain" || atmosphere === "mist"
          ? ["#172526aa", "#2c3c3c3a", "#081c15aa"]
          : ["#081c199c", "#182c230c", "#071f19a8"];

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

      {/* Crisp mountain silhouette & dynamic Claim Gold trail path */}
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 400 800"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Landmarks daylight={daylight} />

        {/* Unclaimed dim baseline path */}
        <Path
          d={TRAIL_PATH}
          fill="none"
          stroke="#f5f0e6"
          strokeWidth={2.5}
          strokeDasharray="6 6"
          opacity={0.32}
        />

        {/* Dynamic Claim Gold glowing path climbing higher as Park % grows */}
        {[15, 7, 3, 1.3].map((w, i) => (
          <Path
            key={w}
            d={TRAIL_PATH}
            fill="none"
            stroke={i === 3 ? "#fff0b3" : gold}
            strokeWidth={w}
            strokeDasharray={`${PATH_LENGTH} ${PATH_LENGTH}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            opacity={[
              daylight === "night" ? 0.22 : 0.14,
              daylight === "night" ? 0.45 : 0.32,
              0.95,
              1,
            ][i]}
          />
        ))}

        {/* Glowing trail anchor nodes */}
        {[
          [126, 686],
          [264, 562],
          [148, 432],
          [278, 290],
          [124, 158],
        ].map(([cx, cy], idx) => (
          <Circle
            key={idx}
            cx={cx}
            cy={cy}
            r={5}
            fill="#ffd670"
            stroke="#fff7dc"
            strokeWidth={1.6}
            opacity={0.92}
          />
        ))}
      </Svg>

      {/* ALWAYS-LIVE CAMPFIRE EMBER GLOW & RISING SMOKE WISPS AT (66%, 70%) */}
      <View
        style={{
          position: "absolute",
          left: "65%",
          top: "69%",
          width: 90,
          height: 150,
          marginLeft: -45,
          marginTop: -125,
        }}
      >
        {/* Warm breathing hearth glow */}
        <Animated.View
          style={{
            position: "absolute",
            bottom: 8,
            left: 16,
            width: 58,
            height: 44,
            borderRadius: 30,
            backgroundColor: campfireHot ? "#ff7b24" : "#ffa83b",
            opacity: pulseAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [
                daylight === "night" ? 0.28 : 0.16,
                daylight === "night" ? 0.56 : 0.34,
              ],
            }),
            transform: [
              {
                scale: pulseAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.92, 1.14],
                }),
              },
            ],
          }}
        />
        {/* 7 rising translucent smoke wisps */}
        {Array.from({ length: 7 }, (_, i) => {
          const p = Animated.modulo(Animated.add(smokeAnim, i / 7), 1);
          const wispSize = 18 + (i % 3) * 10;
          return (
            <Animated.View
              key={`smoke-${i}`}
              style={{
                position: "absolute",
                bottom: 24,
                left: 36 + ((i % 3) - 1) * 6,
                width: wispSize,
                height: wispSize,
                borderRadius: wispSize,
                backgroundColor: "#f3efe6",
                opacity: p.interpolate({
                  inputRange: [0, 0.2, 0.75, 1],
                  outputRange: [0, 0.28, 0.12, 0],
                }),
                transform: [
                  { translateY: Animated.multiply(p, -108) },
                  {
                    translateX: Animated.multiply(
                      p,
                      (i % 2 === 0 ? 1 : -1) * (10 + i * 2),
                    ),
                  },
                  {
                    scale: p.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.55, 2.2],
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
                bottom: 20,
                left: 42 + ((i * 7) % 14) - 7,
                width: 3,
                height: 3,
                borderRadius: 2,
                backgroundColor: "#ffd261",
                opacity: p.interpolate({
                  inputRange: [0, 0.15, 0.7, 1],
                  outputRange: [0, 0.95, 0.4, 0],
                }),
                transform: [
                  { translateY: Animated.multiply(p, -64) },
                  { translateX: Animated.multiply(p, Math.sin(i * 2) * 14) },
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

function Landmarks({ daylight }: { daylight: DaylightPhase }) {
  const ridges = [
    "M0 168L21 154 33 156 56 136 68 139 85 117 91 120 99 108 105 112 118 98 129 115 135 114 147 132 157 129 178 151 189 149 234 176 252 169 293 185 342 172 400 188V270H0Z",
    "M0 336L49 311 85 310 155 326 191 305 231 299 242 282 261 280 270 257 291 255 306 246 333 259 347 247 361 248 400 221V390H0Z",
    "M0 579L40 566 74 561 131 587 177 577 203 579 243 557 275 551 313 549 349 523 355 528 379 516 400 519V659H0Z",
  ];
  return (
    <>
      <Defs>
        <Wash id="ridgeline" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop
            offset="0%"
            stopColor="#0b211b"
            stopOpacity={daylight === "night" ? 0.52 : 0.34}
          />
          <Stop offset="90%" stopColor="#12281e" stopOpacity={0} />
        </Wash>
      </Defs>
      {ridges.map((d) => (
        <Path key={d} d={d} fill="url(#ridgeline)" />
      ))}
      <Path fill={gold} d="M122 104V84L137 89 124 94V104Z" />
      <Path
        fill="#10231e"
        opacity={0.78}
        d="M258 265V238L264 227 270 238V246H276V223L282 209 288 223V241H292V233L297 222 302 233V244H308V228L313 220 319 228V264Z"
      />
      <Path
        fill={gold}
        opacity={daylight === "night" ? 0.95 : 0.65}
        d="M280 228h3v7h-3Z M263 241h3v6h-3Z M309 234h3v6h-3Z"
      />
      <Path
        fill="#e89435"
        d="M258 552Q249 540 262 526L262 536Q269 529 267 519Q290 539 273 552Z"
      />
    </>
  );
}
