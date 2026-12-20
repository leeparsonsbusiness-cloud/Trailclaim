import { useTrailclaimStore } from "../data/Journal";
import { useEffect, useRef, useState } from "react";
import {
  View,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  PanResponder,
  Platform,
  ScrollView,
  AppState,
} from "react-native";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import ChevronUp from "lucide-react-native/icons/chevron-up";
import UserRound from "lucide-react-native/icons/user-round";
import Layers from "lucide-react-native/icons/layers";
import X from "lucide-react-native/icons/x";
import { SafeAreaView } from "react-native-safe-area-context";
import { Brand } from "../components/Brand";
import { Scene } from "../components/Scene";
import { pine, cream, gold, sienna, ui, mono, serif } from "../theme/tokens";
import { Biome } from "../data/biomes";
import { destinations, Route } from "./Destinations";
const week = 7 * 86400000;
function swipe(up: boolean, action: () => void) {
  const direction = up ? -1 : 1;
  return PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy * direction > 6,
    onPanResponderRelease: (_, g) => {
      if (g.dy * direction > 22) action();
    },
  }).panHandlers;
}
export function HomeScreen({
  biome,
  since,
  go,
  open,
  toggle,
}: {
  biome: Biome;
  since: number;
  go: (r: Route) => void;
  open: boolean;
  toggle: (open: boolean) => void;
}) {
  const { park, percent } = useTrailclaimStore();
  const [labelsVisible, setLabels] = useState(Date.now() - since < week);
  const fade = useRef(new Animated.Value(labelsVisible ? 1 : 0)).current;
  const slide = useRef(new Animated.Value(600)).current;
  useEffect(() => {
    const check = () => setLabels(Date.now() - since < week);
    const timer = setTimeout(check, Math.max(0, since + week - Date.now()));
    const sub = AppState.addEventListener("change", check);
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [since]);
  useEffect(() => {
    Animated.timing(fade, {
      toValue: labelsVisible ? 1 : 0,
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [labelsVisible, fade]);
  useEffect(() => {
    Animated.spring(slide, {
      toValue: open ? 0 : 600,
      overshootClamping: true,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [open, slide]);
  return (
    <View style={{ flex: 1 }}>
      <Scene biome={biome} />
      <SafeAreaView
        pointerEvents={open ? "none" : "auto"}
        accessibilityElementsHidden={open}
        importantForAccessibility={open ? "no-hide-descendants" : "auto"}
        style={{ flex: 1 }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            paddingTop: 16,
          }}
        >
          <Pressable
            accessibilityLabel={`Profile, ${percent(park.id)}% claimed`}
            onPress={() => go("Profile")}
            style={{
              backgroundColor: "#1a3326e6",
              borderRadius: 14,
              borderWidth: 1,
              borderColor: "#ffffff26",
              padding: 7,
              paddingRight: 13,
              flexDirection: "row",
              alignItems: "center",
              gap: 9,
            }}
          >
            <View
              style={{
                borderRadius: 20,
                padding: 6,
                borderWidth: 2,
                borderColor: gold,
                backgroundColor: "#264635",
              }}
            >
              <UserRound color={cream} size={16} />
            </View>
            <View>
              <Text
                style={{
                  fontFamily: mono,
                  fontVariant: ["tabular-nums"],
                  fontSize: 12,
                  color: cream,
                }}
              >
                {percent(park.id)}% CLAIMED
              </Text>
              <Text style={{ fontFamily: ui, fontSize: 10, color: "#cfd8cf" }}>
                Territory • Hiking
              </Text>
            </View>
          </Pressable>
          <Brand small />
        </View>
      </SafeAreaView>
      {destinations.slice(0, 5).map(({ name, x, y, Icon }) => (
        <Pressable
          key={name}
          accessibilityRole="button"
          accessibilityLabel={name}
          disabled={open}
          onPress={() => go(name)}
          style={({ pressed }) => ({
            position: "absolute",
            left: (x + "%") as `${number}%`,
            top: (y + "%") as `${number}%`,
            transform: [
              { translateX: "-50%" },
              { translateY: "-50%" },
              { scale: pressed ? 0.94 : 1 },
            ],
            backgroundColor: "#f5f0e6f0",
            borderRadius: 24,
            flexDirection: "row",
            alignItems: "center",
            paddingVertical: 7,
            paddingHorizontal: 11,
            boxShadow: "0 4px 14px #0004",
          })}
        >
          <Icon size={17} color={sienna} strokeWidth={2.2} />
          <Animated.View
            style={{
              opacity: fade,
              maxWidth: fade.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 92],
              }),
              overflow: "hidden",
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                fontFamily: ui,
                fontSize: 14,
                color: pine,
                paddingHorizontal: 6,
              }}
            >
              {name}
            </Text>
          </Animated.View>
        </Pressable>
      ))}
      <SafeAreaView
        edges={["bottom"]}
        style={{ position: "absolute", bottom: 0, width: "100%" }}
      >
        <View
          {...swipe(true, () => toggle(true))}
          style={{
            ...(Platform.OS === "web" ? { touchAction: "none" } : {}),
            flexShrink: 0,
          }}
        >
          <Pressable
            disabled={open}
            accessibilityRole="button"
            accessibilityLabel="Open destinations"
            onPress={() => toggle(true)}
            style={{
              height: 50,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <View style={{ alignItems: "center", gap: 2 }}>
              <ChevronUp size={16} color={cream} />
              <Text
                style={{
                  fontFamily: ui,
                  fontSize: 12,
                  color: cream,
                  opacity: 0.9,
                }}
              >
                Swipe up to explore
              </Text>
            </View>
          </Pressable>
        </View>
      </SafeAreaView>
      {open && (
        <Pressable
          accessibilityLabel="Dismiss"
          style={[StyleSheet.absoluteFill, { backgroundColor: "#081b1677" }]}
          onPress={() => toggle(false)}
        />
      )}
      <Animated.View
        pointerEvents={open ? "auto" : "none"}
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? "yes" : "no-hide-descendants"}
        style={{
          position: "absolute",
          bottom: 0,
          width: "100%",
          maxHeight: "90%",
          transform: [{ translateY: slide }],
          backgroundColor: cream,
          borderTopLeftRadius: 30,
          borderTopRightRadius: 30,
          paddingHorizontal: 24,
        }}
      >
        <SafeAreaView edges={["bottom"]} style={{ flexShrink: 1 }}>
          <View
            {...swipe(false, () => toggle(false))}
            style={{
              ...(Platform.OS === "web" ? { touchAction: "none" } : {}),
              flexShrink: 0,
              paddingVertical: 16,
            }}
          >
            <View
              style={{
                backgroundColor: "#bec1b4",
                height: 4,
                borderRadius: 4,
                width: 44,
                alignSelf: "center",
                marginBottom: 18,
              }}
            />
            <Text style={{ color: pine, fontFamily: serif, fontSize: 28 }}>
              {biome.name}
            </Text>
            <Pressable
              hitSlop={12}
              accessibilityLabel="Close destinations"
              style={{ position: "absolute", right: 0, bottom: 20 }}
              onPress={() => toggle(false)}
            >
              <X color={pine} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
            {[
              ...destinations,
              { name: "Biome Switcher" as const, Icon: Layers },
            ].map(({ name, Icon }) => (
              <Pressable
                key={name}
                accessibilityRole="button"
                onPress={() => go(name)}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 16,
                  height: 54,
                  borderTopWidth: 1,
                  borderColor: "#1a332620",
                  opacity: pressed ? 0.55 : 1,
                })}
              >
                <Icon color={sienna} size={21} />
                <Text
                  style={{ flex: 1, color: pine, fontFamily: ui, fontSize: 16 }}
                >
                  {name}
                </Text>
                <ChevronRight size={18} color={pine} />
              </Pressable>
            ))}
          </ScrollView>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}
