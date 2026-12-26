import {
  Animated,
  Image,
  View,
  StyleSheet,
  Platform,
  AccessibilityInfo,
  useWindowDimensions,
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

export interface BiomeLandmarkLayout {
  /** Exact SVG trail path in 400x711 (9:16) image coordinates hugging the real dirt trail */
  trailPath: string;
  /** Approximate path length for Claim Gold progressive glow */
  pathLength: number;
  /** Exact percentage coordinates inside the 9:16 cover frame for each landmark node */
  nodes: {
    Trailhead: { x: number; y: number };
    Campfire: { x: number; y: number };
    Rocks: { x: number; y: number };
    Castle: { x: number; y: number };
    Trails: { x: number; y: number };
  };
  /** Real campfire pit position (% inside 9:16 image) for smoke & embers */
  firePit: { x: number; y: number };
}

// 9:16 natural aspect ratio of all 5 photorealistic Home plates (400 x 711 viewBox)
const PLATE_W = 400;
const PLATE_H = 711;
const PLATE_ASPECT = PLATE_W / PLATE_H;

const STANDARD_VALLEY_LAYOUT: BiomeLandmarkLayout = {
  // Follows the real dirt trail across lower bridge -> Campfire clearing -> upper river bend -> Rocks cliff -> Castle -> Summit Peak
  trailPath:
    "M 102 700 C 142 652 146 618 142 590 C 138 560 184 542 210 516 C 228 498 146 488 156 458 C 166 428 228 424 256 396 C 296 360 328 318 276 276 C 218 230 178 214 126 186",
  pathLength: 1080,
  nodes: {
    Trailhead: { x: 35.5, y: 83.0 },
    Campfire: { x: 52.5, y: 72.5 },
    Rocks: { x: 64.0, y: 55.7 },
    Castle: { x: 69.0, y: 38.8 },
    Trails: { x: 31.5, y: 26.2 },
  },
  firePit: { x: 52.5, y: 72.5 },
};

const SIERRA_VALLEY_LAYOUT: BiomeLandmarkLayout = {
  // Follows the real sunlit dirt path along the left bank -> crosses the real wooden footbridge -> green meadow -> real Campfire pit -> granite boulder scree -> stone Castle -> Summit Peak
  trailPath:
    "M 18 654 C 52 612 72 586 72 556 C 72 518 62 478 88 438 C 122 436 164 494 224 552 C 254 514 248 456 256 410 C 266 356 332 318 318 272 C 276 238 188 206 114 164",
  pathLength: 1220,
  nodes: {
    Trailhead: { x: 18.0, y: 78.2 },
    Campfire: { x: 56.0, y: 77.6 },
    Rocks: { x: 64.0, y: 57.6 },
    Castle: { x: 79.5, y: 38.2 },
    Trails: { x: 28.5, y: 23.1 },
  },
  firePit: { x: 56.0, y: 77.6 },
};

export function getBiomeLayout(biomeId: string): BiomeLandmarkLayout {
  if (biomeId === "high_sierra") return SIERRA_VALLEY_LAYOUT;
  return STANDARD_VALLEY_LAYOUT;
}

/**
 * Computes the exact `resizeMode="cover"` box for our 9:16 Home plates so the
 * photographic background, SVG glowing trail, campfire smoke, and hotspot pills
 * share ONE pixel-locked coordinate frame on every iPhone & Web viewport.
 */
export function useCoverFrame() {
  const { width, height } = useWindowDimensions();
  const containerW = Platform.OS === "web" && width >= 600 ? Math.min(460, width) : width;
  const containerH = Platform.OS === "web" && width >= 600 && height >= 540 ? Math.min(920, height - 36) : height;
  const containerAspect = containerW / Math.max(1, containerH);

  let frameW: number;
  let frameH: number;
  if (containerAspect > PLATE_ASPECT) {
    frameW = containerW;
    frameH = containerW / PLATE_ASPECT;
  } else {
    frameH = containerH;
    frameW = containerH * PLATE_ASPECT;
  }
  const offsetX = (containerW - frameW) / 2;
  const offsetY = (containerH - frameH) / 2;
  return { containerW, containerH, frameW, frameH, offsetX, offsetY };
}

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
  const { frameW, frameH, offsetX, offsetY } = useCoverFrame();
  const layout = getBiomeLayout(biome.id);

  useEffect(() => {
    const wLoop = Animated.loop(
      Animated.timing(weatherAnim, {
        toValue: 1,
        duration:
          atmosphere === "rain"
            ? 1800
            : atmosphere === "snow" || biome.id === "alpine_snow"
              ? 8200
              : 11500,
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
  }, [weatherAnim, smokeAnim, pulseAnim, atmosphere, biome.id]);

  const litFraction = Math.min(1, Math.max(0.16, claimPct / 100));
  const dashOffset = layout.pathLength * (1 - litFraction);

  const skyTint: [string, string, string] =
    daylight === "night"
      ? ["#040d14c2", "#08171c55", "#061511b8"]
      : daylight === "sunset"
        ? ["#3c1d1066", "#d4843618", "#0b1e168c"]
        : atmosphere === "rain" || atmosphere === "mist"
          ? ["#17252680", "#2c3c3c18", "#081c1588"]
          : ["#081c1958", "#00000000", "#071f1972"];

  const nodeCoords = [
    layout.nodes.Trailhead,
    layout.nodes.Campfire,
    layout.nodes.Rocks,
    layout.nodes.Castle,
    layout.nodes.Trails,
  ].map((n) => [(n.x / 100) * PLATE_W, (n.y / 100) * PLATE_H]);

  const isSnow = atmosphere === "snow" || biome.id === "alpine_snow";
  const isMist = atmosphere === "mist" || biome.id === "pnw_rainforest";
  const isAutumn = biome.id === "appalachian_autumn" && !isSnow;

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: pine, overflow: "hidden" }]}
    >
      {/* PIXEL-LOCKED 9:16 COVER CONTAINER: Image + SVG Path + Campfire Smoke align 1:1 on every screen */}
      <View
        style={{
          position: "absolute",
          left: offsetX,
          top: offsetY,
          width: frameW,
          height: frameH,
        }}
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

        {/* Dynamic Claim Gold Trail hugging the exact real dirt path & landmarks */}
        {!hideTrail && (
          <Svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${PLATE_W} ${PLATE_H}`}
            preserveAspectRatio="xMidYMid meet"
            style={StyleSheet.absoluteFill}
          >
            {/* Unclaimed subtle cream dashed baseline along the real trail */}
            <Path
              d={layout.trailPath}
              fill="none"
              stroke="#f5f0e6"
              strokeWidth={2.2}
              strokeDasharray="5 6"
              strokeLinecap="round"
              opacity={0.44}
            />

            {/* 4-Layer Radiant Sunlit Claim Gold Glow climbing higher as Park % grows */}
            {[15, 8, 3.2, 1.3].map((w, i) => (
              <Path
                key={w}
                d={layout.trailPath}
                fill="none"
                stroke={i === 3 ? "#fff7dc" : i === 2 ? "#f6d06b" : gold}
                strokeWidth={w}
                strokeDasharray={`${layout.pathLength} ${layout.pathLength}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                opacity={[
                  daylight === "night" ? 0.28 : 0.16,
                  daylight === "night" ? 0.48 : 0.34,
                  0.96,
                  1,
                ][i]}
              />
            ))}

            {/* Glowing landmark anchor nodes pinned to the real trail */}
            {nodeCoords.map(([cx, cy], idx) => (
              <Circle
                key={idx}
                cx={cx}
                cy={cy}
                r={4.8}
                fill="#ffd670"
                stroke="#fff8e0"
                strokeWidth={1.6}
                opacity={0.95}
              />
            ))}
          </Svg>
        )}

        {/* ALWAYS-LIVE CAMPFIRE EMBER GLOW & RISING SMOKE WISPS AT EXACT REAL PIT */}
        <View
          style={{
            position: "absolute",
            left: `${layout.firePit.x}%`,
            top: `${layout.firePit.y}%`,
            width: 84,
            height: 150,
            marginLeft: -42,
            marginTop: -128,
          }}
        >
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
                  daylight === "night" ? 0.2 : 0.09,
                  daylight === "night" ? 0.38 : 0.2,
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
                outputRange: [0.22, 0.46],
              }),
            }}
          />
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
          {Array.from({ length: 5 }, (_, i) => {
            const p = Animated.modulo(Animated.add(smokeAnim, (i * 0.21) % 1), 1);
            return (
              <Animated.View
                key={`spark-${i}`}
                style={{
                  position: "absolute",
                  bottom: 20,
                  left: 39 + ((i % 3) - 1) * 4,
                  width: 3,
                  height: 3,
                  borderRadius: 2,
                  backgroundColor: "#ffd97d",
                  opacity: p.interpolate({
                    inputRange: [0, 0.2, 0.85, 1],
                    outputRange: [0, 0.9, 0.2, 0],
                  }),
                  transform: [
                    { translateY: Animated.multiply(p, -76 - i * 8) },
                    {
                      translateX: Animated.multiply(
                        p,
                        (i % 2 === 0 ? 1 : -1) * (8 + i * 3),
                      ),
                    },
                  ],
                }}
              />
            );
          })}
        </View>
      </View>

      {/* LIVING BIOME WEATHER ATMOSPHERE OVERLAY (1a — Snow, Mist, Autumn Leaves, Sun Motes) */}
      {isSnow &&
        Array.from({ length: 18 }, (_, i) => {
          const p = Animated.modulo(Animated.add(weatherAnim, i / 18), 1);
          const sz = 2.5 + (i % 3) * 1.4;
          return (
            <Animated.View
              key={`snow-${i}`}
              style={{
                position: "absolute",
                left: `${(i * 17 + 5) % 94}%`,
                top: -12,
                width: sz,
                height: sz,
                borderRadius: sz,
                backgroundColor: "#ffffff",
                opacity: p.interpolate({
                  inputRange: [0, 0.15, 0.85, 1],
                  outputRange: [0, 0.72, 0.55, 0],
                }),
                transform: [
                  { translateY: Animated.multiply(p, 820) },
                  {
                    translateX: Animated.multiply(
                      p,
                      (i % 2 === 0 ? 1 : -1) * (24 + (i % 4) * 10),
                    ),
                  },
                ],
              }}
            />
          );
        })}

      {atmosphere === "rain" &&
        Array.from({ length: 18 }, (_, i) => {
          const p = Animated.modulo(Animated.add(weatherAnim, i / 18), 1);
          return (
            <Animated.View
              key={`rain-${i}`}
              style={{
                position: "absolute",
                left: `${(i * 19 + 4) % 96}%`,
                top: -20,
                width: 1.5,
                height: 16,
                borderRadius: 1,
                backgroundColor: "#d9e8ef",
                opacity: 0.42,
                transform: [
                  { translateY: Animated.multiply(p, 860) },
                  { translateX: Animated.multiply(p, -40) },
                ],
              }}
            />
          );
        })}

      {isMist &&
        !isSnow &&
        Array.from({ length: 3 }, (_, i) => {
          const p = Animated.modulo(Animated.add(weatherAnim, i / 3), 1);
          return (
            <Animated.View
              key={`mist-${i}`}
              style={{
                position: "absolute",
                top: `${22 + i * 20}%`,
                left: -140,
                width: 340,
                height: 74,
                borderRadius: 48,
                backgroundColor: "#e8f0ec",
                opacity: p.interpolate({
                  inputRange: [0, 0.35, 0.7, 1],
                  outputRange: [0, 0.14, 0.1, 0],
                }),
                transform: [{ translateX: Animated.multiply(p, 580) }],
              }}
            />
          );
        })}

      {isAutumn &&
        Array.from({ length: 9 }, (_, i) => {
          const p = Animated.modulo(Animated.add(weatherAnim, i / 9), 1);
          return (
            <Animated.View
              key={`leaf-${i}`}
              style={{
                position: "absolute",
                left: `${(i * 23 + 8) % 90}%`,
                top: -12,
                width: 6,
                height: 4,
                borderRadius: 3,
                backgroundColor: i % 2 === 0 ? "#d97a2b" : "#e3a634",
                opacity: p.interpolate({
                  inputRange: [0, 0.15, 0.85, 1],
                  outputRange: [0, 0.75, 0.5, 0],
                }),
                transform: [
                  { translateY: Animated.multiply(p, 780) },
                  {
                    translateX: Animated.multiply(
                      p,
                      (i % 2 === 0 ? 1 : -1) * (36 + i * 4),
                    ),
                  },
                ],
              }}
            />
          );
        })}

      {!isSnow &&
        !isMist &&
        !isAutumn &&
        atmosphere !== "rain" &&
        daylight !== "night" &&
        Array.from({ length: 10 }, (_, i) => {
          const p = Animated.modulo(Animated.add(weatherAnim, i / 10), 1);
          return (
            <Animated.View
              key={`mote-${i}`}
              style={{
                position: "absolute",
                left: `${(i * 19 + 9) % 88}%`,
                top: `${16 + (i * 13) % 58}%`,
                width: 3,
                height: 3,
                borderRadius: 2,
                backgroundColor: "#fff0bf",
                opacity: p.interpolate({
                  inputRange: [0, 0.4, 0.8, 1],
                  outputRange: [0, 0.42, 0.18, 0],
                }),
                transform: [
                  { translateY: Animated.multiply(p, -34) },
                  { translateX: Animated.multiply(p, (i % 2 === 0 ? 1 : -1) * 18) },
                ],
              }}
            />
          );
        })}
    </View>
  );
}
