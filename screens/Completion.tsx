import { useRef, useEffect, useState } from "react";
import {
  ScrollView,
  View,
  Text,
  Image,
  Animated,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { cream, pine, gold, serif, mono, ui } from "../theme/tokens";
import { Outing, parkFor, scene, title, elapsed } from "../data/hikes";
import { useTrailclaimStore } from "../data/Journal";
import { s, Rocks, Stats, Button } from "../components/Field";
import { Topo } from "../components/Topo";
import { Brand } from "../components/Brand";
import { AuthSheet } from "../components/AuthSheet";
import { exportCard } from "../components/exportCard";
import { useAuth } from "../services/supabase/AuthContext";

export function Completion({
  entry: e,
  back,
}: {
  entry: Outing;
  back: () => void;
}) {
  const { percent } = useTrailclaimStore();
  const { user, syncNow, syncing } = useAuth();
  const { trail: t } = e;
  const card = useRef<React.ComponentRef<typeof View>>(null);
  const [sharing, share] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [message, set] = useState("");
  const before = percent(t.park_id, 1),
    after = percent(t.park_id);
  const fill = useRef(new Animated.Value(before)).current;
  useEffect(() => {
    Animated.timing(fill, {
      toValue: after,
      duration: 900,
      useNativeDriver: false,
    }).start();
  }, [fill, after]);
  const badge = e.recorded
    ? "RECORDING SAVED"
    : t.is_summit
      ? "SUMMIT CLAIMED"
      : "TRAIL COMPLETE";
  const v = e.verification;
  const tag = e.simulation
    ? "DEMO · NOT VERIFIED"
    : v?.synced && v.gpsVerified
      ? `GPS VERIFIED · ${Math.round(v.routeCoveragePct)}% MATCH`
      : v?.synced
        ? `RECORDED · ${Math.round(v.routeCoveragePct)}% MATCH`
        : "SAVED OFFLINE · PENDING SYNC";
  const items: [string, string][] = [
    ["Distance", e.miles.toFixed(2) + " mi"],
    ["Elevation", "+" + e.gain + " ft"],
    ["Time", elapsed(e.seconds)],
  ];
  const park = parkFor(t).name;
  const deltaPct = Math.max(0, after - before);
  const rockLabel = e.rocks.length === 1 ? "ROCK" : "ROCKS";
  const parkSummary = `${after}% PARK CLAIMED · ${e.rocks.length} ${rockLabel} LOGGED`;
  async function send() {
    if (!card.current) return;
    set("");
    try {
      await exportCard(card.current, {
        image: scene(t).image,
        name: title(t),
        park,
        stats:
          e.miles.toFixed(2) +
          " MI  |  +" +
          e.gain +
          " FT  |  " +
          elapsed(e.seconds),
        badge: badge + " · " + tag,
        parkSummary,
      });
      set(Platform.OS === "web" ? "PNG downloaded." : "Share sheet opened.");
    } catch {
      set("Sharing unavailable. Take a screenshot of your card.");
    }
  }
  if (sharing)
    return (
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 18,
          gap: 16,
          backgroundColor: cream,
        }}
      >
        <View
          ref={card}
          collapsable={false}
          style={{
            aspectRatio: 4 / 5,
            width: "100%",
            backgroundColor: pine,
            padding: 12,
          }}
        >
          <View
            style={{
              flex: 1,
              borderWidth: 1.5,
              borderColor: gold,
              justifyContent: "space-between",
              paddingBottom: 14,
            }}
          >
            <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
              <Text
                style={{
                  fontFamily: ui,
                  color: cream,
                  fontSize: 11,
                  letterSpacing: 1.5,
                }}
              >
                {t.is_summit ? "SUMMIT CLAIM CARD" : "TRAIL CLAIM CARD"}
              </Text>
            </View>
            <View style={{ height: "48%", width: "100%", overflow: "hidden" }}>
              <Image
                source={scene(t).image}
                style={{ width: "100%", height: "100%" }}
              />
              <LinearGradient
                colors={["transparent", "#081c1544"]}
                style={s.photo}
              />
            </View>
            <View style={{ paddingHorizontal: 16, gap: 10 }}>
              <Text
                numberOfLines={2}
                style={{
                  fontFamily: serif,
                  fontSize: 19,
                  lineHeight: 24,
                  color: cream,
                  textAlign: "center",
                }}
              >
                {title(t).toUpperCase()} · +{t.elevation_gain_ft.toLocaleString()} FT
              </Text>
              <View style={{ height: 1, backgroundColor: gold }} />
              <View style={s.between}>
                <View style={{ alignItems: "center", flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: mono,
                      fontVariant: ["tabular-nums"],
                      fontSize: 16,
                      color: cream,
                    }}
                  >
                    {e.miles.toFixed(2)} MI
                  </Text>
                  <Text style={[s.small, { color: "#b6c2b8", fontSize: 9 }]}>
                    DISTANCE
                  </Text>
                </View>
                <View style={{ alignItems: "center", flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: mono,
                      fontVariant: ["tabular-nums"],
                      fontSize: 16,
                      color: cream,
                    }}
                  >
                    +{e.gain} FT
                  </Text>
                  <Text style={[s.small, { color: "#b6c2b8", fontSize: 9 }]}>
                    ELEVATION GAIN
                  </Text>
                </View>
                <View style={{ alignItems: "center", flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: mono,
                      fontVariant: ["tabular-nums"],
                      fontSize: 16,
                      color: cream,
                    }}
                  >
                    {elapsed(e.seconds)}
                  </Text>
                  <Text style={[s.small, { color: "#b6c2b8", fontSize: 9 }]}>
                    TIME
                  </Text>
                </View>
              </View>
              <View style={{ height: 1, backgroundColor: gold }} />
              <Text
                style={{
                  fontFamily: mono,
                  fontSize: 11,
                  color: cream,
                  textAlign: "center",
                }}
              >
                {parkSummary}
              </Text>
            </View>
            <View style={[s.between, { paddingHorizontal: 14 }]}>
              <Text
                style={{
                  fontFamily: mono,
                  fontSize: 10,
                  color: "#b6c2b8",
                }}
              >
                01 / {tag}
              </Text>
              <Brand small />
            </View>
          </View>
        </View>
        <Button
          name={Platform.OS === "web" ? "Download 4:5 PNG" : "Share Claim Card"}
          color={gold}
          on={send}
        />
        {!!message && <Text style={s.small}>{message}</Text>}
        <Button name="Back to results" color={cream} on={() => share(false)} />
      </ScrollView>
    );
  return (
    <ScrollView style={s.body} contentContainerStyle={{ paddingBottom: 16 }}>
      <View style={{ height: 267 }}>
        <Topo
          interactive={false}
          trail={e.recorded && e.gpsTrack?.length ? null : t}
          fraction={e.simulation ? 0 : 1}
          track={e.gpsTrack ?? []}
          native={Boolean(e.gpsTrack?.length)}
        />
        <View style={[s.pill, { margin: 18 }]}>
          <Text style={s.label}>✓ {tag}</Text>
        </View>
      </View>
      <View style={[s.sheet, { marginTop: -22 }]}>
        <Text style={s.kicker}>{badge}</Text>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>{title(t)}</Text>
            <Text style={s.small}>{park}</Text>
          </View>
          <Image
            source={scene(t).image}
            style={{ width: 68, height: 68, borderRadius: 14 }}
          />
        </View>
        {!e.recorded && (
          <View style={{ gap: 8 }}>
            <View style={s.between}>
              <Text style={s.label}>
                {park}: {before}% → {after}%
              </Text>
              <View
                style={[
                  s.pill,
                  { backgroundColor: "#efe7d3", paddingVertical: 4 },
                ]}
              >
                <Text style={[s.small, { color: pine }]}>
                  +{deltaPct}% Territory
                </Text>
              </View>
            </View>
            <View
              style={{
                height: 7,
                borderRadius: 6,
                overflow: "hidden",
                backgroundColor: "#ddd6c5",
              }}
            >
              <Animated.View
                style={{
                  height: 7,
                  width: fill.interpolate({
                    inputRange: [0, 100],
                    outputRange: ["0%", "100%"],
                  }),
                  backgroundColor: gold,
                }}
              />
            </View>
          </View>
        )}
        <Stats items={items} />
        <View style={s.line} />
        <Text style={s.sub}>
          {e.rocks.length
            ? "Added to Your Rock Collection"
            : "Rocks along this trail"}
        </Text>
        <Rocks
          names={e.rocks.length ? e.rocks : t.expected_rocks.slice(0, 3)}
          photos={e.rockPhotos}
        />
        <Text style={s.small}>
          {!e.rocks.length
            ? "No rocks scanned on this hike. Showing field guide samples. "
            : "Kept Forever • Separate from Game Inventory. "}
          {e.simulation
            ? "Demo mode — walk outdoors on your phone to earn GPS Verified."
            : v?.synced && v.gpsVerified
              ? "Verified via PostGIS against real trail geometry."
              : v?.synced
                ? "Synced to cloud — 80% trail match & summit proximity needed for GPS Verified."
                : "Saved to device SQLite — will sync & verify when signed in online."}
        </Text>
        {!e.simulation && !v?.synced && (
          <Button
            name={
              user
                ? syncing
                  ? "Syncing..."
                  : "Sync & Verify Hike"
                : "Sign In to Sync & Verify"
            }
            color={cream}
            style={{ borderWidth: 1, borderColor: "#1a33262e" }}
            disabled={syncing}
            on={() => (user ? void syncNow() : setAuthOpen(true))}
          />
        )}
        <Button
          name="Share Claim Card"
          on={() => share(true)}
          color={gold}
        />
        <Button name="Return to Territory" on={back} />
        <AuthSheet visible={authOpen} close={() => setAuthOpen(false)} />
      </View>
    </ScrollView>
  );
}
