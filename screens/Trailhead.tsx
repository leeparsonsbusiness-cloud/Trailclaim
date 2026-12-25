import { useState, useRef, useEffect, useMemo, useCallback } from "react";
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
  Linking,
  useWindowDimensions,
} from "react-native";
import * as Location from "expo-location";
import Search from "lucide-react-native/icons/search";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import ChevronUp from "lucide-react-native/icons/chevron-up";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import CloudSun from "lucide-react-native/icons/cloud-sun";
import TriangleAlert from "lucide-react-native/icons/triangle-alert";
import Download from "lucide-react-native/icons/download";
import Check from "lucide-react-native/icons/check";
import WifiOff from "lucide-react-native/icons/wifi-off";
import Navigation from "lucide-react-native/icons/navigation";
import Scan from "lucide-react-native/icons/scan-line";
import Layers from "lucide-react-native/icons/layers";
import LocateFixed from "lucide-react-native/icons/locate-fixed";
import Trash2 from "lucide-react-native/icons/trash-2";
import Compass from "lucide-react-native/icons/compass";

import type { Biome } from "../data/biomes";
import type { Trail } from "../types/schema";
import { pine, cream, sienna, gold } from "../theme/tokens";
import { useTrailclaimStore, useCatalog } from "../data/Journal";
import { useHike, isWebPreview } from "../data/useHike";
import {
  scene,
  project,
  parkFor,
  elapsed,
  title,
  distance,
  gpsRoute,
  Outing,
  Point,
  descriptions,
  rockNames,
} from "../data/hikes";
import { s, Button, Back, Rocks, Mineral, Stats } from "../components/Field";
import { Topo, Profile } from "../components/Topo";
import { ComparePhoto } from "../components/ComparePhoto";
import { Completion } from "./Completion";
import {
  deleteOfflinePack,
  downloadParkPack,
  downloadTrailPack,
  listOfflinePacks,
  queueOfflineHike,
  syncAndVerifyHike,
  type OfflineTrailPack,
} from "../services/offline/trailPacks";
import { stopBackgroundTracking } from "../services/gps/backgroundTracker";
import { useAuth } from "../services/supabase/AuthContext";
import {
  checkSunsetWarning,
  estimateHikeMinutes,
  fetchTrailWeather,
  type TrailWeather,
} from "../services/weather/openMeteo";
import type { MapLayerKind } from "../services/offline/mapStyle";

type Mode = "kiosk" | "preview" | "record" | "live" | "complete" | "offline";
type SheetSnap = "peek" | "mid" | "expanded";

function formatAway(miles: number | null): string | null {
  if (miles == null || !Number.isFinite(miles)) return null;
  if (miles < 0.5) return "At trailhead";
  if (miles < 10) return `${miles.toFixed(1)} mi away`;
  return `${Math.round(miles)} mi away`;
}

function openDirections(trail: Trail) {
  const [lng, lat] = gpsRoute(trail)[0];
  const label = encodeURIComponent(title(trail) + " Trailhead");
  const url =
    Platform.OS === "ios"
      ? `maps://?daddr=${lat},${lng}&q=${label}`
      : `https://maps.apple.com/?daddr=${lat},${lng}&q=${label}`;
  void Linking.openURL(url);
}

function TrailRow({
  trail,
  on,
  done,
  awayMi,
  offlineReady,
}: {
  trail: Trail;
  on: () => void;
  done: boolean;
  awayMi: number | null;
  offlineReady: boolean;
}) {
  const awayLabel = formatAway(awayMi);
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
          borderColor: "#1a33261a",
          opacity: pressed ? 0.65 : 1,
        },
      ]}
    >
      <Image
        source={scene(trail).image}
        style={{ width: 62, height: 56, borderRadius: 12 }}
      />
      <View style={{ flex: 1, gap: 3 }}>
        <View style={[s.row, { gap: 6 }]}>
          <Text style={[s.label, { flexShrink: 1 }]} numberOfLines={1}>
            {title(trail)}
          </Text>
          {done && (
            <View
              style={{
                backgroundColor: "#efe7d3",
                paddingHorizontal: 6,
                paddingVertical: 1,
                borderRadius: 8,
              }}
            >
              <Text style={[s.kicker, { color: pine, fontSize: 9 }]}>
                CLAIMED ✓
              </Text>
            </View>
          )}
        </View>
        <Text style={s.small}>
          {trail.distance_mi.toFixed(1)} mi · ↑{" "}
          {trail.elevation_gain_ft.toLocaleString()} ft · {trail.difficulty}
        </Text>
        <View style={[s.row, { gap: 8 }]}>
          {awayLabel && (
            <Text style={[s.small, { fontSize: 11, color: sienna }]}>
              {awayLabel}
            </Text>
          )}
          {offlineReady && (
            <Text style={[s.small, { fontSize: 11, color: pine }]}>
              ✓ Offline ready
            </Text>
          )}
        </View>
      </View>
      <ChevronRight size={17} color={pine} />
    </Pressable>
  );
}

export function TrailheadKioskScreen({
  back,
  previewId,
}: {
  back: () => void;
  biome: Biome;
  previewId?: string;
}) {
  const { height: winHeight } = useWindowDimensions();
  const { refreshQueue } = useAuth();
  const { parks, trails } = useCatalog();
  const {
    add,
    park: active,
    choosePark,
    reports,
    percent,
    done: claimed,
    update,
    api,
  } = useTrailclaimStore();

  const [selected, select] = useState<Trail | null>(
    previewId ? (trails.find((r) => r.id === previewId) ?? null) : null,
  );
  const [mode, setMode] = useState<Mode>(previewId ? "preview" : "kiosk");
  const [snap, setSnap] = useState<SheetSnap>(previewId ? "mid" : "mid");
  const [parkFilter, setParkFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [customName, setCustomName] = useState("");
  const [layer, setLayer] = useState<MapLayerKind>("topo");
  const [userCoord, setUserCoord] = useState<Point | null>(null);
  const [recenterNonce, setRecenterNonce] = useState(0);
  const [fitNonce, setFitNonce] = useState(previewId ? 1 : 0);

  // Real Open-Meteo trailhead weather
  const [weather, setWeather] = useState<TrailWeather | null>(null);
  const [weatherExpanded, setWeatherExpanded] = useState(false);

  // Real offline packs manager
  const [packs, setPacks] = useState<OfflineTrailPack[]>([]);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadPct, setDownloadPct] = useState(0);
  const [downloadError, setDownloadError] = useState("");

  // Live Hike state
  const [panel, show] = useState<"rocks" | "finish" | "discard" | null>(null);
  const [recorded, setRecorded] = useState(false);
  const [offlineLive, setOfflineLive] = useState(false);
  const [hudExpanded, setHudExpanded] = useState(false);
  const [pendingRockPhoto, setPendingRockPhoto] = useState("");
  const [queuedRocks, setQueuedRocks] = useState<string[]>([]);
  const [result, saveResult] = useState<Outing>();

  const activeTrail = selected ?? trails[0];
  const hike = useHike(activeTrail, mode === "live", recorded);
  const transition = useRef(new Animated.Value(1)).current;
  const autoCenteredRef = useRef(Boolean(previewId));

  const reloadPacks = useCallback(async () => {
    const list = await listOfflinePacks();
    setPacks(list);
  }, []);

  useEffect(() => {
    void reloadPacks();
  }, [reloadPacks]);

  // Grab real user GPS once on open so map centers on user & trails sort by nearest
  const locateMe = useCallback(async (fly = false) => {
    let firstFix: Point | null = null;
    const applyCoord = (coord: Point, forceRecenter = false) => {
      setUserCoord(coord);
      if (fly || forceRecenter || !autoCenteredRef.current) {
        autoCenteredRef.current = true;
        setRecenterNonce((n) => n + 1);
      }
    };
    try {
      if (Platform.OS === "web") {
        if (typeof navigator !== "undefined" && navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (pos) => applyCoord([pos.coords.longitude, pos.coords.latitude]),
            () => {},
            { timeout: 6000 },
          );
        }
        return;
      }
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return;
      const last = await Location.getLastKnownPositionAsync();
      if (last) {
        firstFix = [last.coords.longitude, last.coords.latitude];
        applyCoord(firstFix);
      }
      const fresh = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const freshPt: Point = [fresh.coords.longitude, fresh.coords.latitude];
      const drifted = firstFix ? distance(firstFix, freshPt) > 0.05 : true;
      applyCoord(freshPt, drifted);
    } catch {
      // Location optional for browsing
    }
  }, []);

  useEffect(() => {
    void locateMe(false);
  }, [locateMe]);

  // Keep userCoord synced with live GPS during Live Hike
  useEffect(() => {
    if (hike.currentCoord) setUserCoord(hike.currentCoord);
  }, [hike.currentCoord]);

  // Fetch real live Open-Meteo weather whenever selected trail changes
  useEffect(() => {
    const target = selected ?? trails.find((r) => r.park_id === active.id) ?? trails[0];
    if (!target) return;
    let alive = true;
    setWeatherExpanded(false);
    void fetchTrailWeather(target.id, gpsRoute(target)[0]).then((w) => {
      if (alive) setWeather(w);
    });
    return () => {
      alive = false;
    };
  }, [selected, active.id, trails]);

  const distanceToTrailhead = useCallback(
    (tr: Trail): number | null => {
      if (!userCoord) return null;
      const head = gpsRoute(tr)[0];
      return head ? distance(userCoord, head) : null;
    },
    [userCoord],
  );

  const isPackDownloaded = useCallback(
    (tr: Trail) =>
      packs.some(
        (p) => p.trailId === tr.id || p.trailId === `park:${tr.park_id}`,
      ),
    [packs],
  );

  const claimedIds = useMemo(
    () => trails.filter((r) => claimed(r.id)).map((r) => r.id),
    [trails, claimed],
  );

  const filteredTrails = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = trails.filter((r) => {
      if (parkFilter !== "all" && r.park_id !== parkFilter) return false;
      if (!q) return true;
      const p = parkFor(r);
      return [r.name, p.name, p.region].join(" ").toLowerCase().includes(q);
    });
    return [...list].sort((a, b) => {
      const da = distanceToTrailhead(a);
      const db = distanceToTrailhead(b);
      if (da != null && db != null) return da - db;
      return 0;
    });
  }, [trails, parkFilter, query, distanceToTrailhead]);

  const selectTrailOnMap = useCallback(
    (id: string) => {
      const found = trails.find((r) => r.id === id);
      if (!found) return;
      select(found);
      choosePark(found.park_id);
      setDownloadError("");
      setMode("preview");
      setSnap("mid");
      setFitNonce((n) => n + 1);
    },
    [trails, choosePark],
  );

  function close() {
    if (mode === "live") {
      if (panel) show(null);
      else {
        hike.pause(true);
        show("discard");
      }
    } else if (mode === "kiosk" || mode === "complete") {
      back();
    } else {
      setMode("kiosk");
      setSnap("mid");
    }
  }

  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => listener.remove();
  });

  function startHike(isCustom: boolean) {
    setRecorded(isCustom);
    if (isCustom) {
      const customTrail: Trail = {
        ...activeTrail,
        id: "local-" + Date.now(),
        name: customName.trim() || "Personal Trail Recording",
        is_summit: false,
        expected_rocks: [
          ...new Set(trails.flatMap((r) => r.expected_rocks)),
        ].slice(0, 5),
      };
      select(customTrail);
    }
    setHudExpanded(false);
    transition.setValue(0);
    setMode("live");
    if (isCustom && userCoord) setRecenterNonce((n) => n + 1);
    else setFitNonce((n) => n + 1);
  }

  useEffect(() => {
    if (mode === "live") {
      Animated.timing(transition, {
        toValue: 1,
        duration: 240,
        useNativeDriver: Platform.OS !== "web",
      }).start();
    }
  }, [mode, transition]);

  async function handleDownloadTrail(tr: Trail) {
    if (downloadingKey) return;
    setDownloadError("");
    setDownloadingKey(tr.id);
    setDownloadPct(5);
    const res = await downloadTrailPack(tr, (pct) => setDownloadPct(pct));
    setDownloadingKey(null);
    if (res.error) setDownloadError(res.error);
    else await reloadPacks();
  }

  async function handleDownloadPark(parkId: string) {
    if (downloadingKey) return;
    const p = parks.find((x) => x.id === parkId);
    if (!p) return;
    setDownloadError("");
    setDownloadingKey(`park:${parkId}`);
    setDownloadPct(5);
    const parkTrails = trails.filter((r) => r.park_id === parkId);
    const res = await downloadParkPack(parkId, p.name, parkTrails, (pct) =>
      setDownloadPct(pct),
    );
    setDownloadingKey(null);
    if (res.error) setDownloadError(res.error);
    else await reloadPacks();
  }

  async function handleDeletePack(packKey: string) {
    await deleteOfflinePack(packKey);
    await reloadPacks();
  }

  function finishHike() {
    const t = activeTrail;
    const regionIdx =
      t.park_id === "cuyahoga" ? 2 : t.biome_id === "alpine_snow" ? 0 : 1;
    const entry: Outing = {
      trail: t,
      date: Date.now(),
      seconds: hike.seconds,
      miles: hike.miles,
      gain: hike.gain,
      rocks: hike.rocks,
      rockPhotos: hike.rockPhotos,
      recorded,
      simulation: isWebPreview,
      track: hike.track.length ? project(hike.track) : [],
      gpsTrack: hike.track.length ? hike.track : [],
      verification: isWebPreview
        ? undefined
        : {
            synced: false,
            gpsVerified: false,
            routeCoveragePct: 0,
            summitReached: false,
            pendingOffline: true,
          },
    };
    add(entry);
    void stopBackgroundTracking();

    if (!isWebPreview && !recorded && hike.track.length >= 2) {
      const queued = {
        localId: `hike-${entry.date}`,
        trailId: t.id,
        distanceMi: hike.miles,
        elevationGainFt: hike.gain,
        durationSec: hike.seconds,
        maxSpeedMph: hike.maxSpeedMph,
        track: hike.track,
        completedAt: entry.date,
      };
      void queueOfflineHike(queued)
        .then(() => refreshQueue())
        .then(() => syncAndVerifyHike(queued))
        .then((res) => {
          saveResult((prev) =>
            prev
              ? {
                  ...prev,
                  verification: {
                    synced: res.synced,
                    gpsVerified: res.gpsVerified,
                    routeCoveragePct: res.routeCoveragePct,
                    summitReached: res.summitReached,
                    pendingOffline: !res.synced,
                  },
                }
              : prev,
          );
          void refreshQueue();
        });
    }

    if (hike.rocks.length) {
      update((st) => {
        let next = st;
        hike.rocks.forEach((rockName, idx) => {
          const uri = hike.rockPhotos[rockName];
          if (offlineLive) {
            next = api.rockScans.queueOffline(next, {
              id: "hike-pending-" + entry.date + "-" + idx,
              trailId: t.id,
              region: regionIdx,
              photoUri: uri,
              capturedAt: entry.date + idx,
              location:
                t.park_id === "cuyahoga"
                  ? "41.2° N, 81.5° W"
                  : "34.3° N, 118.1° W",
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
              location:
                t.park_id === "cuyahoga"
                  ? "41.2° N, 81.5° W"
                  : "34.3° N, 118.1° W",
              region: regionIdx,
              photo_uri: uri,
              confidence: 96,
            });
          }
        });
        return next;
      });
    }

    saveResult(entry);
    setMode("complete");
  }

  if (mode === "complete" && result) {
    return <Completion entry={result} back={back} />;
  }

  const sheetHeight =
    snap === "peek"
      ? 148
      : snap === "mid"
        ? Math.min(365, Math.round(winHeight * 0.43))
        : Math.round(winHeight * 0.82);

  const cycleSnap = () =>
    setSnap((cur) =>
      cur === "peek" ? "mid" : cur === "mid" ? "expanded" : "peek",
    );

  const estMin = selected
    ? estimateHikeMinutes(selected.distance_mi, selected.elevation_gain_ft)
    : 0;
  const sunsetWarning =
    selected && weather
      ? checkSunsetWarning(weather.sunsetIso, estMin)
      : null;
  const selectedAwayMi = selected ? distanceToTrailhead(selected) : null;
  const selectedNotices = selected
    ? reports.filter((c) => c.trailId === selected.id)
    : [];

  const focusTrails = useMemo(() => {
    if (parkFilter !== "all") {
      return trails.filter((r) => r.park_id === parkFilter);
    }
    return trails.filter((r) => r.park_id === active.id);
  }, [parkFilter, trails, active.id]);

  return (
    <View style={{ flex: 1, backgroundColor: "#dce2d5" }}>
      {/* FULL-BLEED INTERACTIVE 2D MAP — ALWAYS SMOOTH DRAG & PINCH ZOOM */}
      <Topo
        trail={
          mode === "record" || (mode === "live" && recorded) ? null : selected
        }
        allTrails={mode === "live" ? undefined : trails}
        focusTrails={focusTrails}
        claimedIds={claimedIds}
        onSelectTrail={mode === "live" ? undefined : selectTrailOnMap}
        full
        interactive
        layer={layer}
        fraction={mode === "live" && !recorded ? hike.fraction : undefined}
        native={mode === "live" && (!isWebPreview || recorded)}
        track={mode === "live" ? hike.track : []}
        showUserLocation
        userCoord={userCoord}
        recenterNonce={recenterNonce}
        fitNonce={fitNonce}
        bottomInset={
          mode === "live"
            ? hudExpanded
              ? 400
              : 295
            : sheetHeight + 24
        }
      />

      {/* TOP FLOATING CONTROLS */}
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          top: 14,
          left: 14,
          right: 14,
          gap: 8,
          zIndex: 30,
        }}
      >
        <View style={[s.between, { alignItems: "flex-start" }]}>
          <Back on={close} />

          {mode === "live" ? (
            <Pressable
              onPress={hike.retry}
              style={[
                s.pill,
                {
                  flex: 1,
                  marginHorizontal: 8,
                  alignItems: "center",
                  backgroundColor: "#1a3326eb",
                  paddingVertical: 11,
                },
              ]}
            >
              <Text style={[s.small, { color: cream }]} numberOfLines={1}>
                ● {hike.paused ? "Paused" : hike.status} ·{" "}
                {hike.miles.toFixed(2)} mi
              </Text>
            </Pressable>
          ) : (
            weather && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setWeatherExpanded((v) => !v);
                  if (mode === "preview" && snap === "peek") setSnap("mid");
                }}
                style={[
                  s.pill,
                  s.row,
                  {
                    backgroundColor: "#1a3326e6",
                    paddingVertical: 9,
                    paddingHorizontal: 13,
                    gap: 6,
                  },
                ]}
              >
                <CloudSun size={15} color={gold} />
                <Text style={[s.small, { color: cream, fontSize: 12 }]}>
                  {weather.tempF}°F · {weather.summary}
                  {weather.sunsetLabel ? ` · ☀︎ ${weather.sunsetLabel}` : ""}
                </Text>
              </Pressable>
            )
          )}

          {/* RIGHT MAP BUTTON STACK: LAYERS, MY LOCATION, OFFLINE */}
          <View style={{ gap: 8, alignItems: "center" }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Switch map layer"
              onPress={() =>
                setLayer((l) => (l === "topo" ? "satellite" : "topo"))
              }
              style={{
                backgroundColor: layer === "satellite" ? gold : "#f5f0e6f2",
                width: 42,
                height: 42,
                borderRadius: 21,
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 3px 10px #0003",
              }}
            >
              <Layers size={19} color={pine} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Center on my location"
              onPress={() => {
                if (snap === "expanded") setSnap("mid");
                if (userCoord) setRecenterNonce((n) => n + 1);
                void locateMe(true);
              }}
              style={{
                backgroundColor: "#f5f0e6f2",
                width: 42,
                height: 42,
                borderRadius: 21,
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 3px 10px #0003",
              }}
            >
              <LocateFixed size={19} color={pine} />
            </Pressable>

            {mode !== "live" ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Offline maps"
                onPress={() => {
                  setMode((m) => (m === "offline" ? "kiosk" : "offline"));
                  setSnap("mid");
                }}
                style={{
                  backgroundColor:
                    mode === "offline" ? pine : "#f5f0e6f2",
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 3px 10px #0003",
                }}
              >
                <WifiOff
                  size={18}
                  color={mode === "offline" ? cream : pine}
                />
                {packs.length > 0 && (
                  <View
                    style={{
                      position: "absolute",
                      top: -2,
                      right: -2,
                      backgroundColor: gold,
                      borderRadius: 9,
                      minWidth: 18,
                      height: 18,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 10, color: pine, fontWeight: "700" }}>
                      {packs.length}
                    </Text>
                  </View>
                )}
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Toggle offline mode"
                onPress={() => setOfflineLive((v) => !v)}
                style={{
                  backgroundColor: offlineLive ? sienna : "#1a3326e6",
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 3px 10px #0003",
                }}
              >
                <WifiOff size={18} color={cream} />
              </Pressable>
            )}
          </View>
        </View>

        {/* EXPANDABLE WEATHER FORECAST POPOVER */}
        {weatherExpanded && weather && mode !== "live" && (
          <View
            style={[
              s.box,
              {
                backgroundColor: "#f5f0e6fa",
                borderColor: "#1a332626",
                marginRight: 52,
              },
            ]}
          >
            <View style={s.between}>
              <Text style={s.label}>
                {selected ? title(selected) : "Trailhead"} Forecast
              </Text>
              <Text style={s.small}>
                Wind {weather.windMph} mph
                {weather.cached ? " · Cached offline" : " · Live"}
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10 }}
            >
              {weather.hourly.map((h) => (
                <View
                  key={h.timeIso}
                  style={{
                    backgroundColor: "#fffcf5",
                    borderRadius: 12,
                    paddingVertical: 8,
                    paddingHorizontal: 10,
                    alignItems: "center",
                    gap: 3,
                    borderWidth: 1,
                    borderColor: "#1a332614",
                  }}
                >
                  <Text style={[s.small, { fontSize: 10 }]}>{h.hourLabel}</Text>
                  <Text style={[s.stat, { fontSize: 14 }]}>{h.tempF}°</Text>
                  <Text style={[s.small, { fontSize: 10 }]}>
                    {h.precipPct}% rain
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* LIVE HIKE ROCKS CHECKLIST + REAL OFF-TRAIL ALERT */}
        {mode === "live" && (
          <View style={{ alignItems: "center", gap: 6 }}>
            <View
              style={[
                s.pill,
                {
                  backgroundColor: "#f5f0e6f2",
                  borderWidth: 1,
                  borderColor: "#1a33261f",
                },
              ]}
            >
              <Text style={[s.small, { color: pine }]}>
                Rocks:{" "}
                {hike.rocks.length
                  ? `${hike.rocks[0]} ✓`
                  : activeTrail.expected_rocks[0] ?? "Scout"}{" "}
                · {hike.rocks.length}/
                {Math.max(1, activeTrail.expected_rocks.length)}
                {queuedRocks.length ? ` (${queuedRocks.length} queued)` : ""}
              </Text>
            </View>

            {hike.isOffTrail && hike.offTrailFt !== null && (
              <View
                style={[
                  s.pill,
                  s.row,
                  {
                    backgroundColor: sienna,
                    paddingVertical: 8,
                    paddingHorizontal: 14,
                    gap: 6,
                  },
                ]}
              >
                <TriangleAlert size={15} color={cream} />
                <Text style={[s.label, { color: cream, fontSize: 13 }]}>
                  Off Trail · {hike.offTrailFt.toLocaleString()} ft from route
                </Text>
              </View>
            )}
          </View>
        )}
      </View>

      {/* LIVE HIKE FLOATING HUD CARD */}
      {mode === "live" ? (
        <Animated.View
          style={{
            position: "absolute",
            bottom: 14,
            left: 14,
            right: 14,
            zIndex: 20,
            borderRadius: 24,
            backgroundColor: "#f5f0e6f7",
            padding: 16,
            gap: 11,
            opacity: transition,
            boxShadow: "0 10px 30px #0b1c1438",
          }}
        >
          <Pressable
            onPress={() => setHudExpanded((v) => !v)}
            style={s.between}
          >
            <Text style={s.kicker}>
              {recorded
                ? "PERSONAL RECORDING"
                : "TRAILCLAIM • " + title(activeTrail).toUpperCase()}
            </Text>
            <View style={[s.row, { gap: 4 }]}>
              <Text style={[s.small, { fontSize: 11 }]}>
                {hudExpanded ? "Hide climb" : "Climb"}
              </Text>
              {hudExpanded ? (
                <ChevronDown size={15} color={pine} />
              ) : (
                <ChevronUp size={15} color={pine} />
              )}
            </View>
          </Pressable>

          <Stats
            items={[
              ["DISTANCE", hike.miles.toFixed(2) + " mi"],
              ["ELEVATION", "+" + hike.gain + " ft"],
              ["TIME", elapsed(hike.seconds)],
              recorded
                ? ["GPS PTS", String(hike.track.length)]
                : ["COMPLETED", Math.round(hike.fraction * 100) + "%"],
            ]}
          />

          {hudExpanded && !recorded && (
            <View style={[s.box, { padding: 10 }]}>
              <View style={s.between}>
                <Text style={s.small}>Live elevation progress</Text>
                <Text style={s.small}>
                  {activeTrail.distance_mi.toFixed(1)} mi · +
                  {activeTrail.elevation_gain_ft.toLocaleString()} ft
                </Text>
              </View>
              <Profile trail={activeTrail} progress={hike.fraction} />
            </View>
          )}

          {isWebPreview && (
            <View
              style={[
                s.box,
                { backgroundColor: "#fff8e8", borderColor: gold, padding: 10 },
              ]}
            >
              <Text style={s.small}>
                Live pocket GPS runs on the iPhone TestFlight app. Web preview
                is map & route inspection only.
              </Text>
            </View>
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
            name="Finish Hike"
            color={gold}
            on={() => {
              hike.pause(true);
              show("finish");
            }}
          />
        </Animated.View>
      ) : (
        /* APPLE MAPS-STYLE 3-POSITION DRAGGABLE / SNAPPABLE BOTTOM SHEET */
        <View
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 20,
            height: sheetHeight,
            backgroundColor: cream,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            boxShadow: "0 -8px 28px #0b1c142e",
            overflow: "hidden",
          }}
        >
          {/* Sheet Grabber + Snap Control */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Resize trail sheet"
            onPress={cycleSnap}
            style={{
              paddingTop: 10,
              paddingBottom: 8,
              paddingHorizontal: 20,
              alignItems: "center",
              borderBottomWidth: 1,
              borderColor: "#1a332612",
            }}
          >
            <View
              style={{
                width: 44,
                height: 4,
                borderRadius: 4,
                backgroundColor: "#b8bca9",
                marginBottom: 6,
              }}
            />
            <View style={[s.between, { width: "100%" }]}>
              <Text style={s.kicker}>
                {mode === "offline"
                  ? `OFFLINE MAPS · ${packs.length} SAVED`
                  : mode === "record"
                    ? "RECORD PERSONAL TRAIL"
                    : mode === "preview" && selected
                      ? parkFor(selected).name.toUpperCase()
                      : `TRAILHEAD · ${filteredTrails.length} TRAILS`}
              </Text>
              <Text style={[s.small, { fontSize: 11, color: pine }]}>
                {snap === "peek"
                  ? "Expand ▲"
                  : snap === "mid"
                    ? "Full ▲"
                    : "Map ▼"}
              </Text>
            </View>
          </Pressable>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 18, paddingBottom: 34, gap: 13 }}
          >
            {mode === "offline" ? (
              <>
                <Text style={s.title}>Offline Maps</Text>
                <Text style={s.small}>
                  Download trail or park maps while on Wi-Fi so USGS topo tiles
                  work in Airplane Mode with zero cell service.
                </Text>
                {!!downloadError && (
                  <Text style={[s.small, { color: sienna }]}>
                    {downloadError}
                  </Text>
                )}

                <View style={s.box}>
                  <Text style={s.label}>Download Whole Park</Text>
                  {parks.map((p) => {
                    const key = `park:${p.id}`;
                    const hasPark = packs.some((x) => x.trailId === key);
                    const busy = downloadingKey === key;
                    return (
                      <Button
                        key={p.id}
                        name={
                          busy
                            ? `Downloading ${p.name}… ${downloadPct}%`
                            : hasPark
                              ? `${p.name} Offline Ready`
                              : `Download ${p.name}`
                        }
                        icon={
                          hasPark ? (
                            <Check size={16} color={pine} />
                          ) : (
                            <Download size={16} color={pine} />
                          )
                        }
                        color={hasPark ? "#e8e4d8" : gold}
                        disabled={Boolean(downloadingKey) || hasPark}
                        on={() => void handleDownloadPark(p.id)}
                      />
                    );
                  })}
                </View>

                <Text style={s.sub}>Saved on Device ({packs.length})</Text>
                {!packs.length ? (
                  <Text style={s.small}>
                    No offline maps saved yet. Tap any trail or download a whole
                    park above.
                  </Text>
                ) : (
                  packs.map((p) => (
                    <View key={p.trailId} style={[s.box, s.between]}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={s.label}>{p.name}</Text>
                        <Text style={s.small}>
                          {p.packSizeMb.toFixed(1)} MB · Saved{" "}
                          {new Date(p.downloadedAt).toLocaleDateString()}
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${p.name}`}
                        onPress={() => void handleDeletePack(p.trailId)}
                        style={{
                          padding: 10,
                          borderRadius: 12,
                          backgroundColor: "#f3e3db",
                        }}
                      >
                        <Trash2 size={16} color={sienna} />
                      </Pressable>
                    </View>
                  ))
                )}
              </>
            ) : mode === "record" ? (
              <>
                <Text style={s.title}>Record New Trail</Text>
                <Text style={s.small}>
                  Record any hike or neighborhood walk anywhere with live GPS.
                  Completed walks light up Claim Gold in your personal
                  Territory.
                </Text>
                <TextInput
                  value={customName}
                  onChangeText={setCustomName}
                  maxLength={48}
                  accessibilityLabel="Trail name"
                  style={[s.box, s.label, { padding: 14 }]}
                  placeholder="Name your walk (e.g. Morning Loop)"
                  placeholderTextColor="#606e61"
                />
                <Button
                  name="Start Recording"
                  icon={<Navigation size={18} color={pine} />}
                  color={gold}
                  on={() => startHike(true)}
                />
              </>
            ) : mode === "preview" && selected ? (
              <>
                <View style={s.between}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.title}>{title(selected)}</Text>
                    <Text style={s.small}>
                      {parkFor(selected).name}
                      {selectedAwayMi != null
                        ? ` · ${formatAway(selectedAwayMi)}`
                        : ""}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      select(null);
                      setMode("kiosk");
                      setSnap("mid");
                    }}
                    style={[s.pill, { backgroundColor: "#e8e3d6" }]}
                  >
                    <Text style={[s.small, { color: pine }]}>All Trails</Text>
                  </Pressable>
                </View>

                <Stats
                  items={[
                    ["Distance", selected.distance_mi.toFixed(1) + " mi"],
                    ["Elev Gain", "+" + selected.elevation_gain_ft + " ft"],
                    [
                      "Est. Time",
                      `${Math.floor(estMin / 60)}h ${estMin % 60}m`,
                    ],
                    ["Level", selected.difficulty],
                  ]}
                />

                {sunsetWarning && (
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
                      {sunsetWarning}
                    </Text>
                  </View>
                )}

                {/* SMART PRIMARY ACTIONS: DIRECTIONS + START HIKE */}
                {selectedAwayMi != null && selectedAwayMi > 0.5 ? (
                  <View style={s.row}>
                    <Button
                      name="Directions"
                      icon={<Compass size={17} color={pine} />}
                      color={gold}
                      style={{ flex: 1 }}
                      on={() => openDirections(selected)}
                    />
                    <Button
                      name="Start Hike"
                      icon={<Navigation size={17} color={cream} />}
                      color={pine}
                      style={{ flex: 1 }}
                      on={() => startHike(false)}
                    />
                  </View>
                ) : (
                  <View style={s.row}>
                    <Button
                      name={"Start " + title(selected)}
                      icon={<Navigation size={17} color={pine} />}
                      color={gold}
                      style={{ flex: 1 }}
                      on={() => startHike(false)}
                    />
                    <Button
                      name="Directions"
                      color={cream}
                      style={{
                        borderWidth: 1,
                        borderColor: "#1a33262e",
                        paddingHorizontal: 14,
                      }}
                      on={() => openDirections(selected)}
                    />
                  </View>
                )}

                {/* REAL OFFLINE MAP DOWNLOAD WITH 0-100% PROGRESS */}
                <Button
                  name={
                    downloadingKey === selected.id
                      ? `Downloading Offline Map… ${downloadPct}%`
                      : isPackDownloaded(selected)
                        ? "Offline Map Ready (Tap to Manage)"
                        : "Download Offline Map"
                  }
                  icon={
                    isPackDownloaded(selected) ? (
                      <Check size={16} color={pine} />
                    ) : (
                      <Download size={16} color={pine} />
                    )
                  }
                  color={isPackDownloaded(selected) ? "#e8e4d8" : cream}
                  disabled={Boolean(downloadingKey)}
                  style={{ borderWidth: 1, borderColor: "#1a33262e" }}
                  on={() =>
                    isPackDownloaded(selected)
                      ? setMode("offline")
                      : void handleDownloadTrail(selected)
                  }
                />
                {!!downloadError && (
                  <Text style={[s.small, { color: sienna }]}>
                    {downloadError}
                  </Text>
                )}

                <View style={s.box}>
                  <View style={s.between}>
                    <Text style={s.label}>Elevation profile</Text>
                    <Text style={s.small}>
                      {selected.is_summit ? "Summit Climb" : "Trail Profile"}
                    </Text>
                  </View>
                  <Profile trail={selected} />
                </View>

                <View
                  style={[
                    s.row,
                    {
                      backgroundColor: "#fff8e8",
                      borderRadius: 12,
                      padding: 11,
                      borderWidth: 1,
                      borderColor: "#d4a02455",
                    },
                  ]}
                >
                  <TriangleAlert size={16} color={sienna} />
                  <Text style={[s.small, { flex: 1 }]}>
                    {selectedNotices[0]?.note ?? selected.condition_note}
                  </Text>
                </View>

                <View style={s.box}>
                  <Text style={s.sub}>Rocks Found Here</Text>
                  <Rocks names={selected.expected_rocks} />
                </View>
              </>
            ) : (
              /* EXPLORE / NEAREST TRAILS LIST */
              <>
                <View style={[s.box, s.row, { paddingVertical: 8 }]}>
                  <Search size={17} color={pine} />
                  <TextInput
                    accessibilityLabel="Search parks or trails"
                    value={query}
                    onChangeText={setQuery}
                    style={[s.label, { flex: 1, paddingVertical: 4 }]}
                    placeholder="Search trails or parks..."
                    placeholderTextColor="#616d64"
                  />
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {[
                    { id: "all", label: "Nearest" },
                    ...parks.map((p) => ({
                      id: p.id,
                      label:
                        p.id === "angeles"
                          ? `Angeles NF (${percent(p.id)}%)`
                          : `Cuyahoga (${percent(p.id)}%)`,
                    })),
                  ].map((chip) => {
                    const on = parkFilter === chip.id;
                    return (
                      <Pressable
                        key={chip.id}
                        accessibilityRole="button"
                        onPress={() => {
                          setParkFilter(chip.id);
                          select(null);
                          if (chip.id !== "all") {
                            choosePark(chip.id);
                          }
                          setFitNonce((n) => n + 1);
                        }}
                        style={[
                          s.pill,
                          {
                            backgroundColor: on ? pine : "#e8e3d6",
                            paddingVertical: 7,
                            paddingHorizontal: 13,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            s.small,
                            { color: on ? cream : pine, fontSize: 12 },
                          ]}
                        >
                          {chip.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View>
                  {filteredTrails.map((r) => (
                    <TrailRow
                      key={r.id}
                      trail={r}
                      done={claimed(r.id)}
                      awayMi={distanceToTrailhead(r)}
                      offlineReady={isPackDownloaded(r)}
                      on={() => selectTrailOnMap(r.id)}
                    />
                  ))}
                  {!filteredTrails.length && (
                    <Text style={s.small}>
                      No matching trails. Try “Echo”, “Eaton”, or “Ledges”.
                    </Text>
                  )}
                </View>

                <View style={s.row}>
                  <Button
                    name="+ Record New Trail"
                    style={{ flex: 1 }}
                    on={() => {
                      setCustomName("");
                      setMode("record");
                      setSnap("mid");
                    }}
                  />
                  <Button
                    name="Offline Maps"
                    color={cream}
                    style={{
                      borderWidth: 1,
                      borderColor: "#1a33262e",
                      paddingHorizontal: 14,
                    }}
                    on={() => {
                      setMode("offline");
                      setSnap("mid");
                    }}
                  />
                </View>
              </>
            )}
          </ScrollView>
        </View>
      )}

      {/* LIVE HIKE MODALS: SCAN ROCK / FINISH / DISCARD */}
      {mode === "live" && panel && (
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "#09181188", justifyContent: "flex-end", zIndex: 40 },
          ]}
        >
          <View style={[s.sheet, { maxHeight: "88%" }]}>
            <ScrollView contentContainerStyle={{ gap: 13 }}>
              {panel === "rocks" ? (
                <>
                  <Text style={s.kicker}>FIELD GUIDE / PHOTO LOG</Text>
                  <Text style={s.title}>Scan Rock</Text>
                  <Text style={s.small}>
                    Take a rock photo and log your sighting. Leave rocks in
                    place.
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
                        Offline Mode: Photo saves locally and auto-scans once
                        back in service.
                      </Text>
                    </View>
                  )}
                  {activeTrail.expected_rocks.map((n) => (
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
                        size={56}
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
                      ? "Discard this hike?"
                      : "Finish your hike?"}
                  </Text>
                  <Text style={s.small}>
                    {panel === "discard"
                      ? "This recording and its observations will be discarded."
                      : hike.miles <= 0 && !isWebPreview
                        ? "Walk a short distance so GPS records movement before saving."
                        : "Save this hike to your Territory and verify against PostGIS."}
                  </Text>
                  <Button
                    disabled={panel === "finish" && hike.miles <= 0 && !isWebPreview}
                    name={panel === "discard" ? "Discard hike" : "Save hike"}
                    color={panel === "discard" ? sienna : gold}
                    on={
                      panel === "discard"
                        ? () => {
                            void stopBackgroundTracking();
                            show(null);
                            select(null);
                            setMode("kiosk");
                            setSnap("mid");
                          }
                        : finishHike
                    }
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
