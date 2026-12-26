import { useRef, useEffect, type ReactNode } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Image,
  Animated,
  Platform,
  StyleSheet,
  AccessibilityInfo,
  KeyboardAvoidingView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path, Defs, RadialGradient, Stop, Ellipse } from "react-native-svg";
import BadgeCheck from "lucide-react-native/icons/badge-check";
import { Back, s } from "./Field";
import { pine, gold, cream, ui } from "../theme/tokens";
import type { Biome } from "../data/biomes";

export type Props = {
  biome: Biome;
  back: () => void;
  openTrail: (id: string) => void;
  navigate?: (route: string) => void;
  previewId?: string;
  initialFriendId?: string;
  initialTab?: number;
};

export function Segments({
  labels,
  selected,
  on,
}: {
  labels: readonly string[];
  selected: number;
  on: (i: number) => void;
}) {
  return (
    <View
      style={{
        backgroundColor: "#e9e4d9",
        borderRadius: 27,
        padding: 4,
        flexDirection: "row",
      }}
    >
      {labels.map((l, i) => (
        <Pressable
          key={l}
          accessibilityRole="button"
          accessibilityState={{ selected: i === selected }}
          onPress={() => on(i)}
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            minHeight: 37,
            borderRadius: 22,
            backgroundColor: selected === i ? pine : "transparent",
          }}
        >
          <Text
            style={{
              fontFamily: ui,
              fontSize: labels.length > 3 ? 11 : 13,
              color: selected === i ? cream : pine,
              textAlign: "center",
            }}
          >
            {l}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Fire() {
  // Three non-repeating staggered loops so flames dance organically like real fire
  const emberAnim = useRef(new Animated.Value(0)).current;
  const mainFlame = useRef(new Animated.Value(0)).current;
  const sideFlame = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const useNative = Platform.OS !== "web";
    const emberLoop = Animated.loop(
      Animated.timing(emberAnim, {
        toValue: 1,
        duration: 3400,
        isInteraction: false,
        useNativeDriver: useNative,
      }),
    );
    const mainLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(mainFlame, {
          toValue: 1,
          duration: 520,
          isInteraction: false,
          useNativeDriver: useNative,
        }),
        Animated.timing(mainFlame, {
          toValue: 0.25,
          duration: 380,
          isInteraction: false,
          useNativeDriver: useNative,
        }),
        Animated.timing(mainFlame, {
          toValue: 0.88,
          duration: 460,
          isInteraction: false,
          useNativeDriver: useNative,
        }),
        Animated.timing(mainFlame, {
          toValue: 0,
          duration: 540,
          isInteraction: false,
          useNativeDriver: useNative,
        }),
      ]),
    );
    const sideLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sideFlame, {
          toValue: 1,
          duration: 690,
          isInteraction: false,
          useNativeDriver: useNative,
        }),
        Animated.timing(sideFlame, {
          toValue: 0.15,
          duration: 440,
          isInteraction: false,
          useNativeDriver: useNative,
        }),
        Animated.timing(sideFlame, {
          toValue: 0.72,
          duration: 510,
          isInteraction: false,
          useNativeDriver: useNative,
        }),
        Animated.timing(sideFlame, {
          toValue: 0,
          duration: 610,
          isInteraction: false,
          useNativeDriver: useNative,
        }),
      ]),
    );

    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((r) => {
      if (alive && !r) {
        emberLoop.start();
        mainLoop.start();
        sideLoop.start();
      }
    });
    return () => {
      alive = false;
      emberLoop.stop();
      mainLoop.stop();
      sideLoop.stop();
    };
  }, [emberAnim, mainFlame, sideFlame]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Warm flickering radial firelight cast over stones & wood logs */}
      <Animated.View
        style={{
          position: "absolute",
          left: "50%",
          marginLeft: -82,
          top: "44%",
          width: 164,
          height: 112,
          opacity: mainFlame.interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [0.32, 0.58, 0.46],
          }),
          transform: [
            {
              scale: mainFlame.interpolate({
                inputRange: [0, 1],
                outputRange: [0.95, 1.08],
              }),
            },
          ],
        }}
      >
        <Svg width="164" height="112" viewBox="0 0 164 112">
          <Defs>
            <RadialGradient id="fireHalo" cx="50%" cy="62%" r="50%">
              <Stop offset="0%" stopColor="#ffaa38" stopOpacity="0.85" />
              <Stop offset="48%" stopColor="#ff6a14" stopOpacity="0.34" />
              <Stop offset="100%" stopColor="#ff4d00" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="82" cy="68" rx="76" ry="44" fill="url(#fireHalo)" />
        </Svg>
      </Animated.View>

      {/* Outer Warm Orange Flame Tongue (sways & stretches over real logs) */}
      <Animated.View
        style={{
          position: "absolute",
          left: "50%",
          marginLeft: -28,
          top: "43%",
          width: 56,
          height: 70,
          opacity: mainFlame.interpolate({
            inputRange: [0, 0.45, 1],
            outputRange: [0.58, 0.84, 0.68],
          }),
          transform: [
            {
              translateX: sideFlame.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [-2.5, 2.2, -1.5],
              }),
            },
            {
              translateY: mainFlame.interpolate({
                inputRange: [0, 1],
                outputRange: [3, -5],
              }),
            },
            {
              scaleY: mainFlame.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [0.88, 1.14, 0.96],
              }),
            },
            {
              scaleX: sideFlame.interpolate({
                inputRange: [0, 1],
                outputRange: [0.94, 1.07],
              }),
            },
          ],
        }}
      >
        <Svg width="56" height="70" viewBox="0 0 56 70">
          <Path
            d="M28 66 C12 66 6 50 11 36 C15 24 23 18 25 4 C31 15 39 21 43 34 C48 48 42 66 28 66 Z"
            fill="#ff6e1a"
            opacity="0.72"
          />
          <Path
            d="M28 64 C16 64 12 52 16 40 C19 31 24 26 27 12 C32 22 37 29 39 40 C42 52 38 64 28 64 Z"
            fill="#ffae2b"
            opacity="0.86"
          />
          <Path
            d="M28 62 C21 62 19 54 21 46 C23 39 26 35 28 24 C31 33 34 38 35 46 C36 54 34 62 28 62 Z"
            fill="#fff1ad"
            opacity="0.9"
          />
        </Svg>
      </Animated.View>

      {/* Secondary Left & Right Dancing Flame Licks */}
      <Animated.View
        style={{
          position: "absolute",
          left: "50%",
          marginLeft: -36,
          top: "52%",
          width: 30,
          height: 44,
          opacity: sideFlame.interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [0.42, 0.78, 0.5],
          }),
          transform: [
            {
              translateX: mainFlame.interpolate({
                inputRange: [0, 1],
                outputRange: [2, -3],
              }),
            },
            {
              scaleY: sideFlame.interpolate({
                inputRange: [0, 1],
                outputRange: [0.84, 1.18],
              }),
            },
          ],
        }}
      >
        <Svg width="30" height="44" viewBox="0 0 30 44">
          <Path
            d="M16 42 C7 42 4 32 8 22 C10 15 14 10 13 2 C19 10 24 17 24 27 C24 36 21 42 16 42 Z"
            fill="#ff8a1f"
            opacity="0.72"
          />
          <Path
            d="M16 40 C11 40 9 34 11 26 C13 21 15 18 15 12 C18 18 20 22 20 29 C20 35 19 40 16 40 Z"
            fill="#ffd452"
            opacity="0.82"
          />
        </Svg>
      </Animated.View>

      <Animated.View
        style={{
          position: "absolute",
          left: "50%",
          marginLeft: 6,
          top: "53%",
          width: 28,
          height: 42,
          opacity: mainFlame.interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [0.72, 0.42, 0.68],
          }),
          transform: [
            {
              translateX: sideFlame.interpolate({
                inputRange: [0, 1],
                outputRange: [-2, 3],
              }),
            },
            {
              scaleY: mainFlame.interpolate({
                inputRange: [0, 1],
                outputRange: [1.14, 0.85],
              }),
            },
          ],
        }}
      >
        <Svg width="28" height="42" viewBox="0 0 28 42">
          <Path
            d="M13 40 C6 40 4 31 6 22 C8 15 12 9 15 2 C18 10 23 17 22 27 C21 35 18 40 13 40 Z"
            fill="#ff7b1c"
            opacity="0.68"
          />
          <Path
            d="M13 38 C9 38 8 32 9 25 C11 20 13 16 14 11 C16 17 18 22 18 28 C18 34 16 38 13 38 Z"
            fill="#ffda66"
            opacity="0.8"
          />
        </Svg>
      </Animated.View>

      {/* Rising Glowing Embers & Gentle Dusk Woodsmoke */}
      {Array.from({ length: 20 }, (_, i) => {
        const t = Animated.modulo(Animated.add(emberAnim, i / 20), 1);
        const smoke = i % 5 === 0;
        const size = smoke ? 26 : (i % 3) + 1.8;
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              top: smoke ? "62%" : "70%",
              left: "50%",
              marginLeft: ((i * 13) % 44) - 22,
              width: size,
              height: size,
              borderRadius: 22,
              backgroundColor: smoke ? cream : i % 2 === 0 ? "#ffd15c" : "#ff8929",
              opacity: t.interpolate({
                inputRange: [0, 0.22, 0.78, 1],
                outputRange: [0, smoke ? 0.13 : 0.96, smoke ? 0.04 : 0.38, 0],
              }),
              transform: [
                { translateY: Animated.multiply(t, smoke ? -105 : -98) },
                { translateX: Animated.multiply(t, Math.sin(i * 1.4) * 32) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

export function HeaderImage({ kind, biome }: { kind: string; biome?: Biome }) {
  if (kind === "Campfire" && biome) {
    return (
      <View style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
        <Image source={biome.campfireImage} style={s.photo} />
        <Fire />
      </View>
    );
  }
  if (kind === "Rocks") {
    return <Image source={require("../assets/outcrop.jpg")} style={s.photo} />;
  }
  if (kind === "Castle") {
    return (
      <View style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
        <Image
          source={biome ? biome.peakImage : require("../assets/peak-snow.jpg")}
          style={s.photo}
        />
        <LinearGradient
          colors={["#08181244", "#0b201622", "#071710b8"]}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }
  return (
    <Image
      source={biome ? biome.peakImage : require("../assets/ridge.jpg")}
      style={s.photo}
    />
  );
}

export function Hub({
  kind,
  children,
  back,
  tabs,
  index = 0,
  change,
  action,
  biome,
}: {
  kind: string;
  children: ReactNode;
  back: () => void;
  tabs?: string[];
  index?: number;
  change?: (i: number) => void;
  action?: ReactNode;
  biome: Biome;
}) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => scroll.current?.scrollTo({ y: 0, animated: false }), [index]);
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={s.body}
    >
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <View style={{ backgroundColor: pine }}>
          <View style={{ width: "100%", aspectRatio: 2.05 }}>
            <HeaderImage kind={kind} biome={biome} />
            <LinearGradient
              style={StyleSheet.absoluteFill}
              colors={[
                "#07180fb0",
                "transparent",
                biome.id === "appalachian_autumn" ? "#7f351444" : "#142d2244",
              ]}
            />
            <View style={[s.between, { margin: 15 }]}>
              <Back on={back} />
              <Text
                style={[
                  s.kicker,
                  {
                    color: cream,
                    letterSpacing: 2,
                  },
                ]}
              >
                {kind.toUpperCase()}
              </Text>
              <View style={{ width: 42, alignItems: "flex-end" }}>{action}</View>
            </View>
          </View>
          {tabs && change && (
            <View
              style={{
                paddingHorizontal: 18,
                paddingBottom: 16,
                marginTop: kind === "Campfire" ? 0 : -14,
              }}
            >
              <Segments labels={tabs} selected={index} on={change} />
            </View>
          )}
        </View>
        <View
          style={[
            s.sheet,
            { marginTop: tabs ? -2 : -18, zIndex: 2 },
          ]}
        >
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Meter({ value }: { value: number }) {
  return (
    <View
      style={{
        height: 7,
        backgroundColor: "#e0dace",
        borderRadius: 5,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          backgroundColor: gold,
          height: 7,
          width: (Math.min(100, Math.max(0, value)) + "%") as `${number}%`,
        }}
      />
    </View>
  );
}

export function Avatar({
  name,
  uri,
  size = 38,
}: {
  name: string;
  uri?: string | null;
  size?: number;
}) {
  const initials = (name || "H")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <View
      style={{
        backgroundColor: pine,
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1.5,
        borderColor: gold,
        overflow: "hidden",
      }}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
        />
      ) : (
        <Text style={[s.label, { color: cream, fontSize: size * 0.36 }]}>
          {initials}
        </Text>
      )}
    </View>
  );
}

export function Seal({ text = "GPS Verified" }: { text?: string }) {
  return (
    <View style={[s.row, { gap: 4 }]}>
      <BadgeCheck color={pine} size={15} />
      <Text style={[s.small, { fontSize: 11, color: pine }]}>{text}</Text>
    </View>
  );
}

export function SearchBox({
  hint,
  value,
  on,
}: {
  hint: string;
  value: string;
  on: (v: string) => void;
}) {
  return (
    <TextInput
      accessibilityLabel={hint}
      placeholder={hint}
      placeholderTextColor="#5d675d"
      style={[s.box, s.label, { minHeight: 48 }]}
      value={value}
      onChangeText={on}
    />
  );
}

export const stamp = (time: number | string) =>
  new Date(time).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  }) +
  " · " +
  new Date(time).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
