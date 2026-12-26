import { useState } from "react";
import {
  View,
  Image,
  Pressable,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  useWindowDimensions,
} from "react-native";
import ArrowLeft from "lucide-react-native/icons/arrow-left";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import Check from "lucide-react-native/icons/check";
import CloudSun from "lucide-react-native/icons/cloud-sun";
import Compass from "lucide-react-native/icons/compass";
import Gem from "lucide-react-native/icons/gem";
import MapPin from "lucide-react-native/icons/map-pin";
import Users from "lucide-react-native/icons/users";
import X from "lucide-react-native/icons/x";
import { LinearGradient } from "expo-linear-gradient";
import { Brand } from "../components/Brand";
import { Scene } from "../components/Scene";
import { s, Button, shortParkName } from "../components/Field";
import { pine, gold, cream, sienna, serif, ui } from "../theme/tokens";
import { biomes, findBiome, type Biome } from "../data/biomes";
import type { ParkCluster } from "../types/schema";
import { useAuth } from "../services/supabase/AuthContext";
import { playSfx } from "../services/audio/soundscape";

const webNoOutline =
  Platform.OS === "web" ? ({ outlineStyle: "none" } as Record<string, string>) : {};

export function AuthOnboardingGate() {
  const { signIn, signUp, signInWithApple, resetPassword } = useAuth();
  const [step, setStep] = useState<"welcome" | "auth">("welcome");
  const [mode, setMode] = useState<"signup" | "signin" | "reset">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit() {
    setError("");
    setNotice("");
    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (mode === "reset") {
      setBusy(true);
      const res = await resetPassword(email);
      setBusy(false);
      if (res.error) setError(res.error);
      else setNotice("Password reset email sent. Check your inbox.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        const res = await signIn(email, password);
        if (res.error) setError(res.error);
        else playSfx("claim");
      } else {
        if (!name.trim()) {
          setError("Enter your name so friends can find you.");
          return;
        }
        const res = await signUp(email, password, name);
        if (res.error) setError(res.error);
        else if (res.needsConfirmation) {
          setNotice("Account created! Check your email to confirm, then sign in.");
          setMode("signin");
        } else {
          playSfx("claim");
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleApple() {
    setError("");
    setBusy(true);
    try {
      const res = await signInWithApple();
      if (res.error) setError(res.error);
      else playSfx("claim");
    } finally {
      setBusy(false);
    }
  }

  // === CINEMATIC STEP 1 WELCOME — FULL-BLEED LIVING MOUNTAIN WORLD ===
  if (step === "welcome") {
    return (
      <View style={{ flex: 1, backgroundColor: pine }}>
        <Scene
          biome={biomes[0]}
          atmosphere="clear"
          daylight="day"
          claimPct={28}
        />
        <LinearGradient
          colors={["#091b148c", "#0a1c1500", "#081710d9", "#081710f5"]}
          locations={[0, 0.36, 0.72, 1]}
          style={StyleSheet.absoluteFill}
        />

        <View
          style={{
            flex: 1,
            justifyContent: "space-between",
            paddingHorizontal: 22,
            paddingTop: 42,
            paddingBottom: 30,
          }}
        >
          <View style={{ alignItems: "center", gap: 10 }}>
            <Brand small />
            <Text
              style={{
                fontFamily: serif,
                fontSize: 34,
                color: cream,
                textAlign: "center",
                letterSpacing: -1,
                marginTop: 6,
                textShadowColor: "#00000055",
                textShadowRadius: 12,
              }}
            >
              Claim real trails.
            </Text>
          </View>

          <View style={{ gap: 16 }}>
            <View
              style={{
                backgroundColor: "#142a1fd4",
                borderRadius: 20,
                padding: 15,
                gap: 9,
                borderWidth: 1,
                borderColor: "#ffffff24",
              }}
            >
              {[
                {
                  Icon: Compass,
                  text: "1,100+ surveyed CA & Ohio trails with offline topo maps",
                },
                {
                  Icon: Gem,
                  text: "Real local bedrock rock hunts & AI rock scanner",
                },
                {
                  Icon: Users,
                  text: "Share trails, live messages & meetups with friends",
                },
              ].map(({ Icon, text }) => (
                <View key={text} style={[s.row, { gap: 10 }]}>
                  <Icon size={16} color={gold} />
                  <Text
                    style={{
                      fontFamily: ui,
                      fontSize: 13,
                      color: cream,
                      flex: 1,
                    }}
                  >
                    {text}
                  </Text>
                </View>
              ))}
            </View>

            <View style={{ gap: 10 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Get Started"
                onPress={() => {
                  playSfx("tap");
                  setMode("signup");
                  setError("");
                  setNotice("");
                  setStep("auth");
                }}
                style={({ pressed }) => ({
                  backgroundColor: gold,
                  minHeight: 54,
                  borderRadius: 28,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  opacity: pressed ? 0.85 : 1,
                  boxShadow: "0 8px 24px #0006",
                })}
              >
                <Text style={{ fontFamily: ui, fontSize: 16, color: pine }}>
                  Get Started
                </Text>
                <ArrowRight size={19} color={pine} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Sign in instead"
                onPress={() => {
                  playSfx("tap");
                  setMode("signin");
                  setError("");
                  setNotice("");
                  setStep("auth");
                }}
                style={({ pressed }) => ({
                  backgroundColor: "#1a3326d9",
                  minHeight: 48,
                  borderRadius: 26,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: "#ffffff33",
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Text style={{ fontFamily: ui, fontSize: 14.5, color: cream }}>
                  Sign in instead
                </Text>
              </Pressable>
            </View>

            <Text
              style={{
                fontFamily: ui,
                fontSize: 11.5,
                color: "#cfd8cf",
                textAlign: "center",
              }}
            >
              100% Free · Honest 0% start · Real GPS only
            </Text>
          </View>
        </View>
      </View>
    );
  }

  // === FOCUSED 3-FIELD AUTH SHEET ===
  return (
    <View style={{ flex: 1, backgroundColor: pine }}>
      <Image
        source={require("../assets/home-sierra.jpg")}
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={["#091d1499", "#0d261cb8", "#0c2017f2"]}
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "space-between",
            paddingHorizontal: 20,
            paddingTop: 22,
            paddingBottom: 28,
            gap: 18,
          }}
        >
          <View style={s.between}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to welcome"
              onPress={() => {
                playSfx("tap");
                setStep("welcome");
              }}
              style={{
                backgroundColor: "#1a3326e0",
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: "#ffffff28",
              }}
            >
              <ArrowLeft size={20} color={cream} />
            </Pressable>
            <Brand small />
            <View style={{ width: 44 }} />
          </View>

          <View
            style={{
              backgroundColor: cream,
              borderRadius: 26,
              padding: 20,
              gap: 12,
              boxShadow: "0 16px 40px #0006",
            }}
          >
            {mode === "signup" && (
              <Text style={s.kicker}>STEP 1 OF 2 · YOUR ACCOUNT</Text>
            )}
            <View style={s.between}>
              <Text style={s.sub}>
                {mode === "signup"
                  ? "Create your account"
                  : mode === "signin"
                    ? "Welcome back"
                    : "Reset password"}
              </Text>
              {mode !== "reset" && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    playSfx("tap");
                    setError("");
                    setNotice("");
                    setMode(mode === "signup" ? "signin" : "signup");
                  }}
                  style={{
                    minHeight: 40,
                    justifyContent: "center",
                    paddingHorizontal: 6,
                  }}
                >
                  <Text style={[s.small, { color: sienna, fontSize: 13 }]}>
                    {mode === "signup" ? "Sign in instead" : "Create account"}
                  </Text>
                </Pressable>
              )}
            </View>

            {Platform.OS === "ios" && mode !== "reset" && (
              <>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => void handleApple()}
                  style={({ pressed }) => ({
                    backgroundColor: "#0e1411",
                    minHeight: 48,
                    borderRadius: 24,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: pressed || busy ? 0.72 : 1,
                  })}
                >
                  <Text style={[s.label, { color: "#ffffff", fontSize: 15 }]}>
                     Continue with Apple
                  </Text>
                </Pressable>
                <View style={[s.row, { justifyContent: "center" }]}>
                  <View style={[s.line, { flex: 1 }]} />
                  <Text style={s.small}>or with email</Text>
                  <View style={[s.line, { flex: 1 }]} />
                </View>
              </>
            )}

            {mode === "signup" && (
              <TextInput
                accessibilityLabel="Display name"
                value={name}
                onChangeText={setName}
                placeholder="Your name (e.g. Lee Parsons)"
                placeholderTextColor="#616d64"
                autoCapitalize="words"
                style={[s.box, s.label, { padding: 14 }, webNoOutline]}
              />
            )}

            <TextInput
              accessibilityLabel="Email address"
              value={email}
              onChangeText={setEmail}
              placeholder="Email address"
              placeholderTextColor="#616d64"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              style={[s.box, s.label, { padding: 14 }, webNoOutline]}
            />

            {mode !== "reset" && (
              <TextInput
                accessibilityLabel="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="Password (6+ characters)"
                placeholderTextColor="#616d64"
                secureTextEntry
                autoCapitalize="none"
                style={[s.box, s.label, { padding: 14 }, webNoOutline]}
              />
            )}

            {!!error && (
              <Text style={[s.small, { color: sienna }]}>{error}</Text>
            )}
            {!!notice && (
              <Text style={[s.small, { color: pine }]}>{notice}</Text>
            )}

            <Button
              name={
                busy
                  ? "Working..."
                  : mode === "signup"
                    ? "Continue to Territory"
                    : mode === "signin"
                      ? "Sign In"
                      : "Send Reset Link"
              }
              color={gold}
              disabled={busy}
              on={() => void submit()}
            />

            <View style={[s.between, { paddingTop: 2 }]}>
              {mode === "signin" ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setMode("reset")}
                  style={{ minHeight: 38, justifyContent: "center" }}
                >
                  <Text style={[s.small, { color: pine }]}>Forgot password?</Text>
                </Pressable>
              ) : mode === "reset" ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setMode("signin")}
                  style={{ minHeight: 38, justifyContent: "center" }}
                >
                  <Text style={[s.small, { color: pine }]}>Back to sign in</Text>
                </Pressable>
              ) : (
                <Text style={s.small}>Handle created automatically.</Text>
              )}
              <Text style={s.small}>100% Free</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

export function OnboardingScreen({
  current,
  autoWeather: initialAuto = true,
  parks = [],
  activeParkId,
  choose,
  close,
}: {
  current?: Biome;
  autoWeather?: boolean;
  parks?: ParkCluster[];
  activeParkId?: string;
  choose: (b: Biome, autoWeather: boolean, parkId?: string) => void;
  close: () => void;
}) {
  const [selected, set] = useState<Biome>(current ?? findBiome("high_sierra"));
  const [autoWeather, setAutoWeather] = useState(initialAuto);
  const [selectedPark, setSelectedPark] = useState<string>(
    activeParkId ?? parks[0]?.park_id ?? "angeles",
  );
  const { width, height } = useWindowDimensions();
  const compact = height < 750;

  return (
    <ScrollView
      contentContainerStyle={{
        flexGrow: 1,
        paddingHorizontal: width < 380 ? 16 : 20,
        paddingVertical: compact ? 14 : 20,
        alignItems: "center",
        gap: 13,
      }}
      showsVerticalScrollIndicator={false}
    >
      <View style={[s.between, { width: "100%" }]}>
        <View style={{ width: 40 }} />
        <Brand />
        {current ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={close}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <X color={pine} />
          </Pressable>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      <View style={{ alignItems: "center", gap: 4 }}>
        {!current && (
          <Text style={s.kicker}>STEP 2 OF 2 · YOUR TERRITORY</Text>
        )}
        <Text
          style={{
            fontFamily: serif,
            fontSize: width < 380 ? 26 : 30,
            color: pine,
            letterSpacing: -1,
            textAlign: "center",
          }}
        >
          Living Territory
        </Text>
        <Text
          style={{
            fontFamily: ui,
            fontSize: 13,
            color: "#626C60",
            textAlign: "center",
          }}
        >
          Syncs with live mountain weather or pins your favorite biome.
        </Text>
      </View>

      {/* Auto Live Weather & Season Toggle */}
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: autoWeather }}
        onPress={() => {
          playSfx("tap");
          setAutoWeather((v) => !v);
        }}
        style={{
          width: "100%",
          backgroundColor: autoWeather ? pine : "#fffcf5",
          borderRadius: 18,
          padding: 13,
          borderWidth: 1.5,
          borderColor: autoWeather ? gold : "#1a332624",
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        }}
      >
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: autoWeather ? "#284c3a" : "#efe8d9",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <CloudSun size={20} color={autoWeather ? gold : pine} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[s.label, { color: autoWeather ? cream : pine }]}>
            Live Weather & Season (Auto)
          </Text>
          <Text
            style={[
              s.small,
              { color: autoWeather ? "#cfd9cf" : "#5e6a5e", fontSize: 11.5 },
            ]}
          >
            Snows when it snows, shifts into sunset & twilight automatically.
          </Text>
        </View>
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: autoWeather ? gold : "#ddd6c5",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {autoWeather && <Check size={15} color={pine} strokeWidth={3} />}
        </View>
      </Pressable>

      {/* 1-Tap Home Park Picker */}
      {parks.length > 0 && (
        <View style={{ width: "100%", gap: 7 }}>
          <View style={s.row}>
            <MapPin size={13} color={sienna} />
            <Text style={s.kicker}>HOME REGION (START HERE ON THE MAP)</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
          >
            {parks.map((p) => {
              const active = selectedPark === p.park_id;
              return (
                <Pressable
                  key={p.park_id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  onPress={() => {
                    playSfx("tap");
                    setSelectedPark(p.park_id);
                  }}
                  style={{
                    backgroundColor: active ? pine : "#efeae0",
                    borderRadius: 20,
                    paddingHorizontal: 13,
                    paddingVertical: 9,
                    minHeight: 38,
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: active ? gold : "#1a33261a",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: ui,
                      fontSize: 12,
                      color: active ? cream : pine,
                    }}
                  >
                    {shortParkName(p.name)} · {p.trail_count}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      <Text style={[s.kicker, { alignSelf: "flex-start" }]}>
        {autoWeather ? "FALLBACK / CLEAR-DAY BIOME" : "PINNED HOME BIOME"}
      </Text>

      <View
        style={{
          width: "100%",
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        {biomes.map((b, idx) => {
          const active = b.id === selected.id;
          const isFeaturedFull = idx === biomes.length - 1;
          return (
            <Pressable
              key={b.id}
              accessibilityRole="radio"
              accessibilityLabel={b.name}
              accessibilityState={{ checked: active }}
              onPress={() => {
                playSfx("tap");
                set(b);
              }}
              style={({ pressed }) => ({
                flexBasis: isFeaturedFull ? "100%" : "47%",
                flexGrow: 1,
                minHeight: isFeaturedFull ? 98 : 108,
                borderRadius: 18,
                overflow: "hidden",
                opacity: pressed ? 0.85 : 1,
                backgroundColor: pine,
              })}
            >
              <Image
                source={b.image}
                style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
              />
              <LinearGradient
                colors={["#00100955", "transparent", "#05140cd4"]}
                locations={[0, 0.35, 1]}
                style={StyleSheet.absoluteFill}
              />
              <View
                style={{
                  flex: 1,
                  justifyContent: "space-between",
                  padding: 11,
                }}
              >
                <View style={s.between}>
                  <View style={[s.row, { gap: 6 }]}>
                    <b.Icon color="white" size={19} strokeWidth={1.7} />
                    {isFeaturedFull && (
                      <View
                        style={{
                          backgroundColor: "#1a3326cc",
                          paddingHorizontal: 8,
                          paddingVertical: 2,
                          borderRadius: 10,
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: ui,
                            fontSize: 9.5,
                            color: cream,
                            letterSpacing: 0.6,
                          }}
                        >
                          PACIFIC NW
                        </Text>
                      </View>
                    )}
                  </View>
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 12,
                      borderWidth: active ? 0 : 1.5,
                      borderColor: "#ffffffd9",
                      backgroundColor: active ? gold : "#0002",
                    }}
                  >
                    {active && <Check color={pine} size={14} strokeWidth={3} />}
                  </View>
                </View>
                <View>
                  <Text
                    style={{
                      fontFamily: serif,
                      color: "white",
                      fontSize: 17.5,
                      letterSpacing: -0.4,
                    }}
                  >
                    {b.name}
                  </Text>
                  <Text style={{ fontFamily: ui, color: "#dce4dc", fontSize: 10.5 }}>
                    {b.tagline}
                  </Text>
                </View>
              </View>
              {active && (
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    { borderWidth: 3, borderColor: gold, borderRadius: 18 },
                  ]}
                />
              )}
            </Pressable>
          );
        })}
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          playSfx("claim");
          choose(selected, autoWeather, selectedPark);
        }}
        style={({ pressed }) => ({
          marginTop: 4,
          width: "100%",
          backgroundColor: pine,
          borderRadius: 28,
          alignItems: "center",
          justifyContent: "center",
          height: 54,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Text style={{ color: cream, fontFamily: ui, fontSize: 16 }}>
          {current ? "Save Territory" : "Enter Trailclaim"}
        </Text>
        <ArrowRight
          size={21}
          color={cream}
          style={{ position: "absolute", right: 22 }}
        />
      </Pressable>
    </ScrollView>
  );
}
