import { useState, useRef, useEffect } from "react";
import {
  Animated,
  Platform,
  Pressable,
  View,
  Text,
  Image,
  Switch,
  TextInput,
} from "react-native";
import * as Picker from "expo-image-picker";
import Svg, { Path } from "react-native-svg";
import {
  Hub,
  Props,
  Meter,
  Segments,
  SearchBox,
  stamp,
} from "../components/Hub";
import { s, Button, Mineral } from "../components/Field";
import { useTrailclaimStore, useCatalog } from "../data/Journal";
import { rarities, regions, regional, mineral, Rarity } from "../data/minerals";
import { cream, gold, pine, sienna } from "../theme/tokens";
import type { Specimen, ScanResult } from "../services/api";
import { parkFor, title } from "../data/hikes";
const native = Platform.OS !== "web";
const glow: Record<Rarity, string> = {
  Common: "#c6cdd1",
  Rare: gold,
  "Super Rare": sienna,
};
export const lock = "Real Collection • Separate from Game Inventory";
function Region({ region, set }: { region: number; set: (r: number) => void }) {
  const { rocks } = useTrailclaimStore();
  const total = regional(region).length;
  const found = new Set(
    rocks.filter((r) => r.region === region).map((r) => r.rock_name),
  ).size;
  return (
    <>
      <Segments labels={regions} selected={region} on={set} />
      <View style={s.between}>
        <Text style={s.label}>Regional progress</Text>
        <Text style={[s.stat, { fontSize: 12 }]}>
          {found} / {total} Specimens
        </Text>
      </View>
      <Meter value={(found / total) * 100} />
    </>
  );
}
function Flip({ name, unlocked }: { name: string; unlocked: boolean }) {
  const flip = useRef(new Animated.Value(unlocked ? 0 : 1)).current;
  useEffect(() => {
    if (unlocked)
      Animated.timing(flip, {
        toValue: 1,
        duration: 620,
        useNativeDriver: native,
      }).start();
  }, [unlocked, flip]);
  return (
    <Animated.View
      style={{
        transform: [
          { perspective: 600 },
          {
            rotateY: flip.interpolate({
              inputRange: [0, 1],
              outputRange: ["-90deg", "0deg"],
            }),
          },
        ],
      }}
    >
      {unlocked ? (
        <Mineral name={name} size={73} />
      ) : (
        <Svg width={73} height={73} viewBox="0 0 80 80">
          <Path
            d="M6 49L19 25 42 12 59 20 73 45 62 64 27 68 8 59Z"
            fill="#b2b4a9"
          />
        </Svg>
      )}
    </Animated.View>
  );
}
export function Sample({ item }: { item: Specimen }) {
  const { trail } = useTrailclaimStore();
  const rarity = mineral(item.rock_name).rarity;
  return (
    <View
      style={[
        s.box,
        {
          alignItems: "center",
          flexGrow: 1,
          flexBasis: "46%",
          minWidth: 110,
          padding: 10,
        },
      ]}
    >
      <View style={[s.row, { gap: 6 }]}>
        <View
          style={{
            backgroundColor: glow[rarity],
            height: 8,
            width: 8,
            borderRadius: 5,
          }}
        />
        <Text style={s.small}>{rarity}</Text>
      </View>
      <Mineral name={item.rock_name} size={89} photoUri={item.photo_uri} />
      <Text style={[s.label, { textAlign: "center" }]}>{item.rock_name}</Text>
      <Text style={[s.small, { textAlign: "center" }]}>
        {parkFor(trail(item.trail_id)).name}
      </Text>
      <Text style={s.small}>
        {new Date(item.observed_at).toLocaleDateString()}
      </Text>
      <Text style={s.kicker}>
        {item.photo_uri
          ? "REAL PHOTO · VERIFIED"
          : item.source === "sample"
            ? "SAMPLE SCAN"
            : "OBSERVED"}
      </Text>
    </View>
  );
}
function Album() {
  const { rocks } = useTrailclaimStore();
  const [filter, choose] = useState(0);
  const visible = rocks.filter(
    (r) => !filter || mineral(r.rock_name).rarity === rarities[filter - 1],
  );
  return (
    <>
      <Text style={s.sub}>Trophy case</Text>
      <Segments labels={["All", ...rarities]} selected={filter} on={choose} />
      <View style={[s.row, { flexWrap: "wrap", alignItems: "stretch" }]}>
        {visible.map((item) => (
          <Sample key={item.id} item={item} />
        ))}
      </View>
      {!visible.length && (
        <View style={s.box}>
          <Text style={s.label}>No matching specimens yet</Text>
          <Text style={s.small}>
            Use Scanner to identify a rock and save a museum card. The region
            selector tracks guide progress across your collection.
          </Text>
        </View>
      )}
      <Text style={s.small}>{lock}</Text>
    </>
  );
}
function Guide({ region }: { region: number }) {
  const { rocks } = useTrailclaimStore();
  const [q, search] = useState("");
  const [featured, pick] = useState("");
  const list = regional(region).filter((r) =>
    r.name.toLowerCase().includes(q.toLowerCase().trim()),
  );
  const m = list.find((m) => m.name === featured) ?? list[0];
  const found = (name: string) =>
    rocks.some((r) => r.region === region && r.rock_name === name);
  return (
    <>
      <SearchBox hint="Search minerals" value={q} on={search} />
      {m ? (
        <View style={s.box}>
          <View style={s.row}>
            <Flip name={m.name} unlocked={found(m.name)} />
            <View style={{ flex: 1 }}>
              <Text style={s.kicker}>
                {found(m.name) ? "DISCOVERED" : "UNDISCOVERED"}
              </Text>
              <Text style={s.sub}>{m.name}</Text>
            </View>
          </View>
          <Text style={s.label}>
            Mohs {m.hardness} · {m.luster} luster
          </Text>
          <Text style={s.small}>Crystal habit / texture · {m.habit}</Text>
          <Text style={s.small}>Where found · {m.where}</Text>
        </View>
      ) : (
        <Text style={s.small}>No matches here. Try another region.</Text>
      )}
      <View style={[s.row, { flexWrap: "wrap", alignItems: "stretch" }]}>
        {list.map((x) => (
          <Pressable
            accessibilityRole="button"
            key={x.name}
            onPress={() => pick(x.name)}
            style={[
              s.box,
              {
                width: "48%",
                alignItems: "center",
                borderColor: m === x ? gold : "#dedacb",
              },
            ]}
          >
            <Flip name={x.name} unlocked={found(x.name)} />
            <Text style={s.label}>{x.name}</Text>
            <Text style={s.small}>{found(x.name) ? x.rarity : "Locked"}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}
function Scanner({
  region,
  locked,
}: {
  region: number;
  locked: (b: boolean) => void;
}) {
  const { api, state, update, rocks, pendingScans, trail } =
    useTrailclaimStore();
  const { trails } = useCatalog();
  const [offline, setOffline] = useState(false);
  const [queuedNotice, setQueuedNotice] = useState("");
  const [check, toggle] = useState(false),
    [hardness, harden] = useState(""),
    [streak, color] = useState("");
  const [uncertain, unsure] = useState(false);
  const [photo, picture] = useState("");
  const [result, identify] = useState<ScanResult>();
  const [name, pick] = useState("");
  const [busy, wait] = useState(false);
  const [saved, save] = useState(false);
  const [issue, error] = useState("");
  const [time, date] = useState(0);
  const phase = useRef(new Animated.Value(0)).current;
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      phase.stopAnimation();
    };
  }, [phase]);
  const options = regional(region);
  const sample =
    options.find((m) => m.name === "Quartz" && !state.scans.length) ??
    options.find(
      (m) => !rocks.some((r) => r.region === region && r.rock_name === m.name),
    ) ??
    options[state.scans.length % options.length];
  const tint = glow[mineral(name || sample.name).rarity];
  const trailId = ["baden-powell", "echo", "ledges"][region];
  async function camera() {
    try {
      if (native && !(await Picker.requestCameraPermissionsAsync()).granted) {
        error("Allow camera access or try the sample.");
        return;
      }
      const launch = native
        ? Picker.launchCameraAsync
        : Picker.launchImageLibraryAsync;
      const r = await launch({ mediaTypes: ["images"], quality: 0.7 });
      if (!r.canceled) {
        picture(r.assets[0].uri);
        error("");
      }
    } catch {
      error("Photo unavailable. You can still use the sample.");
    }
  }
  async function scan() {
    if (busy) return;
    setQueuedNotice("");
    error("");
    if (offline) {
      const capturedAt = Date.now();
      update((s) =>
        api.rockScans.queueOffline(s, {
          id: "pending-" + capturedAt,
          trailId,
          region,
          photoUri: photo || undefined,
          capturedAt,
          location: region === 2 ? "41.2° N, 81.5° W" : "34.3° N, 118.1° W",
          suggestedRock: sample.name,
        }),
      );
      picture("");
      setQueuedNotice(
        "Photo saved offline — will auto-scan when signal returns.",
      );
      return;
    }
    wait(true);
    locked(true);
    try {
      const res = await api.rockScans.identify(state, {
        region,
        uncertain,
        hardness: check ? hardness : "",
        streak: check ? streak : "",
        photo,
      });
      if (!alive.current) return;
      const timestamp = Date.now();
      date(timestamp);
      update((s) => ({ ...s, scans: [timestamp, ...s.scans] }));
      pick(res.matches[0]);
      phase.setValue(0);
      Animated.timing(phase, {
        toValue: 1,
        duration: 1150,
        useNativeDriver: native,
      }).start(({ finished }) => {
        if (!alive.current || !finished) return;
        identify(res);
        locked(false);
        wait(false);
      });
    } catch {
      error("Scan unavailable right now.");
      locked(false);
      wait(false);
    }
  }
  function store() {
    if (!result || saved) return;
    const item: Specimen = {
      id: "specimen-" + time,
      user_id: "lee",
      trail_id: trailId,
      rock_name: name,
      observed_at: new Date(time).toISOString(),
      source: result.source,
      location: result.location,
      region,
      photo_uri: photo || undefined,
      confidence: result.confidence,
    };
    update((s) => api.rockCollection.save(s, item));
    save(true);
  }
  if (result)
    return (
      <>
        <View
          style={[
            s.box,
            { borderColor: tint, borderWidth: 2, backgroundColor: "#fffaf0" },
          ]}
        >
          <Text style={s.kicker}>
            TRAILCLAIM / SPECIMEN {String(state.scans.length).padStart(3, "0")}
          </Text>
          <View style={{ alignSelf: "center" }}>
            <Mineral name={name} size={143} photoUri={photo || undefined} />
          </View>
          {result.matches.length > 1 && (
            <>
              <Text style={s.label}>Not sure — Top 2 lookalikes</Text>
              {!saved &&
                result.matches.map((n) => (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: n === name }}
                    key={n}
                    style={s.row}
                    onPress={() => pick(n)}
                  >
                    <Mineral name={n} />
                    <Text style={s.label}>
                      {name === n ? "● " : "○ "}
                      {n} · Mohs {mineral(n).hardness}
                    </Text>
                  </Pressable>
                ))}
            </>
          )}
          <Text style={s.title}>{name}</Text>
          <Text style={s.label}>
            {mineral(name).rarity} · {result.confidence}% Match ·{" "}
            {title(trail(trailId))}
          </Text>
          <Text style={s.small}>
            GPS Verified · {result.location}
            {"\n"}
            {stamp(time)} · Kept Forever (Never Spent)
          </Text>
          {check && (
            <Text style={s.small}>
              Mohs {hardness || "—"} · Streak {streak || "—"}
            </Text>
          )}
          {!saved ? (
            <Button name="Save to My Rocks" on={store} color={gold} />
          ) : (
            <View style={s.row}>
              <Flip name={name} unlocked />
              <Text style={[s.label, { flex: 1 }]}>
                Saved · Field Guide unlocked
              </Text>
            </View>
          )}
        </View>
        <Button
          name={saved ? "Scan another" : "Discard result"}
          on={() => {
            identify(undefined);
            pick("");
            picture("");
            save(false);
            phase.setValue(0);
            harden("");
            color("");
          }}
        />
        <Text style={s.small}>{lock}</Text>
      </>
    );
  return (
    <>
      <View style={[s.between, { alignItems: "center" }]}>
        <Text style={s.sub}>Rock ID</Text>
        <Text style={[s.stat, { fontSize: 13 }]}>Free · Unlimited</Text>
      </View>
      {pendingScans.length > 0 && (
        <View
          style={[
            s.box,
            { borderColor: gold, backgroundColor: "#fff8e8" },
          ]}
        >
          <Text style={s.label}>
            {pendingScans.length} rock{" "}
            {pendingScans.length === 1 ? "photo" : "photos"} queued offline
          </Text>
          <Text style={s.small}>
            Ready to scan and save to My Rocks as soon as service is active.
          </Text>
          {!offline && (
            <Button
              name="Sync Pending Scans"
              color={gold}
              on={() => {
                update((s) => api.rockScans.flushQueue(s, trails));
                setQueuedNotice("Queued rock photos scanned and saved.");
              }}
            />
          )}
        </View>
      )}
      <View
        style={{
          height: 223,
          borderRadius: 19,
          overflow: "hidden",
          backgroundColor: pine,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Image
          source={require("../assets/outcrop.jpg")}
          blurRadius={6}
          style={[s.photo, { opacity: 0.4 }]}
        />
        {photo ? (
          <Image source={{ uri: photo }} style={s.photo} />
        ) : (
          <View style={{ borderRadius: 80, overflow: "hidden" }}>
            <Mineral name={name || sample.name} size={143} />
          </View>
        )}
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: 183,
            height: 183,
            transform: [
              {
                scale: phase.interpolate({
                  inputRange: [0, 0.35, 1],
                  outputRange: [1, 0.88, 0.88],
                }),
              },
            ],
          }}
        >
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={{
                position: "absolute",
                width: 30,
                height: 30,
                borderColor: gold,
                ...(i % 2
                  ? { right: 0, borderRightWidth: 3 }
                  : { left: 0, borderLeftWidth: 3 }),
                ...(i > 1
                  ? { bottom: 0, borderBottomWidth: 3 }
                  : { top: 0, borderTopWidth: 3 }),
              }}
            />
          ))}
        </Animated.View>
        {busy && (
          <Animated.View
            style={{
              position: "absolute",
              width: "100%",
              height: 42,
              backgroundColor: tint,
              opacity: 0.65,
              transform: [
                {
                  translateY: phase.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-142, 142],
                  }),
                },
              ],
            }}
          />
        )}
        <Text
          style={[s.kicker, { position: "absolute", bottom: 6, color: cream }]}
        >
          {busy ? "LOCKED · MATCHING" : "MOCK SCANNER"}
        </Text>
      </View>
      <View style={s.row}>
        <Button
          name={native ? "Camera" : "Choose photo"}
          color="#e8e4d8"
          style={{ flex: 1 }}
          disabled={busy}
          on={camera}
        />
        <Button
          name={offline ? "Save Offline" : "Scan"}
          style={{ flex: 1 }}
          color={offline ? pine : gold}
          disabled={busy}
          on={scan}
        />
      </View>
      <Text style={s.small}>
        100% Free · Unlimited scans · Offline captures queue automatically.
      </Text>
      {!!queuedNotice && (
        <Text style={[s.label, { color: sienna }]}>{queuedNotice}</Text>
      )}
      {!!issue && <Text style={s.small}>{issue}</Text>}
      <View style={s.box}>
        <View style={s.between}>
          <Text style={s.label}>Simulate offline dead zone</Text>
          <Switch
            accessibilityLabel="Simulate offline dead zone"
            value={offline}
            disabled={busy}
            onValueChange={(next) => {
              setOffline(next);
              if (!next && pendingScans.length > 0) {
                update((s) => api.rockScans.flushQueue(s, trails));
                setQueuedNotice(
                  "Back online — pending rock photos auto-scanned to My Rocks.",
                );
              }
            }}
          />
        </View>
        <View style={s.between}>
          <Text style={[s.label, { flex: 1 }]}>
            Quick Mohs hardness / streak
          </Text>
          <Switch
            accessibilityLabel="Quick checks"
            value={check}
            disabled={busy}
            onValueChange={toggle}
          />
        </View>
        {check && (
          <>
            <Text style={s.small}>
              Extra clues can improve accuracy. Use known results only. Avoid
              scratching park rocks.
            </Text>
            <View style={s.row}>
              {["Mohs 1–10", "Streak color"].map((x, i) => (
                <TextInput
                  key={x}
                  style={[s.box, s.small, { flex: 1 }]}
                  maxLength={22}
                  placeholder={x}
                  placeholderTextColor="#626659"
                  accessibilityLabel={x}
                  value={i ? streak : hardness}
                  onChangeText={i ? color : harden}
                />
              ))}
            </View>
          </>
        )}
        <View style={s.between}>
          <Text style={s.label}>Try uncertain match</Text>
          <Switch
            accessibilityLabel="Try uncertain match"
            value={uncertain}
            disabled={busy}
            onValueChange={unsure}
          />
        </View>
      </View>
    </>
  );
}
export function RocksScreen(p: Props) {
  const { park } = useTrailclaimStore();
  const [index, pick] = useState(0),
    [region, set] = useState(
      park.id === "cuyahoga" ? 2 : p.biome.id === "alpine_snow" ? 0 : 1,
    );
  const [busy, lockScan] = useState(false);
  return (
    <Hub
      {...p}
      kind="Rocks"
      tabs={["Scanner", "My Rocks", "Field Guide"]}
      index={index}
      change={(i) => {
        if (!busy) pick(i);
      }}
    >
      <Text style={s.title}>
        {["Rock scanner", "My Rocks", "Field Guide"][index]}
      </Text>
      <Region
        region={region}
        set={(i) => {
          if (!busy) set(i);
        }}
      />
      {index === 0 ? (
        <Scanner region={region} key={region} locked={lockScan} />
      ) : index === 1 ? (
        <Album />
      ) : (
        <Guide region={region} />
      )}
    </Hub>
  );
}
