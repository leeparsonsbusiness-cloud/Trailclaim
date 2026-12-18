import { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Image,
  TextInput,
  BackHandler,
  Animated,
  Platform,
  StyleSheet,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Search from "lucide-react-native/icons/search";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import CloudSun from "lucide-react-native/icons/cloud-sun";
import TriangleAlert from "lucide-react-native/icons/triangle-alert";
import Download from "lucide-react-native/icons/download";
import Check from "lucide-react-native/icons/check";
import WifiOff from "lucide-react-native/icons/wifi-off";
import Navigation from "lucide-react-native/icons/navigation";
import Scan from "lucide-react-native/icons/scan-line";

import type { Biome } from "../data/biomes";
import type { Trail } from "../types/schema";
import { pine, cream, sienna, gold } from "../theme/tokens";
import { useTrailclaimStore, useCatalog } from "../data/Journal";
import { useHike, simulation } from "../data/useHike";
import {
  scene,
  project,
  parkFor,
  elapsed,
  title,
  Outing,
  descriptions,
  rockNames,
} from "../data/hikes";
import { s, Button, Back, Rocks, Mineral, Stats } from "../components/Field";
import { Topo, Profile } from "../components/Topo";
import { ComparePhoto } from "../components/ComparePhoto";
import { Completion } from "./Completion";

type Mode = "kiosk" | "search" | "preview" | "record" | "live" | "complete";
function Board({
  trail,
  preview,
  frame,
}: {
  trail: Trail;
  preview: boolean;
  frame: React.RefObject<React.ComponentRef<typeof View> | null>;
}) {
  const [w, width] = useState(390);
  return (
    <View
      onLayout={(e) => width(e.nativeEvent.layout.width)}
      style={{ width: "100%", alignItems: "center", height: w * 0.55 }}
    >
      <Image
        resizeMode="stretch"
        source={require("../assets/kiosk.png")}
        style={{ width: "103%", height: w * 0.58 }}
      />
      <View
        style={{
          position: "absolute",
          width: "63%",
          top: w * 0.198,
          height: w * 0.314,
          overflow: "hidden",
          borderRadius: 2,
        }}
        ref={frame}
        collapsable={false}
      >
        <Topo trail={trail} fraction={preview ? undefined : 0} />
        <View
          style={{
            position: "absolute",
            left: 31,
            top: 4,
            backgroundColor: pine,
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderRadius: 5,
          }}
        >
          <Text style={[s.kicker, { fontSize: 9, color: cream }]}>
            {preview ? "ROUTE PREVIEW" : "TRAILHEAD"}
          </Text>
        </View>
      </View>
    </View>
  );
}
function TrailRow({
  trail,
  on,
  done,
}: {
  trail: Trail;
  on: () => void;
  done: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title(trail)}
      onPress={on}
      style={({ pressed }) => [
        s.row,
        {
          paddingVertical: 11,
          borderBottomWidth: 1,
          borderColor: "#1a33261f",
          opacity: pressed ? 0.6 : 1,
        },
      ]}
    >
      <Image
        source={scene(trail).image}
        style={{ width: 65, height: 57, borderRadius: 10 }}
      />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.label}>{title(trail)}</Text>
        <Text style={s.small}>
          {trail.distance_mi.toFixed(1)} mi · ↑{" "}
          {trail.elevation_gain_ft.toLocaleString()} ft · {trail.difficulty}
        </Text>
      </View>
      {done && <Text style={{ color: pine }}>✓</Text>}
      <ChevronRight size={17} color={pine} />
    </Pressable>
  );
}
export function TrailheadKioskScreen({
  back,
  previewId,
  biome,
}: {
  back: () => void;
  biome: Biome;
  previewId?: string;
}) {
  const { parks, trails } = useCatalog();
  const {
    add,
    park: active,
    choosePark,
    reports,
    percent,
    done: claimed,
    offlinePacks,
    downloadPack,
    update,
    api,
  } = useTrailclaimStore();
  const [t, select] = useState(
    trails.find((r) => r.id === previewId) ??
      trails.find((r) => r.park_id === active.id && r.biome_id === biome.id) ??
      trails.find((r) => r.park_id === active.id)!,
  );
  const [mode, set] = useState<Mode>(previewId ? "preview" : "kiosk");
  const [initialScene, initial] = useState(true);
  const [query, search] = useState("");
  const [name, rename] = useState("");
  const [panel, show] = useState<"rocks" | "finish" | "discard" | null>(null);
  const [recorded, record] = useState(false);
  const [offlineLive, setOfflineLive] = useState(false);
  const [pendingRockPhoto, setPendingRockPhoto] = useState("");
  const [queuedRocks, setQueuedRocks] = useState<string[]>([]);
  const [result, save] = useState<Outing>();

  const hike = useHike(t, mode === "live");
  const frame = useRef<React.ComponentRef<typeof View>>(null),
    root = useRef<React.ComponentRef<typeof View>>(null);
  const zoom = useRef(new Animated.Value(1)).current;
  const [mapRatio, ratio] = useState(0.65);
  const [rect, measure] = useState([0, 0, 1, 1]);
  const park = parkFor(t);
  const choices = trails.filter((r) => r.park_id === park.id);
  const names = [...new Set(choices.flatMap((r) => r.expected_rocks))];
  const preview = mode === "preview",
    custom = mode === "record";
  const done = (r: Trail) => claimed(r.id);
  useEffect(() => {
    choosePark(park.id);
  }, [park.id]);
  const notices = reports.filter((c) =>
    preview ? c.trailId === t.id : choices.some((r) => r.id === c.trailId),
  );
  function close() {
    if (mode === "live") {
      if (panel) show(null);
      else {
        hike.pause(true);
        show("discard");
      }
    } else if (mode === "kiosk" || mode === "complete") back();
    else set("kiosk");
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => listener.remove();
  });
  function start() {
    const begin = () => {
      record(custom);
      if (custom)
        select({
          ...t,
          id: "local-" + Date.now(),
          name: name.trim() || "Field recording",
          is_summit: false,
          expected_rocks: names,
        });
      set("live");
    };
    if (!root.current || !frame.current) {
      begin();
      return;
    }
    const container = root.current;
    frame.current.measureInWindow((x, y, w, h) =>
      container.measureInWindow((a, b, W, H) => {
        if (w && h && W && H) {
          measure([
            x - a + w / 2 - W / 2,
            y - b + h / 2 - (H * mapRatio) / 2,
            w / W,
            h / (H * mapRatio),
          ]);
          zoom.setValue(0);
        }
        begin();
      }),
    );
  }
  useEffect(() => {
    if (mode === "live")
      Animated.timing(zoom, {
        toValue: 1,
        duration: 540,
        useNativeDriver: Platform.OS !== "web",
      }).start();
  }, [mode, zoom]);
  const prompted = useRef(false);
  useEffect(() => {
    if (
      !prompted.current &&
      mode === "live" &&
      !panel &&
      hike.fraction >= 1 &&
      (simulation || !recorded)
    ) {
      prompted.current = true;
      hike.pause(true);
      show("finish");
    }
  }, [mode, panel, hike.fraction, hike.pause, recorded]);
  function finish() {
    const regionIdx = t.park_id === "cuyahoga" ? 2 : t.biome_id === "alpine_snow" ? 0 : 1;
    const entry: Outing = {
      trail: t,
      date: Date.now(),
      seconds: hike.seconds,
      miles: hike.miles,
      gain: hike.gain,
      rocks: hike.rocks,
      rockPhotos: hike.rockPhotos,
      recorded,
      simulation,
      track: hike.track.length ? project(hike.track) : [],
    };
    add(entry);
    // Also persist captured/scanned rocks into My Rocks (or queue if offline)
    if (hike.rocks.length) {
      update((s) => {
        let next = s;
        hike.rocks.forEach((rockName, idx) => {
          const uri = hike.rockPhotos[rockName];
          if (offlineLive) {
            next = api.rockScans.queueOffline(next, {
              id: "hike-pending-" + entry.date + "-" + idx,
              trailId: t.id,
              region: regionIdx,
              photoUri: uri,
              capturedAt: entry.date + idx,
              location: t.park_id === "cuyahoga" ? "41.2° N, 81.5° W" : "34.3° N, 118.1° W",
              suggestedRock: rockName,
            });
          } else {
            next = api.rockCollection.save(next, {
              id: "hike-specimen-" + entry.date + "-" + idx,
              user_id: "lee",
              trail_id: t.id,
              rock_name: rockName,
              observed_at: new Date(entry.date).toISOString(),
              source: uri ? "identified" : "sample",
              location: t.park_id === "cuyahoga" ? "41.2° N, 81.5° W" : "34.3° N, 118.1° W",
              region: regionIdx,
              photo_uri: uri,
              confidence: 96,
            });
          }
        });
        return next;
      });
    }
    save(entry);
    set("complete");
  }
  if (mode === "complete" && result)
    return <Completion entry={result} back={back} />;
  if (mode === "live") {
    const interp = (i: number) =>
      zoom.interpolate({
        inputRange: [0, 1],
        outputRange: [rect[i], i < 2 ? 0 : 1],
      });
    const canSave = simulation || hike.miles > 0;
    return (
      <View
        style={s.body}
        onLayout={(e) =>
          ratio(Math.max(0.46, 1 - 229 / e.nativeEvent.layout.height))
        }
      >
        <Image source={scene(t).image} style={s.photo} />
        <Animated.View
          style={{
            height: (mapRatio * 100 + "%") as `${number}%`,
            transform: [
              { translateX: interp(0) },
              { translateY: interp(1) },
              { scaleX: interp(2) },
              { scaleY: interp(3) },
            ],
          }}
        >
          <Topo
            trail={t}
            full
            fraction={hike.fraction}
            native={!simulation}
            track={hike.track}
          />
        </Animated.View>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: zoom.interpolate({
                inputRange: [0, 0.65, 1],
                outputRange: [0, 0, 1],
              }),
            },
          ]}
          pointerEvents="box-none"
        >
          <View style={[s.row, { margin: 16, gap: 8 }]}>
            <Back on={close} />
            <Pressable
              accessibilityLabel="Location status"
              onPress={hike.retry}
              style={[
                s.pill,
                {
                  flex: 1,
                  alignItems: "center",
                  backgroundColor: pine,
                  paddingVertical: 11,
                },
              ]}
            >
              <Text style={[s.small, { color: cream }]}>
                ● {hike.paused ? "Paused" : "Live Hike"} ·{" "}
                {hike.miles.toFixed(1)} / {t.distance_mi.toFixed(1)} mi ·{" "}
                {offlineLive
                  ? "Offline"
                  : simulation
                    ? "Demo"
                    : hike.status}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Toggle offline mode"
              onPress={() => setOfflineLive((v) => !v)}
              style={[
                s.pill,
                {
                  backgroundColor: offlineLive ? sienna : "#1a3326d9",
                  paddingVertical: 11,
                },
              ]}
            >
              <WifiOff size={15} color={cream} />
            </Pressable>
          </View>
          <View
            style={[
              s.pill,
              {
                alignSelf: "center",
                backgroundColor: "#f5f0e6eb",
                borderWidth: 1,
                borderColor: "#1a33261f",
              },
            ]}
          >
            <Text style={[s.small, { color: pine }]}>
              Rocks:{" "}
              {hike.rocks.length
                ? `${hike.rocks[0]} ✓`
                : t.expected_rocks[0] ?? "Scout"}{" "}
              · {hike.rocks.length}/{Math.max(1, t.expected_rocks.length)}
              {queuedRocks.length ? ` (${queuedRocks.length} queued)` : ""}
            </Text>
          </View>
          <View
            style={[
              s.sheet,
              {
                position: "absolute",
                bottom: 0,
                width: "100%",
                maxHeight: "56%",
              },
            ]}
          >
            <ScrollView contentContainerStyle={{ gap: 12 }}>
              <Text style={s.kicker}>
                {recorded ? "NEW RECORDING" : park.name.toUpperCase()}
              </Text>
              <Text style={s.sub}>{title(t)}</Text>
              <Stats
                items={[
                  ["DISTANCE", hike.miles.toFixed(2) + " mi"],
                  ["ELEVATION", "+" + hike.gain + " ft"],
                  ["TIME", elapsed(hike.seconds)],
                  ["COMPLETED", Math.round(hike.fraction * 100) + "%"],
                ]}
              />
              {simulation ? (
                <View style={[s.between, { gap: 8 }]}>
                  <Text style={s.small}>Demo scrubber:</Text>
                  <View style={s.row}>
                    {([0.35, 0.64, 1] as const).map((pct) => (
                      <Pressable
                        key={pct}
                        accessibilityRole="button"
                        onPress={() => hike.jumpTo(pct)}
                        style={[
                          s.pill,
                          {
                            backgroundColor: "#e8e3d6",
                            paddingVertical: 4,
                            paddingHorizontal: 10,
                          },
                        ]}
                      >
                        <Text style={[s.small, { color: pine }]}>
                          {Math.round(pct * 100)}%
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : (
                <Text style={s.small}>
                  {offlineLive
                    ? "Offline GPS active · Rock photos queue locally until signal returns."
                    : "Live GPS active · Tap GPS pill to retry."}
                </Text>
              )}
              <View style={s.row}>
                <Button
                  on={() => show("rocks")}
                  icon={<Scan size={18} color={cream} />}
                  name="Scan Rock"
                  color={sienna}
                  style={{ flex: 1 }}
                />
                <Button
                  name={hike.paused ? "Resume" : "Pause"}
                  style={{ flex: 1 }}
                  on={() => hike.pause(!hike.paused)}
                />
              </View>
              <Button
                name="Finish"
                color={gold}
                on={() => {
                  hike.pause(true);
                  show("finish");
                }}
              />
            </ScrollView>
          </View>
        </Animated.View>
        {panel && (
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: "#09181188", justifyContent: "flex-end" },
            ]}
          >
            <View style={[s.sheet, { maxHeight: "90%" }]}>
              <ScrollView contentContainerStyle={{ gap: 13 }}>
                {panel === "rocks" ? (
                  <>
                    <Text style={s.kicker}>FIELD GUIDE / MANUAL MATCH</Text>
                    <Text style={s.title}>Scan Rock</Text>
                    <Text style={s.small}>
                      Compare your sighting with these samples. Tap a match to
                      log it in this hike. Leave rocks in place.
                    </Text>
                    <ComparePhoto onPick={setPendingRockPhoto} />
                    {offlineLive && (
                      <View
                        style={[
                          s.box,
                          { backgroundColor: "#fff8e8", borderColor: gold },
                        ]}
                      >
                        <Text style={s.small}>
                          Offline Mode: Selecting a rock queues your photo
                          locally and auto-scans once back on service.
                        </Text>
                      </View>
                    )}
                    {t.expected_rocks.map((n) => (
                      <Pressable
                        accessibilityRole="button"
                        key={n}
                        onPress={() => {
                          const exists = hike.rocks.includes(n);
                          hike.scan(
                            exists
                              ? hike.rocks.filter((r) => r !== n)
                              : [...hike.rocks, n],
                          );
                          if (!exists && pendingRockPhoto) {
                            hike.attachPhoto(n, pendingRockPhoto);
                            setPendingRockPhoto("");
                          }
                          if (!exists && offlineLive) {
                            setQueuedRocks((prev) =>
                              prev.includes(n) ? prev : [...prev, n],
                            );
                          }
                          show(null);
                        }}
                        style={[s.box, s.row]}
                      >
                        <Mineral
                          name={n}
                          size={60}
                          photoUri={hike.rockPhotos[n]}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={s.label}>{n}</Text>
                          <Text style={s.small}>
                            {descriptions[rockNames.indexOf(n)]}
                          </Text>
                        </View>
                        <Text style={s.sub}>
                          {hike.rocks.includes(n) ? "✓" : "+"}
                        </Text>
                      </Pressable>
                    ))}
                  </>
                ) : (
                  <>
                    <Text style={s.title}>
                      {panel === "discard"
                        ? "Leave this hike?"
                        : "Finish your hike?"}
                    </Text>
                    <Text style={s.small}>
                      {panel === "discard"
                        ? "This recording and its observations will be discarded."
                        : !canSave
                          ? "Wait for GPS movement before saving."
                          : simulation
                            ? "Save your current demo distance and observations locally."
                            : "Save this unverified outing to your local history."}
                    </Text>
                    <Button
                      disabled={panel === "finish" && !canSave}
                      name={panel === "discard" ? "Discard hike" : "Save hike"}
                      color={panel === "discard" ? sienna : gold}
                      on={panel === "discard" ? back : finish}
                    />
                  </>
                )}
                <Button
                  name={panel === "rocks" ? "Back to hike" : "Keep hiking"}
                  on={() => {
                    if (panel !== "rocks") hike.pause(false);
                    show(null);
                  }}
                />
              </ScrollView>
            </View>
          </View>
        )}
      </View>
    );
  }
  const q = query.trim().toLowerCase();
  return (
    <View ref={root} collapsable={false} style={s.body}>
      <ScrollView
        key={mode + t.id}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={{ backgroundColor: pine, overflow: "hidden" }}>
          <Image
            source={initialScene && !preview ? biome.image : scene(t).image}
            style={s.photo}
          />
          <LinearGradient
            style={StyleSheet.absoluteFill}
            colors={["#0e211c99", "#0e211c00", "#0e211c55"]}
          />
          <View style={[s.between, { paddingHorizontal: 18, paddingTop: 16 }]}>
            <Back on={close} />
            <Button
              name="Search / Switch Park"
              color={cream}
              icon={<Search size={15} color={pine} />}
              on={() => {
                search("");
                set("search");
              }}
              style={{ minHeight: 41, paddingHorizontal: 16 }}
            />
          </View>
          {mode !== "search" ? (
            <>
              <View
                style={[
                  s.row,
                  {
                    paddingHorizontal: 18,
                    marginVertical: 12,
                    justifyContent: "center",
                  },
                ]}
              >
                {(
                  [
                    [WifiOff, "Offline guide"],
                    [CloudSun, park.id === "angeles" ? "54°F" : "62°F"],
                    [
                      TriangleAlert,
                      notices.length
                        ? "Caution · " + notices.length
                        : "No reports",
                    ],
                  ] as const
                ).map(([Icon, text]) => (
                  <View
                    key={text}
                    style={[
                      s.row,
                      {
                        backgroundColor: "#122c21dc",
                        borderRadius: 18,
                        gap: 5,
                        paddingVertical: 6,
                        paddingHorizontal: 9,
                      },
                    ]}
                  >
                    <Icon
                      size={13}
                      color={text.startsWith("Caution") ? "#ffba79" : cream}
                    />
                    <Text style={[s.small, { color: cream, fontSize: 11 }]}>
                      {text}
                    </Text>
                  </View>
                ))}
              </View>
              <Board trail={t} preview={preview} frame={frame} />
            </>
          ) : (
            <View style={{ height: 90 }} />
          )}
        </View>
        <View style={[s.sheet, { marginTop: -6, paddingBottom: 36 }]}>
          {mode === "search" ? (
            <>
              <Text style={s.title}>Find your trail</Text>
              <TextInput
                autoFocus
                accessibilityLabel="Search parks or trails"
                value={query}
                onChangeText={search}
                style={[s.box, s.label, { padding: 14 }]}
                placeholder="Park, region or trail"
                placeholderTextColor="#616d64"
              />
              {parks.map((p) => {
                const match = [p.name, p.region]
                  .join(" ")
                  .toLowerCase()
                  .includes(q);
                const list = trails.filter(
                  (r) =>
                    r.park_id === p.id &&
                    (match || r.name.toLowerCase().includes(q)),
                );
                if (!list.length) return null;
                return (
                  <View key={p.id}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        initial(false);
                        select(list[0]);
                        set("kiosk");
                      }}
                      style={[s.row, s.box]}
                    >
                      <Image
                        source={scene(list[0]).image}
                        style={{ width: 52, height: 55, borderRadius: 10 }}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={s.label}>{p.name}</Text>
                        <Text style={s.small}>{p.region}</Text>
                      </View>
                      <ChevronRight color={pine} />
                    </Pressable>
                    {list.map((r) => (
                      <TrailRow
                        key={r.id}
                        trail={r}
                        done={done(r)}
                        on={() => {
                          initial(false);
                          select(r);
                          set("preview");
                        }}
                      />
                    ))}
                  </View>
                );
              })}
              {!trails.some((r) =>
                [r.name, parkFor(r).name, parkFor(r).region]
                  .join(" ")
                  .toLowerCase()
                  .includes(q),
              ) && (
                <Text style={s.small}>
                  No matching trail. Try “Ledges” or “Angeles”.
                </Text>
              )}
            </>
          ) : (
            <>
              <Text style={s.kicker}>
                {preview || custom
                  ? park.name.toUpperCase()
                  : "TRAILHEAD   /   " + park.region.toUpperCase()}
              </Text>
              <Text style={s.title}>
                {custom ? "Record New Trail" : preview ? t.name : park.name}
              </Text>
              {!!notices.length && (
                <View style={{ gap: 4 }}>
                  {notices.map((n) => (
                    <Text key={n.date} style={[s.small, { color: "#914322" }]}>
                      {title(trails.find((r) => r.id === n.trailId)!)} ·{" "}
                      {n.note} · {n.source === "fixture" ? "Sample" : n.author}
                    </Text>
                  ))}
                </View>
              )}
              {preview || custom ? (
                <>
                  {custom ? (
                    <>
                      <TextInput
                        value={name}
                        onChangeText={rename}
                        maxLength={48}
                        accessibilityLabel="Trail name"
                        style={[s.box, s.label, { padding: 14 }]}
                        placeholder="Name your trail"
                        placeholderTextColor="#606e61"
                      />
                      <Text style={s.small}>
                        Personal recording · No park credit.{" "}
                        {simulation
                          ? "Web uses a sample track."
                          : "Keep the app open while recording."}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Stats
                        items={[
                          ["Distance", t.distance_mi + " mi"],
                          ["Elevation", "+" + t.elevation_gain_ft + " ft"],
                          ["Difficulty", t.difficulty],
                        ]}
                      />
                      <View style={s.box}>
                        <View style={s.between}>
                          <Text style={s.label}>Elevation profile</Text>
                          <Text style={s.small}>
                            Sample · {t.is_summit ? "Summit" : "Trail"}
                          </Text>
                        </View>
                        <Profile trail={t} />
                      </View>
                      <View
                        style={[
                          s.row,
                          {
                            backgroundColor: sienna,
                            borderRadius: 12,
                            paddingVertical: 10,
                            paddingHorizontal: 12,
                          },
                        ]}
                      >
                        <TriangleAlert size={17} color={cream} />
                        <Text style={[s.small, { flex: 1, color: cream }]}>
                          {t.condition_note}
                        </Text>
                      </View>
                    </>
                  )}
                  <Button
                    name={custom ? "Start Recording" : "Start " + title(t)}
                    icon={<Navigation size={18} color={pine} />}
                    color={gold}
                    on={start}
                  />
                  {!custom && (
                    <Button
                      name={
                        offlinePacks.includes(t.id)
                          ? "Offline Map Ready (4.2 MB)"
                          : "Download Offline Map (4.2 MB)"
                      }
                      icon={
                        offlinePacks.includes(t.id) ? (
                          <Check size={16} color={pine} />
                        ) : (
                          <Download size={16} color={pine} />
                        )
                      }
                      color={offlinePacks.includes(t.id) ? "#e8e4d8" : cream}
                      on={() => downloadPack(t.id)}
                      style={{ borderWidth: 1, borderColor: "#1a33262e" }}
                    />
                  )}
                </>
              ) : (
                <>
                  <View style={s.between}>
                    <Text style={s.sub}>Trails · {choices.length}</Text>
                    <Text style={s.small}>{percent(park.id)}% explored</Text>
                  </View>
                  <View>
                    {choices.map((r) => (
                      <TrailRow
                        key={r.id}
                        trail={r}
                        done={done(r)}
                        on={() => {
                          initial(false);
                          select(r);
                          set("preview");
                        }}
                      />
                    ))}
                  </View>
                  <Button
                    name="+ Record New Trail"
                    on={() => {
                      rename("");
                      set("record");
                    }}
                  />
                </>
              )}
              <View style={s.box}>
                <Text style={s.sub}>Rocks Found Here</Text>
                <Rocks names={preview ? t.expected_rocks : names} />
              </View>
              <Text style={s.small}>
                Sample weather and conditions · Check park notices before you
                go. This guide is for planning only.
              </Text>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
