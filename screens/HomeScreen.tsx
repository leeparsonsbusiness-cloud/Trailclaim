import { useEffect, useRef, useState } from "react";
import {
  View,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  Image,
  PanResponder,
  Platform,
  ScrollView,
} from "react-native";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import ChevronUp from "lucide-react-native/icons/chevron-up";
import CloudSun from "lucide-react-native/icons/cloud-sun";
import Moon from "lucide-react-native/icons/moon";
import Layers from "lucide-react-native/icons/layers";
import Navigation from "lucide-react-native/icons/navigation";
import X from "lucide-react-native/icons/x";
import { SafeAreaView } from "react-native-safe-area-context";
import { Brand } from "../components/Brand";
import { Scene, getBiomeLayout, useCoverFrame } from "../components/Scene";
import { useTrailclaimStore } from "../data/Journal";
import { useAuth } from "../services/supabase/AuthContext";
import {
  getActiveSessionMeta,
  type ActiveSessionMeta,
} from "../services/gps/backgroundTracker";
import { playSfx, syncBiomeAmbient } from "../services/audio/soundscape";
import { pine, cream, gold, sienna, ui, mono, serif } from "../theme/tokens";
import { destinations, type Route } from "./Destinations";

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
  go,
  open,
  toggle,
}: {
  go: (r: Route) => void;
  open: boolean;
  toggle: (open: boolean) => void;
}) {
  const { profile } = useAuth();
  const {
    activePark,
    parkClaimPercent,
    livingBiome,
    atmosphere,
    daylight,
    liveWeather,
    unreadCount,
    pendingFriendCount,
  } = useTrailclaimStore();

  const [interrupted, setInterrupted] = useState<ActiveSessionMeta | null>(null);
  const slide = useRef(new Animated.Value(600)).current;
  const { frameW, frameH, offsetX, offsetY } = useCoverFrame();
  const layout = getBiomeLayout(livingBiome.id);

  const pct = parkClaimPercent(activePark.park_id);
  const campfireAlerts = unreadCount + pendingFriendCount;
  const initials = (profile?.display_name || "TC")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  // Biome-matched ambient soundscape while Home is active
  useEffect(() => {
    void syncBiomeAmbient(livingBiome, true);
    return () => {
      void syncBiomeAmbient(livingBiome, false);
    };
  }, [livingBiome]);

  // Check for crash-proof mid-hike recovery
  useEffect(() => {
    void getActiveSessionMeta().then((meta) => setInterrupted(meta));
  }, []);

  useEffect(() => {
    Animated.spring(slide, {
      toValue: open ? 0 : 600,
      overshootClamping: true,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [open, slide]);

  function navigate(next: Route) {
    playSfx("tap");
    go(next);
  }

  return (
    <View style={{ flex: 1 }}>
      <Scene
        biome={livingBiome}
        atmosphere={atmosphere}
        daylight={daylight}
        claimPct={pct}
        campfireHot={campfireAlerts > 0}
      />

      <SafeAreaView
        pointerEvents={open ? "none" : "auto"}
        accessibilityElementsHidden={open}
        importantForAccessibility={open ? "no-hide-descendants" : "auto"}
        style={{ flex: 1 }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            paddingTop: 12,
          }}
        >
          {/* Top-left Real % Claimed + Avatar Progress Ring -> Profile */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Profile, ${pct}% claimed`}
            onPress={() => navigate("Profile")}
            style={{
              backgroundColor: "#1a3326e6",
              borderRadius: 16,
              borderWidth: 1,
              borderColor: "#ffffff28",
              padding: 7,
              paddingRight: 13,
              flexDirection: "row",
              alignItems: "center",
              gap: 9,
              boxShadow: "0 4px 14px #0004",
            }}
          >
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                borderWidth: 2,
                borderColor: pct > 0 ? gold : "#90a496",
                backgroundColor: "#264635",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              {profile?.avatar_url ? (
                <Image
                  source={{ uri: profile.avatar_url }}
                  style={{ width: 32, height: 32, borderRadius: 16 }}
                />
              ) : (
                <Text style={{ fontFamily: ui, fontSize: 12, color: cream }}>
                  {initials}
                </Text>
              )}
            </View>
            <View>
              <Text
                style={{
                  fontFamily: mono,
                  fontVariant: ["tabular-nums"],
                  fontSize: 12.5,
                  color: cream,
                }}
              >
                {pct}% CLAIMED
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: ui,
                  fontSize: 10.5,
                  color: "#cfd8cf",
                  maxWidth: 132,
                }}
              >
                {activePark.name.replace(" National Forest", " NF").replace(" & NE Ohio", "")}
              </Text>
            </View>
          </Pressable>

          {/* Top-right Brand + Compact Live Weather Pill */}
          <View style={{ alignItems: "flex-end", gap: 6 }}>
            <Brand small />
            {liveWeather && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 5,
                  backgroundColor: "#1a3326cc",
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: "#ffffff22",
                }}
              >
                {liveWeather.isDay ? (
                  <CloudSun size={12} color={gold} />
                ) : (
                  <Moon size={12} color={gold} />
                )}
                <Text style={{ fontFamily: ui, fontSize: 10.5, color: cream }}>
                  {liveWeather.tempF}°F · {liveWeather.summary}
                </Text>
              </View>
            )}
          </View>
        </View>
      </SafeAreaView>

      {/* Crisp Warm Cream Hotspot Pills Pixel-Locked to the Real Biome Trail Landmarks */}
      {destinations.slice(0, 5).map(({ name, Icon }) => {
        const badgeCount = name === "Campfire" ? campfireAlerts : 0;
        const node = layout.nodes[name as keyof typeof layout.nodes];
        const px = offsetX + (node.x / 100) * frameW;
        const py = offsetY + (node.y / 100) * frameH - 22;
        return (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityLabel={name}
            disabled={open}
            onPress={() => navigate(name)}
            style={({ pressed }) => ({
              position: "absolute",
              left: px,
              top: py,
              transform: [
                { translateX: "-50%" },
                { translateY: "-50%" },
                { scale: pressed ? 0.94 : 1 },
              ],
              backgroundColor: "#f5f0e6f5",
              borderRadius: 24,
              flexDirection: "row",
              alignItems: "center",
              paddingVertical: 7,
              paddingHorizontal: 12,
              gap: 6,
              borderWidth: 1,
              borderColor: "#ffffffaa",
              boxShadow: "0 4px 16px #0005",
            })}
          >
            <Icon size={16} color={sienna} strokeWidth={2.2} />
            <Text
              numberOfLines={1}
              style={{
                fontFamily: ui,
                fontSize: 13.5,
                color: pine,
              }}
            >
              {name}
            </Text>
            {badgeCount > 0 && (
              <View
                style={{
                  backgroundColor: sienna,
                  borderRadius: 9,
                  minWidth: 18,
                  height: 18,
                  paddingHorizontal: 4,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontFamily: mono, fontSize: 10, color: cream }}>
                  {badgeCount > 9 ? "9+" : badgeCount}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}

      {/* Crash-Proof Mid-Hike Recovery Banner */}
      {interrupted && !open && (
        <Pressable
          accessibilityRole="button"
          onPress={() => navigate("Trailhead")}
          style={{
            position: "absolute",
            bottom: 66,
            left: 18,
            right: 18,
            backgroundColor: gold,
            borderRadius: 18,
            paddingVertical: 11,
            paddingHorizontal: 14,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            boxShadow: "0 6px 20px #0005",
          }}
        >
          <Navigation size={17} color={pine} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: ui, fontSize: 13, color: pine }}>
              Resume In-Progress Hike
            </Text>
            <Text style={{ fontFamily: ui, fontSize: 11, color: "#2b4235" }}>
              {interrupted.trailName} · Saved in offline GPS recovery
            </Text>
          </View>
          <ChevronRight size={17} color={pine} />
        </Pressable>
      )}

      {/* Swipe-up Sheet Handle */}
      <SafeAreaView
        edges={["bottom"]}
        style={{ position: "absolute", bottom: 0, width: "100%" }}
      >
        <View
          {...swipe(true, () => {
            playSfx("tap");
            toggle(true);
          })}
          style={{
            ...(Platform.OS === "web" ? { touchAction: "none" } : {}),
            flexShrink: 0,
          }}
        >
          <Pressable
            disabled={open}
            accessibilityRole="button"
            accessibilityLabel="Open destinations"
            onPress={() => {
              playSfx("tap");
              toggle(true);
            }}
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
                  opacity: 0.92,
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
                marginBottom: 14,
              }}
            />
            <Text style={{ color: pine, fontFamily: serif, fontSize: 26 }}>
              {livingBiome.name}
            </Text>
            <Text style={{ color: "#5c685c", fontFamily: ui, fontSize: 12 }}>
              {profile?.auto_weather_biome
                ? "Auto-matching live weather & season"
                : "Pinned home biome"}
            </Text>
            <Pressable
              hitSlop={12}
              accessibilityLabel="Close destinations"
              style={{ position: "absolute", right: 0, top: 28 }}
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
                onPress={() => navigate(name)}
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
                <Icon color={sienna} size={20} />
                <Text
                  style={{ flex: 1, color: pine, fontFamily: ui, fontSize: 16 }}
                >
                  {name}
                </Text>
                {name === "Campfire" && campfireAlerts > 0 && (
                  <View
                    style={{
                      backgroundColor: sienna,
                      borderRadius: 10,
                      paddingHorizontal: 7,
                      paddingVertical: 2,
                    }}
                  >
                    <Text style={{ fontFamily: mono, fontSize: 11, color: cream }}>
                      {campfireAlerts}
                    </Text>
                  </View>
                )}
                <ChevronRight size={18} color={pine} />
              </Pressable>
            ))}
          </ScrollView>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}
