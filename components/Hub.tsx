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
import Svg, { Defs, RadialGradient, Stop, Ellipse } from "react-native-svg";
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
      {/* Photorealistic flickering radial amber firelight breathing over the real stones & logs */}
      <Animated.View
        style={{
          position: "absolute",
          left: "50%",
          marginLeft: -110,
          top: "38%",
          width: 220,
          height: 150,
          opacity: mainFlame.interpolate({
            inputRange: [0, 0.45, 1],
            outputRange: [0.26, 0.56, 0.38],
          }),
          transform: [
            {
              scale: mainFlame.interpolate({
                inputRange: [0, 1],
                outputRange: [0.94, 1.1],
              }),
            },
          ],
        }}
      >
        <Svg width="220" height="150" viewBox="0 0 220 150">
          <Defs>
            <RadialGradient id="fireHalo" cx="50%" cy="62%" r="50%">
              <Stop offset="0%" stopColor="#ffc35a" stopOpacity="0.68" />
              <Stop offset="44%" stopColor="#ff7b24" stopOpacity="0.26" />
              <Stop offset="100%" stopColor="#ff4d00" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="110" cy="92" rx="104" ry="56" fill="url(#fireHalo)" />
        </Svg>
      </Animated.View>

      {/* Subtle inner hearth shimmer synced to real photographed flame core */}
      <Animated.View
        style={{
          position: "absolute",
          left: "50%",
          marginLeft: -32,
          top: "52%",
          width: 64,
          height: 44,
          borderRadius: 32,
          backgroundColor: "#ffad33",
          opacity: sideFlame.interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [0.06, 0.2, 0.08],
          }),
          transform: [
            {
              scale: sideFlame.interpolate({
                inputRange: [0, 1],
                outputRange: [0.92, 1.14],
              }),
            },
          ],
        }}
      />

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
              top: smoke ? "60%" : "68%",
              left: "50%",
              marginLeft: ((i * 13) % 48) - 24,
              width: size,
              height: size,
              borderRadius: 22,
              backgroundColor: smoke
                ? cream
                : i % 3 === 0
                  ? "#fff1b8"
                  : i % 2 === 0
                    ? "#ffc94d"
                    : "#ff7b24",
              opacity: t.interpolate({
                inputRange: [0, 0.2, 0.76, 1],
                outputRange: [0, smoke ? 0.14 : 0.96, smoke ? 0.04 : 0.36, 0],
              }),
              transform: [
                { translateY: Animated.multiply(t, smoke ? -108 : -104) },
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
