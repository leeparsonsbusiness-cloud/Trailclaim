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
import Svg, {
  Defs,
  LinearGradient as Wash,
  Stop,
  Path,
} from "react-native-svg";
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
        <Landmarks />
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

// Same 400 × 800 terrain coordinates as the claim path and hotspot centers.
function Landmarks() {
  const ridges = [
    "M0 168L21 154 33 156 56 136 68 139 85 117 91 120 99 108 105 112 118 98 129 115 135 114 147 132 157 129 178 151 189 149 234 176 252 169 293 185 342 172 400 188V270H0Z",
    "M0 336L49 311 85 310 155 326 191 305 231 299 242 282 261 280 270 257 291 255 306 246 333 259 347 247 361 248 400 221V390H0Z",
    "M0 382L25 392 49 387 64 405 107 402 120 384 143 380 158 393 170 396 181 415 220 434 263 429 312 453 400 433V506H0Z",
    "M0 579L40 566 74 561 131 587 177 577 203 579 243 557 275 551 313 549 349 523 355 528 379 516 400 519V659H0Z",
    "M0 647L29 664 69 654 78 661 107 662 121 676 154 670 226 704 269 691 317 696 400 638V803H0Z",
  ];
  return (
    <>
      <Defs>
        <Wash id="ridgeline" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#0b211b" stopOpacity={0.75} />
          <Stop offset="90%" stopColor="#12281e" stopOpacity={0} />
        </Wash>
      </Defs>
      {ridges.map((d) => (
        <Path key={d} d={d} fill="url(#ridgeline)" />
      ))}
      <Path
        fill="#eee7db"
        opacity={0.55}
        d="M86 126L99 108 105 112 118 98 137 127 121 113 116 119 114 111 104 119 100 115Z"
      />
      <Path fill={gold} d="M117 99V79L132 84 119 89V99Z" />
      <Path
        fill="#10231e"
        opacity={0.85}
        d="M260 263V235L266 224 272 235V244H278V221L284 207 290 221V239H294V231L299 220 304 231V242H310V226L315 218 321 226V262Z M81 671V637H84V671Z M66 639L72 635H99V643H72Z M106 655L126 635 148 655H143V667H111V655Z"
      />
      <Path
        fill={gold}
        opacity={0.75}
        d="M282 226h3v7h-3Z M265 239h3v6h-3Z M311 232h3v6h-3Z M118 655h6v6h-6Z M130 655h6v6h-6Z"
      />
      <Path
        fill="#172820"
        opacity={0.7}
        d="M96 403L112 372 131 370 144 394 152 382 177 397 185 424H93Z"
      />
      <Path
        fill="#e4973a"
        d="M262 540Q253 528 266 514L266 524Q273 517 271 507Q294 527 277 540Z"
      />
    </>
  );
}
