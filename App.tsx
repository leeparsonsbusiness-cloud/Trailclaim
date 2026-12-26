import "./services/gps/backgroundTracker";
import { useState, useEffect } from "react";
import {
  View,
  Text,
  ImageBackground,
  BackHandler,
  ActivityIndicator,
  Linking,
  Platform,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFonts } from "expo-font";

import { AuthProvider, useAuth } from "./services/supabase/AuthContext";
import { FieldJournal, useTrailclaimStore } from "./data/Journal";
import { subscribeNotificationTap } from "./services/notifications/push";
import { pine, cream, gold } from "./theme/tokens";
import { findBiome, type Biome } from "./data/biomes";
import { AuthOnboardingGate, OnboardingScreen } from "./screens/OnboardingScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { Route, destinations } from "./screens/Destinations";
import {
  PublicShareScreen,
  parsePublicUrl,
  type PublicShareTarget,
} from "./screens/PublicShare";

const ONBOARDED_KEY = "trailclaim:biome_onboarded:v1";

function initialWebPublicTarget(): PublicShareTarget | null {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return parsePublicUrl(window.location.search);
  }
  return null;
}

function clearWebQueryString() {
  if (
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    window.location?.search
  ) {
    try {
      window.history.replaceState({}, "", window.location.pathname || "/");
    } catch {
      // Ignore in restricted iframe contexts
    }
  }
}

function TrailclaimShell() {
  const { user, profile, loading, updateProfile } = useAuth();
  const { livingBiome, parks, activePark, chooseActivePark } =
    useTrailclaimStore();
  const [biomeDone, setBiomeDone] = useState<boolean | null>(null);
  const [publicTarget, setPublicTarget] = useState<PublicShareTarget | null>(
    null,
  );
  const [previewId, setPreviewId] = useState<string>();
  const [notifFriendId, setNotifFriendId] = useState<string>();
  const [notifTab, setNotifTab] = useState<number>();
  const [route, setRoute] = useState<Route>("Home");
  const [open, setOpen] = useState(false);

  // Read URL query params after hydration (prevents Expo Web static SSR mismatch #418)
  useEffect(() => {
    if (Platform.OS === "web") {
      const parsed = initialWebPublicTarget();
      if (parsed) setPublicTarget(parsed);
      return;
    }
    void Linking.getInitialURL().then((url) => {
      const parsed = parsePublicUrl(url);
      if (parsed) setPublicTarget(parsed);
    });
    const sub = Linking.addEventListener("url", (event) => {
      const parsed = parsePublicUrl(event.url);
      if (parsed) setPublicTarget(parsed);
    });
    return () => sub.remove();
  }, []);

  // Always reset navigation cleanly to Home on sign-in or sign-out
  useEffect(() => {
    setRoute("Home");
    setOpen(false);
    setPreviewId(undefined);
  }, [user?.id]);

  useEffect(() => {
    void AsyncStorage.getItem(ONBOARDED_KEY)
      .then((val) => setBiomeDone(val === "1"))
      .catch(() => setBiomeDone(false));
  }, []);

  // Deep-link push notification tap straight into Campfire Chat / Events!
  useEffect(() => {
    return subscribeNotificationTap((data) => {
      if (data.route === "Campfire") {
        setNotifTab(typeof data.tab === "number" ? data.tab : 0);
        setNotifFriendId(
          typeof data.friendId === "string" ? data.friendId : undefined,
        );
        setRoute("Campfire");
      }
    });
  }, []);

  function go(next: Route) {
    setOpen(false);
    setPreviewId(undefined);
    if (next !== "Campfire") {
      setNotifFriendId(undefined);
      setNotifTab(undefined);
    }
    setRoute(next);
  }

  const back = () => go("Home");

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (route === "Trailhead") return false;
      if (!open && route === "Home") return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [route, open]);

  async function chooseBiome(
    biome: Biome,
    autoWeather: boolean,
    parkId?: string,
  ) {
    setBiomeDone(true);
    void AsyncStorage.setItem(ONBOARDED_KEY, "1");
    if (parkId) {
      chooseActivePark(parkId);
    }
    if (user) {
      await updateProfile({
        home_biome: biome.id,
        auto_weather_biome: autoWeather,
        ...(parkId ? { active_park_id: parkId } : {}),
      });
    }
    back();
  }

  // Public Share Cards & Browse Peek Mode BEFORE auth gate (zero login wall!)
  if (publicTarget) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: cream }}>
        <PublicShareScreen
          target={publicTarget}
          isSignedIn={Boolean(user)}
          onSelectTarget={(next) => setPublicTarget(next)}
          onOpenApp={() => {
            const targetTrailId =
              publicTarget.kind === "trail" ? publicTarget.trailId : undefined;
            setPublicTarget(null);
            clearWebQueryString();
            if (user && targetTrailId) {
              setPreviewId(targetTrailId);
              setRoute("Trailhead");
            }
          }}
        />
      </SafeAreaView>
    );
  }

  if (loading || biomeDone === null) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: pine,
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
        }}
      >
        <ActivityIndicator color={gold} size="large" />
        <Text style={{ color: cream }}>Loading Trailclaim...</Text>
      </View>
    );
  }

  // Step 1: Real Account Sign-In / Sign-Up Gate
  if (!user) {
    return <AuthOnboardingGate />;
  }

  // Step 2: Living Territory Biome + Home Park Picker on first login (or Biome Switcher)
  if (!biomeDone || route === "Biome Switcher") {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: cream }}>
        <OnboardingScreen
          current={biomeDone ? findBiome(profile?.home_biome) : undefined}
          autoWeather={profile?.auto_weather_biome ?? true}
          parks={parks}
          activeParkId={profile?.active_park_id ?? activePark.park_id}
          close={back}
          choose={(b, auto, parkId) => void chooseBiome(b, auto, parkId)}
        />
      </SafeAreaView>
    );
  }

  const Screen = destinations.find((d) => d.name === route)?.Screen;
  if (Screen) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: cream }}>
        <Screen
          biome={livingBiome}
          back={back}
          navigate={(next) => go(next as Route)}
          previewId={previewId}
          initialFriendId={notifFriendId}
          initialTab={notifTab}
          openTrail={(id: string) => {
            setPreviewId(id);
            setRoute("Trailhead");
          }}
        />
      </SafeAreaView>
    );
  }

  return <HomeScreen open={open} toggle={setOpen} go={go} />;
}

export default function App() {
  const [fonts, error] = useFonts({
    Fraunces: require("@expo-google-fonts/fraunces/500Medium/Fraunces_500Medium.ttf"),
    Jakarta: require("@expo-google-fonts/plus-jakarta-sans/600SemiBold/PlusJakartaSans_600SemiBold.ttf"),
  });
  const { width, height } = useWindowDimensions();
  const desktop = width >= 600 && height >= 540;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <FieldJournal>
          <StatusBar style="light" />
          <ImageBackground
            source={desktop ? require("./assets/backdrop.jpg") : undefined}
            imageStyle={{ width: "100%", height: "100%" }}
            style={{ flex: 1, backgroundColor: cream }}
          >
            <View
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: desktop ? "#F5F0E6BB" : cream,
                paddingVertical: desktop ? 18 : 0,
              }}
            >
              <View
                style={{
                  flex: 1,
                  width: "100%",
                  maxWidth: desktop ? 460 : undefined,
                  maxHeight: desktop ? 920 : undefined,
                  backgroundColor: cream,
                  overflow: "hidden",
                  borderRadius: desktop ? 32 : 0,
                  boxShadow: desktop ? "0 16px 70px #182c2238" : undefined,
                }}
              >
                {(fonts || error) && <TrailclaimShell />}
              </View>
            </View>
          </ImageBackground>
        </FieldJournal>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
