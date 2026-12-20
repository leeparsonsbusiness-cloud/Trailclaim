import "./services/gps/backgroundTracker";
import { AuthProvider } from "./services/supabase/AuthContext";
import { FieldJournal } from "./data/Journal";
import { useState, useEffect } from "react";
import {
  View,
  Text,
  ImageBackground,
  BackHandler,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFonts } from "expo-font";
import { biomes, Biome } from "./data/biomes";
import { pine, cream } from "./theme/tokens";
import { OnboardingScreen } from "./screens/OnboardingScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { Route, destinations } from "./screens/Destinations";
const key = "trailclaim:preferences";
export default function App() {
  const [fonts, error] = useFonts({
    Fraunces: require("@expo-google-fonts/fraunces/500Medium/Fraunces_500Medium.ttf"),
    Jakarta: require("@expo-google-fonts/plus-jakarta-sans/600SemiBold/PlusJakartaSans_600SemiBold.ttf"),
  });
  const [prefs, save] = useState<{ biome?: Biome; since: number }>();
  const [warning, warn] = useState(false);
  const [previewId, preview] = useState<string>();
  const [route, set] = useState<Route>("Home");
  const [open, toggle] = useState(false);
  const { width, height } = useWindowDimensions();
  const desktop = !!prefs && width >= 600 && height >= 540;
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((value) => {
        const p = JSON.parse(value ?? "null");
        save({
          biome: biomes.find((b) => b.id === p?.id),
          since: Number.isFinite(p?.since) ? p.since : 0,
        });
      })
      .catch(() => {
        warn(true);
        save({ since: 0 });
      });
  }, []);
  function go(next: Route) {
    toggle(false);
    preview(undefined);
    set(next);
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
  function choose(biome: Biome) {
    const since = prefs?.since || Date.now();
    save({ biome, since });
    back();
    AsyncStorage.setItem(key, JSON.stringify({ id: biome.id, since }))
      .then(() => warn(false))
      .catch(() => warn(true));
  }
  const Screen = destinations.find((d) => d.name === route)?.Screen;
  const home = !!prefs?.biome && route === "Home";
  return (
    <SafeAreaProvider>
      <AuthProvider>
      <StatusBar style={home ? "light" : "dark"} />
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
            {warning && (
              <Text style={{ color: pine, textAlign: "center" }}>
                Storage unavailable. Changes apply to this session.
              </Text>
            )}
            {prefs && (
              <FieldJournal
                parkId={
                  !prefs.biome
                    ? ""
                    : prefs.biome.id === "appalachian_autumn"
                      ? "cuyahoga"
                      : "angeles"
                }
              >
                {prefs &&
                  (fonts || error) &&
                  (!prefs.biome || route === "Biome Switcher" ? (
                    <SafeAreaView style={{ flex: 1 }}>
                      <OnboardingScreen
                        current={prefs.biome}
                        close={back}
                        choose={choose}
                      />
                    </SafeAreaView>
                  ) : Screen ? (
                    <SafeAreaView style={{ flex: 1 }}>
                      <Screen
                        biome={prefs.biome}
                        back={back}
                        previewId={previewId}
                        openTrail={(id: string) => {
                          preview(id);
                          set("Trailhead");
                        }}
                      />
                    </SafeAreaView>
                  ) : (
                    <HomeScreen
                      {...{ open, toggle, go }}
                      biome={prefs.biome}
                      since={prefs.since}
                    />
                  ))}
              </FieldJournal>
            )}
          </View>
        </View>
      </ImageBackground>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
