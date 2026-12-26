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
import ArrowRight from "lucide-react-native/icons/arrow-right";
import Check from "lucide-react-native/icons/check";
import CloudSun from "lucide-react-native/icons/cloud-sun";
import X from "lucide-react-native/icons/x";
import { LinearGradient } from "expo-linear-gradient";
import { Brand } from "../components/Brand";
import { s, Button } from "../components/Field";
import { pine, gold, cream, sienna, serif, ui } from "../theme/tokens";
import { biomes, findBiome, type Biome } from "../data/biomes";
import { useAuth } from "../services/supabase/AuthContext";
import { playSfx } from "../services/audio/soundscape";

export function AuthOnboardingGate() {
  const { signIn, signUp, signInWithApple, resetPassword } = useAuth();
  const [mode, setMode] = useState<"signup" | "signin" | "reset">("signup");
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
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
        const res = await signUp(email, password, name, handle);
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

  return (
    <View style={{ flex: 1, backgroundColor: pine }}>
      <Image
        source={require("../assets/home-sierra.jpg")}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={["#091d1466", "#0d261c99", "#132a1fe8"]}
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
            paddingHorizontal: 22,
            paddingTop: 34,
            paddingBottom: 28,
            gap: 20,
          }}
        >
          <View style={{ alignItems: "center", gap: 10 }}>
            <Brand small />
            <Text
              style={{
                fontFamily: serif,
                fontSize: 30,
                color: cream,
                textAlign: "center",
                letterSpacing: -0.9,
                marginTop: 8,
              }}
            >
              Claim real trails.
            </Text>
            <Text
              style={{
                fontFamily: ui,
                fontSize: 14,
                color: "#d4ddd4",
                textAlign: "center",
                lineHeight: 20,
              }}
            >
              GPS-verified mountain hikes, real local rock hunts, and friends
              across every park. Free forever during launch.
            </Text>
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
                  onPress={() => {
                    setError("");
                    setNotice("");
                    setMode(mode === "signup" ? "signin" : "signup");
                  }}
                >
                  <Text style={[s.small, { color: sienna }]}>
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
              <>
                <TextInput
                  accessibilityLabel="Display name"
                  value={name}
                  onChangeText={setName}
                  placeholder="Your name (e.g. Lee Parsons)"
                  placeholderTextColor="#616d64"
                  autoCapitalize="words"
                  style={[s.box, s.label, { padding: 13 }]}
                />
                <TextInput
                  accessibilityLabel="Handle"
                  value={handle}
                  onChangeText={setHandle}
                  placeholder="@handle (optional, e.g. lee)"
                  placeholderTextColor="#616d64"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[s.box, s.label, { padding: 13 }]}
                />
              </>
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
              style={[s.box, s.label, { padding: 13 }]}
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
                style={[s.box, s.label, { padding: 13 }]}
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
                    ? "Create Account"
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
                <Pressable onPress={() => setMode("reset")}>
                  <Text style={[s.small, { color: pine }]}>Forgot password?</Text>
                </Pressable>
              ) : mode === "reset" ? (
                <Pressable onPress={() => setMode("signin")}>
                  <Text style={[s.small, { color: pine }]}>Back to sign in</Text>
                </Pressable>
              ) : (
                <Text style={s.small}>Starts honestly at 0% Claimed.</Text>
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
  choose,
  close,
}: {
  current?: Biome;
  autoWeather?: boolean;
  choose: (b: Biome, autoWeather: boolean) => void;
  close: () => void;
}) {
  const [selected, set] = useState<Biome>(current ?? findBiome("high_sierra"));
  const [autoWeather, setAutoWeather] = useState(initialAuto);
  const { width, height } = useWindowDimensions();
  const compact = height < 750;

  return (
    <ScrollView
      contentContainerStyle={{
        flexGrow: 1,
        paddingHorizontal: width < 380 ? 16 : 22,
        paddingVertical: compact ? 14 : 24,
        alignItems: "center",
        gap: 14,
      }}
      showsVerticalScrollIndicator={false}
    >
      <Brand />
      {current && (
        <Pressable
          accessibilityLabel="Close"
          hitSlop={12}
          onPress={close}
          style={{ position: "absolute", right: 22, top: 22 }}
        >
          <X color={pine} />
        </Pressable>
      )}
      <View style={{ alignItems: "center", gap: 4 }}>
        <Text
          style={{
            fontFamily: serif,
            fontSize: width < 380 ? 27 : 31,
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
          Matches live mountain weather automatically, or pin your favorite biome.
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
          padding: 14,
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

      <Text style={[s.kicker, { alignSelf: "flex-start" }]}>
        {autoWeather ? "FALLBACK / CLEAR-DAY BIOME" : "PINNED HOME BIOME"}
      </Text>

      <View
        style={{
          width: "100%",
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 11,
        }}
      >
        {biomes.map((b) => {
          const active = b.id === selected.id;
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
                flexBasis: "47%",
                flexGrow: 1,
                minHeight: 116,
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
                  padding: 12,
                }}
              >
                <View style={s.between}>
                  <b.Icon color="white" size={21} strokeWidth={1.7} />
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
                      fontSize: 18,
                      letterSpacing: -0.5,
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
          choose(selected, autoWeather);
        }}
        style={({ pressed }) => ({
          marginTop: 6,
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
