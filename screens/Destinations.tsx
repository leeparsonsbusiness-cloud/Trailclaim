import { View, Text, Image } from "react-native";
import Signpost from "lucide-react-native/icons/signpost";
import Flame from "lucide-react-native/icons/flame";
import Gem from "lucide-react-native/icons/gem";
import Mountain from "lucide-react-native/icons/mountain";
import Castle from "lucide-react-native/icons/castle";
import UserRound from "lucide-react-native/icons/user-round";
import type { Biome } from "../data/biomes";
import { useContext } from "react";
import { ScrollView } from "react-native";
import { Topo } from "../components/Topo";
import { TrailheadKioskScreen } from "./Trailhead";
import { Journal } from "../data/Journal";
import {
  scene,
  title,
  descriptions,
  rockNames,
  parkFor,
  progress,
} from "../data/hikes";
import { trails, parks } from "../data/seed";
import { s, Stats, Mineral, Back } from "../components/Field";
type Props = { back: () => void; biome: Biome };
function Guide({
  back,
  biome,
  page,
  children,
}: { page: string; children: React.ReactNode } & Props) {
  return (
    <ScrollView style={s.body}>
      <Image source={biome.image} style={{ width: "100%", height: 237 }} />
      <View style={{ position: "absolute", left: 18, top: 18 }}>
        <Back on={back} />
      </View>
      <View style={[s.sheet, { marginTop: -26 }]}>
        <Text style={s.kicker}>TRAILCLAIM / {biome.name.toUpperCase()}</Text>
        <Text style={s.title}>{page}</Text>
        {children}
      </View>
    </ScrollView>
  );
}
function ParkStats() {
  const { history } = useContext(Journal);
  return (
    <>
      {parks.map((p) => (
        <View key={p.id} style={s.box}>
          <Text style={s.sub}>{p.name}</Text>
          <Text style={s.small}>
            {p.region} ·{" "}
            {progress(
              history,
              trails.find((t) => t.park_id === p.id)!,
            )}
            % explored locally
          </Text>
        </View>
      ))}
    </>
  );
}
function ProfileScreen(p: Props) {
  const { history } = useContext(Journal);
  return (
    <Guide {...p} page="Profile">
      <Stats
        items={[
          ["Outings", String(history.length)],
          ["Miles", history.reduce((n, e) => n + e.miles, 0).toFixed(2)],
          [
            "Sightings",
            String(history.reduce((n, e) => n + e.rocks.length, 0)),
          ],
        ]}
      />
      <Text style={s.small}>
        Home biome · {p.biome.name} · Includes simulated hikes
      </Text>
      <ParkStats />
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
    </Guide>
  );
}
function RocksScreen(p: Props) {
  const { history } = useContext(Journal);
  return (
    <Guide {...p} page="Real Rock Collection">
      <Text style={s.small}>
        Permanent trophy case · Journal sightings and simulations stay separate.
      </Text>
      <Text style={s.sub}>Field guide</Text>
      {rockNames.slice(0, 7).map((n, i) => (
        <View style={[s.box, s.row]} key={n}>
          <Mineral size={64} name={n} />
          <View style={{ flex: 1 }}>
            <Text style={s.label}>{n}</Text>
            <Text style={s.small}>{descriptions[i]}</Text>
            <Text style={s.small}>
              {history.filter((h) => h.rocks.includes(n)).length} journal
              sightings
            </Text>
          </View>
        </View>
      ))}
    </Guide>
  );
}
function SummitsScreen(p: Props) {
  const { history } = useContext(Journal);
  return (
    <Guide {...p} page="Summits">
      <Text style={s.small}>Angeles National Forest · Pilot peak guide</Text>
      {trails
        .filter((t) => t.is_summit)
        .map((t) => (
          <View style={s.box} key={t.id}>
            <Image
              source={scene(t).image}
              style={{ width: "100%", height: 116, borderRadius: 10 }}
            />
            <Text style={s.sub}>{t.name}</Text>
            <Text style={s.label}>
              {t.distance_mi} mi · +{t.elevation_gain_ft} ft ·{" "}
              {history.filter((h) => h.trail.id === t.id).length} local outings
            </Text>
            <Text style={s.small}>{t.condition_note}</Text>
          </View>
        ))}
    </Guide>
  );
}
function CampfireHubScreen(p: Props) {
  return (
    <Guide {...p} page="Campfire">
      <Text style={s.sub}>Trail notes · Pilot parks</Text>
      {trails.map((t) => (
        <View style={s.box} key={t.id}>
          <Text style={s.kicker}>{parkFor(t).region.toUpperCase()}</Text>
          <Text style={s.sub}>{title(t)}</Text>
          <Text style={s.small}>{t.condition_note}</Text>
        </View>
      ))}
    </Guide>
  );
}
function CastlePreviewScreen(p: Props) {
  return (
    <Guide {...p} page="Castle">
      <Text style={s.label}>
        Phase 3 • In Development — Separate from your Real Rock Collection
      </Text>
      <Text style={s.sub}>Your territory</Text>
      <ParkStats />
      <Text style={s.small}>
        Park progress is for your journal. Observations never become game items.
      </Text>
    </Guide>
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
