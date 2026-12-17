import { View, Text, Image } from "react-native";
import Signpost from "lucide-react-native/icons/signpost";
import Flame from "lucide-react-native/icons/flame";
import Gem from "lucide-react-native/icons/gem";
import Mountain from "lucide-react-native/icons/mountain";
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
function Territory() {
  const { percent, done, park, choosePark } = useTrailclaimStore();
  const { parks, trails } = useCatalog();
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
          {park.name} · Illustrative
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
        Select a park for Home. Gold includes local simulations and sample
        milestones.
      </Text>
    </>
  );
}
function ProfileScreen(p: Props) {
  const [settings, show] = useState(false);
  const { history, done, peaks, rocks, park, percent, api, state } =
    useTrailclaimStore();
  const rank = (n: string) => rarities.indexOf(mineral(n).rarity);
  const rare = [...rocks]
    .sort((a, b) => rank(b.rock_name) - rank(a.rock_name))
    .slice(0, 2);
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
        <Text style={[s.label, { color: cream }]}>trailclaim.app/@lee</Text>
      </View>
      <View style={s.between}>
        <Text style={s.title}>Lee Parsons</Text>
        <Seal text="Verified hiker · Demo" />
      </View>
      {settings && (
        <View style={s.box}>
          <Text style={s.sub}>Settings</Text>
          <Text style={s.label}>
            Founding Pass ·{" "}
            {api.membership.foundingPass(state) ? "Active" : "Preview only"}
          </Text>
          <Text style={s.small}>
            Free plan · 5 scans/day. Unlimited scans with the future pass.
            Purchases are unavailable.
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
          ["Summits", String(peaks.filter((t) => done(t.id)).length)],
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
                normalized
                native={!e.simulation}
                track={e.track}
                trail={e.trail}
                fraction={Math.min(1, e.seconds / 60)}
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
function SummitsScreen(p: Props) {
  const { leaders, peaks, verified, history, done } = useTrailclaimStore();
  const count = peaks.filter((t) => done(t.id)).length;
  const rank = leaders.findIndex(([name]) => name === "Lee") + 1;
  return (
    <Hub {...p} kind="Summits">
      <Text style={s.kicker}>ANGELES NATIONAL FOREST</Text>
      <Text style={s.title}>San Gabriel Mountains</Text>
      <View style={[s.pill, s.row, { backgroundColor: pine }]}>
        <Crown size={17} color={gold} />
        <Text style={[s.small, { color: cream }]}>
          90-Day Crown · {rank ? "#" + rank : "Unranked"} · Sample
        </Text>
      </View>
      <Text style={s.label}>
        {count} / {peaks.length} Peaks Claimed
      </Text>
      <Meter value={(count / peaks.length) * 100} />
      {peaks.map((t) => {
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
                {local.simulation ? "Simulation" : "Unverified GPS"} ·{" "}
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
  const { park, percent, peaks, done } = useTrailclaimStore();
  return (
    <ScrollView style={s.body}>
      <View style={{ aspectRatio: 2, width: "100%" }}>
        <HeaderImage kind="Castle" />
        <View style={{ margin: 16, alignSelf: "flex-start" }}>
          <Back on={p.back} />
        </View>
      </View>
      <View
        style={[
          s.sheet,
          {
            marginTop: -36,
            backgroundColor: "#1a3326ef",
            marginHorizontal: 14,
            borderRadius: 22,
          },
        ]}
      >
        <Text style={[s.kicker, { color: gold }]}>
          TRAILCLAIM / {p.biome.name.toUpperCase()}
        </Text>
        <Text style={[s.title, { color: cream }]}>Your stronghold</Text>
        <Text style={[s.label, { color: cream, lineHeight: 22 }]}>
          Phase 3 • In Development — Built from your hiking milestones. Separate
          from your Real Rock Collection.
        </Text>
        <Text style={[s.small, { color: cream }]}>
          {peaks.filter((t) => done(t.id)).length}{" "}
          {peaks.filter((t) => done(t.id)).length === 1 ? "peak" : "peaks"} ·{" "}
          {percent(park.id)}% of {park.name}
        </Text>
      </View>
      <View style={s.sheet}>
        <Territory />
      </View>
    </ScrollView>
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
  { name: "Summit", Icon: Mountain, Screen: SummitsScreen, x: 30, y: 19 },
  { name: "Castle", Icon: Castle, Screen: CastlePreviewScreen, x: 71, y: 35 },
  { name: "Profile", Icon: UserRound, Screen: ProfileScreen, x: 0, y: 0 },
] as const;
export type Route =
  (typeof destinations)[number]["name"] | "Biome Switcher" | "Home";
