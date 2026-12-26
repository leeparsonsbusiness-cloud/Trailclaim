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
import BadgeCheck from "lucide-react-native/icons/badge-check";
import { Back, s } from "./Field";
import { pine, gold, cream, ui } from "../theme/tokens";
import { biomes, type Biome } from "../data/biomes";

export type Props = {
  biome: Biome;
  back: () => void;
  openTrail: (id: string) => void;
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
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(a, {
        toValue: 1,
        duration: 3300,
        isInteraction: false,
        useNativeDriver: Platform.OS !== "web",
      }),
    );
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((r) => {
      if (alive && !r) loop.start();
    });
    return () => {
      alive = false;
      loop.stop();
    };
  }, [a]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View
        style={{
          width: 98,
          height: 72,
          position: "absolute",
          left: "50%",
          marginLeft: -49,
          top: "56%",
          borderRadius: 60,
          backgroundColor: "#ff962e",
          opacity: a.interpolate({
            inputRange: [0, 0.12, 0.2, 0.32, 0.37, 0.55, 0.7, 0.86, 1],
            outputRange: [0.06, 0.21, 0.05, 0.17, 0.09, 0.25, 0.09, 0.2, 0.06],
          }),
        }}
      />
      {Array.from({ length: 18 }, (_, i) => {
        const t = Animated.modulo(Animated.add(a, i / 18), 1),
          smoke = i % 4 === 0,
          size = smoke ? 24 : (i % 3) + 1.5;
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              top: "74%",
              left: "50%",
              marginLeft: ((i * 13) % 39) - 18,
              width: size,
              height: size,
              borderRadius: 22,
              backgroundColor: smoke ? cream : "#ffc34b",
              opacity: t.interpolate({
                inputRange: [0, 0.25, 0.8, 1],
                outputRange: [0, smoke ? 0.12 : 1, smoke ? 0.03 : 0.4, 0],
              }),
              transform: [
                { translateY: Animated.multiply(t, -95) },
                { translateX: Animated.multiply(t, Math.sin(i) * 34) },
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
    const i = Math.max(
      0,
      biomes.findIndex((b) => b.id === biome.id),
    );
    return (
      <View style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
        <Image
          source={require("../assets/campfires.png")}
          resizeMode="stretch"
          style={{
            position: "absolute",
            width: "202%",
            height: "303%",
            left: i % 2 ? "-101.5%" : "-0.5%",
            top: (-0.5 - Math.floor(i / 2) * 101 + "%") as `${number}%`,
          }}
        />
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
          source={biome ? biome.image : require("../assets/snow.jpg")}
          style={s.photo}
        />
        <LinearGradient
          colors={["#08181255", "#0b2016aa"]}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }
  return (
    <Image
      source={biome ? biome.image : require("../assets/ridge.jpg")}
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
        <View style={[s.sheet, { marginTop: tabs ? 0 : -16 }]}>{children}</View>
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
