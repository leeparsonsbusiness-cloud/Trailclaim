import { View, Text, Image } from "react-native";
import Signpost from "lucide-react-native/icons/signpost";
import Flame from "lucide-react-native/icons/flame";
import Gem from "lucide-react-native/icons/gem";
import Flag from "lucide-react-native/icons/flag";
import Castle from "lucide-react-native/icons/castle";
import UserRound from "lucide-react-native/icons/user-round";
import { Pressable, ScrollView } from "react-native";
import { useState } from "react";
import Settings from "lucide-react-native/icons/settings";
import Crown from "lucide-react-native/icons/crown";
import Svg, { Polyline } from "react-native-svg";
import { RocksScreen, Sample, lock } from "./Rocks";
import { CampfireHubScreen } from "./Campfire";
import { Hub, Meter, Props, Seal, HeaderImage } from "../components/Hub";
import { s, Stats, Back, Button } from "../components/Field";
import { Topo } from "../components/Topo";
import { TrailheadKioskScreen } from "./Trailhead";
import { useCatalog, useTrailclaimStore } from "../data/Journal";
import { title, scene, route } from "../data/hikes";
import { mineral, rarities } from "../data/minerals";
import { pine, gold, cream } from "../theme/tokens";
import { useAuth } from "../services/supabase/AuthContext";
import { AuthSheet } from "../components/AuthSheet";
function Territory() {
  const { percent, done, park, choosePark, history } = useTrailclaimStore();
  const { parks, trails } = useCatalog();
  const customTracks = history.filter((h) => h.recorded && h.track.length > 1);
  return (
    <>
      <Text style={s.sub}>Claimed Territory</Text>
      <View style={{ height: 168, borderRadius: 18, overflow: "hidden" }}>
        <Image source={require("../assets/terrain.jpg")} style={s.photo} />
        <Svg
          width="100%"
          height="100%"
          style={{ position: "absolute", top: 0, left: 0 }}
          viewBox="0 0 300 140"
          preserveAspectRatio="none"
        >
          {trails
            .filter((t) => t.park_id === park.id)
            .map((t, i) => {
              const points = route(t)
                .map(([x, y]) => [x + i * 90 + 10, y * 1.4].join(","))
                .join(" ");
              return (
                <Polyline
                  key={t.id}
                  points={points}
                  stroke={done(t.id) ? gold : pine}
                  fill="none"
                  strokeWidth={done(t.id) ? 4 : 1.6}
                  strokeDasharray={done(t.id) ? undefined : "4 4"}
                />
              );
            })}
          {customTracks.map((h, i) => {
            const points = h.track
              .map(([x, y]) => [x * 2.2 + 40 + ((i * 25) % 60), y * 1.1 + 14].join(","))
              .join(" ");
            return (
              <Polyline
                key={`custom-${h.date}`}
                points={points}
                stroke={gold}
                fill="none"
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}
        </Svg>
        <Text
          style={[
            s.small,
            {
              position: "absolute",
              bottom: 7,
              right: 8,
              backgroundColor: cream,
              padding: 4,
            },
          ]}
        >
          {park.name}
          {customTracks.length
            ? ` · +${customTracks.length} Personal Gold`
            : " · Territory"}
        </Text>
      </View>
      {parks.map((a) => (
        <Pressable
          key={a.id}
          accessibilityRole="button"
          onPress={() => choosePark(a.id)}
          style={{ gap: 7, paddingVertical: 5 }}
        >
          <View style={s.between}>
            <Text style={[s.label, { flex: 1 }]}>
              {a.id === park.id ? "● " : ""}
              {a.name}
            </Text>
            <Text style={s.stat}>{percent(a.id)}%</Text>
          </View>
          <Meter value={percent(a.id)} />
        </Pressable>
      ))}
      <Text style={s.small}>
        Select a park for Home. Curated claims and personal GPS recordings light
        up in gold.
      </Text>
    </>
  );
}
function ProfileScreen(p: Props) {
  const [settings, show] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const {
    user,
    signOut,
    pendingHikes,
    syncing,
    lastSyncNote,
    syncNow,
  } = useAuth();
  const { history, done, peaks, rocks, park, percent } =
    useTrailclaimStore();
  const rank = (n: string) => rarities.indexOf(mineral(n).rarity);
  const rare = [...rocks]
    .sort((a, b) => rank(b.rock_name) - rank(a.rock_name))
    .slice(0, 2);
  const displayName =
    (typeof user?.user_metadata?.display_name === "string" &&
      user.user_metadata.display_name) ||
    user?.email?.split("@")[0] ||
    "Lee Parsons";
  return (
    <Hub
      {...p}
      kind="Profile"
      action={
        <Pressable
          accessibilityLabel="Settings"
          onPress={() => show(!settings)}
          style={{ backgroundColor: pine, padding: 10, borderRadius: 22 }}
        >
          <Settings color={cream} size={21} />
        </Pressable>
      }
    >
      <View style={[s.pill, { backgroundColor: pine }]}>
        <Text style={[s.label, { color: cream }]}>
          {user?.email ?? "trailclaim.app/@lee"}
        </Text>
      </View>
      <View style={s.between}>
        <Text style={s.title}>{displayName}</Text>
        <Seal text={user ? "Account Connected" : "Local Mode"} />
      </View>
      <View style={s.box}>
        <View style={s.between}>
          <Text style={s.label}>Cloud Sync & GPS Verification</Text>
          <Text style={s.small}>
            {pendingHikes > 0 ? `${pendingHikes} pending` : "Up to date"}
          </Text>
        </View>
        <Text style={s.small}>
          {user
            ? `Signed in as ${user.email}. Completed GPS hikes verify automatically via PostGIS.`
            : "Sign in to sync offline hikes and verify real GPS trail claims."}
        </Text>
        {!!lastSyncNote && <Text style={s.small}>{lastSyncNote}</Text>}
        <View style={s.row}>
          {user ? (
            <>
              <Button
                name={syncing ? "Syncing..." : "Sync Now"}
                color={gold}
                disabled={syncing}
                style={{ flex: 1 }}
                on={() => void syncNow()}
              />
              <Button
                name="Sign Out"
                color={cream}
                style={{ flex: 1, borderWidth: 1, borderColor: "#1a33262e" }}
                on={() => void signOut()}
              />
            </>
          ) : (
            <Button
              name="Sign In / Create Account"
              color={gold}
              style={{ flex: 1 }}
              on={() => setAuthOpen(true)}
            />
          )}
        </View>
      </View>
      <AuthSheet visible={authOpen} close={() => setAuthOpen(false)} />
      {settings && (
        <View style={s.box}>
          <Text style={s.sub}>Settings</Text>
          <Text style={s.label}>Trailclaim Free Edition · Active</Text>
          <Text style={s.small}>
            Unlimited Rock ID, offline trail packs, and live GPS claims are free
            for all hikers.
          </Text>
          <Button name="Done" on={() => show(false)} />
        </View>
      )}
      <Text style={s.small}>
        {park.name} · Home in {p.biome.name}
      </Text>
      <Stats
        items={[
          ["Claimed", percent(park.id) + "%"],
          ["Completed", String(peaks.filter((t) => done(t.id)).length)],
          ["Rocks", String(rocks.length)],
        ]}
      />
      <Territory />
      <Text style={s.sub}>Trophy Case Highlights</Text>
      {rare.length ? (
        <View style={[s.row, { alignItems: "stretch" }]}>
          {rare.map((r) => (
            <Sample key={r.id} item={r} />
          ))}
        </View>
      ) : (
        <Text style={s.small}>
          Save a specimen in Rocks to pin your rarest discoveries here.
        </Text>
      )}
      <Text style={s.small}>{lock}</Text>
      <Text style={s.sub}>Field journal</Text>
      {history.length === 0 && (
        <Text style={s.small}>
          Start a hike at the Trailhead to log your first outing.
        </Text>
      )}
      {history.map((e) => (
        <View style={s.box} key={e.date}>
          <Text style={s.label}>{title(e.trail)}</Text>
          {e.recorded && (
            <View style={{ height: 135, borderRadius: 12, overflow: "hidden" }}>
              <Topo
                interactive={false}
                native={Boolean(e.gpsTrack?.length)}
                track={e.gpsTrack ?? []}
                trail={e.gpsTrack?.length ? null : e.trail}
              />
            </View>
          )}
          <Text style={s.small}>
            {new Date(e.date).toLocaleDateString()} · {e.miles.toFixed(2)} mi ·{" "}
            {e.simulation ? "Simulation" : "Unverified GPS"}
          </Text>
          {!!e.rocks.length && (
            <Text style={s.label}>{e.rocks.join(" · ")}</Text>
          )}
        </View>
      ))}
    </Hub>
  );
}
function TrailsScreen(p: Props) {
  const { trails } = useCatalog();
  const { leaders, verified, history, done, park } = useTrailclaimStore();
  const parkTrails = trails.filter((t) => t.park_id === park.id);
  const count = parkTrails.filter((t) => done(t.id)).length;
  const rank = leaders.findIndex(([name]) => name === "Lee") + 1;
  return (
    <Hub {...p} kind="Trails">
      <Text style={s.kicker}>{park.name.toUpperCase()}</Text>
      <Text style={s.title}>Completed Trails</Text>
      <View style={[s.pill, s.row, { backgroundColor: pine }]}>
        <Crown size={17} color={gold} />
        <Text style={[s.small, { color: cream }]}>
          90-Day Crown · {rank ? "#" + rank : "Unranked"} · Sample
        </Text>
      </View>
      <Text style={s.label}>
        {count} / {parkTrails.length} Trails Completed
      </Text>
      <Meter value={(count / Math.max(1, parkTrails.length)) * 100} />
      {parkTrails.map((t) => {
        const local = history.find((h) => h.trail.id === t.id);
        const record = verified.find((r) => r.trailId === t.id);
        return (
          <View key={t.id} style={s.box}>
            <Image
              source={scene(t).image}
              style={{ width: "100%", height: 125, borderRadius: 12 }}
            />
            <Text style={s.sub}>{title(t)}</Text>
            <Text style={s.small}>
              {t.distance_mi} mi · +{t.elevation_gain_ft} ft · {t.difficulty}
            </Text>
            {local ? (
              <Text style={s.label}>
                {local.simulation ? "Demo" : "GPS Recorded"} ·{" "}
                {new Date(local.date).toLocaleDateString()}
              </Text>
            ) : record ? (
              <Seal text="GPS Verified · Sample" />
            ) : (
              <Text style={s.kicker}>UNCLAIMED</Text>
            )}
            <Button
              name="Preview Trail"
              color={done(t.id) ? cream : gold}
              on={() => p.openTrail(t.id)}
            />
          </View>
        );
      })}
    </Hub>
  );
}
function CastlePreviewScreen(p: Props) {
  return (
    <View style={{ flex: 1, backgroundColor: pine, justifyContent: "space-between" }}>
      <HeaderImage kind="Castle" />
      <View
        style={[
          s.between,
          { paddingHorizontal: 18, paddingTop: 18, zIndex: 2 },
        ]}
      >
        <Back on={p.back} />
        <View
          style={[
            s.pill,
            {
              backgroundColor: "#1a3326e0",
              borderWidth: 1,
              borderColor: "#ffffff26",
            },
          ]}
        >
          <Text style={[s.kicker, { color: cream }]}>TRAILCLAIM • CASTLE</Text>
        </View>
        <View style={{ width: 42 }} />
      </View>
      <View
        style={{
          margin: 16,
          marginBottom: 26,
          padding: 22,
          borderRadius: 24,
          backgroundColor: "#1a3326de",
          borderWidth: 1,
          borderColor: "#ffffff26",
          gap: 10,
        }}
      >
        <View
          style={[
            s.pill,
            {
              backgroundColor: "#ffffff14",
              borderWidth: 1,
              borderColor: "#ffffff33",
            },
          ]}
        >
          <Text style={[s.kicker, { color: cream }]}>COMING SOON</Text>
        </View>
        <Text style={[s.title, { color: cream }]}>Your Stronghold Awaits</Text>
        <Text style={[s.label, { color: "#e8e3d6", lineHeight: 21 }]}>
          Built from your hiking milestones. Separate from your Real Rock
          Collection.
        </Text>
      </View>
    </View>
  );
}
export const destinations = [
  {
    name: "Trailhead",
    Icon: Signpost,
    Screen: TrailheadKioskScreen,
    x: 28,
    y: 86,
  },
  { name: "Campfire", Icon: Flame, Screen: CampfireHubScreen, x: 68, y: 70 },
  { name: "Rocks", Icon: Gem, Screen: RocksScreen, x: 34, y: 53 },
  { name: "Trails", Icon: Flag, Screen: TrailsScreen, x: 30, y: 19 },
  { name: "Castle", Icon: Castle, Screen: CastlePreviewScreen, x: 71, y: 35 },
  { name: "Profile", Icon: UserRound, Screen: ProfileScreen, x: 0, y: 0 },
] as const;
export type Route =
  (typeof destinations)[number]["name"] | "Biome Switcher" | "Home";
