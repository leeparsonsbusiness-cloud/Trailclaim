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
  PanResponder,
  Platform,
  StyleSheet,
  Linking,
  useWindowDimensions,
} from "react-native";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import Search from "lucide-react-native/icons/search";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import ChevronUp from "lucide-react-native/icons/chevron-up";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import CloudSun from "lucide-react-native/icons/cloud-sun";
import Moon from "lucide-react-native/icons/moon";
import Sunrise from "lucide-react-native/icons/sunrise";
import Sunset from "lucide-react-native/icons/sunset";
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
import Bookmark from "lucide-react-native/icons/bookmark";
import Send from "lucide-react-native/icons/send";
import MapIcon from "lucide-react-native/icons/map";
import Plus from "lucide-react-native/icons/plus";
import X from "lucide-react-native/icons/x";

import type { Biome } from "../data/biomes";
import type {
  ParkCluster,
  RockHuntItem,
  Trail,
  TrailCondition,
} from "../types/schema";
import { pine, cream, sienna, gold, serif, ui, mono } from "../theme/tokens";
import { useTrailclaimStore } from "../data/Journal";
import { useAuth } from "../services/supabase/AuthContext";
import { useHike, isWebPreview } from "../data/useHike";
import { elapsed, title, distance, gpsRoute, type Point } from "../data/hikes";
import {
  s,
  Button,
  Back,
  Mineral,
  Stats,
  formatGain,
  formatDifficulty,
  shortParkName,
} from "../components/Field";
import { Topo, Profile } from "../components/Topo";
import { Scene } from "../components/Scene";
import { Completion, type CompletedOuting } from "./Completion";
import {
  deleteOfflinePack,
  downloadParkPack,
  downloadTrailPack,
  listOfflinePacks,
  queueOfflineHike,
  syncAndVerifyHike,
  type OfflineTrailPack,
} from "../services/offline/trailPacks";
import {
  enrichTrailOnDemand,
  enqueueOfflineRockScan,
  fetchLiveGeologyForPoint,
  fetchTrailConditions,
  fetchTrailDetail,
  fetchTrailsInViewport,
  identifyRockWithAi,
  postTrailCondition,
  saveRockSpecimen,
  sendDirectMessage,
} from "../services/supabase/dataService";
import { stopBackgroundTracking } from "../services/gps/backgroundTracker";
import {
  checkAirQualityWarning,
  checkSunsetWarning,
  estimateHikeMinutes,
  fetchTrailWeather,
  formatLocationClock,
  type TrailWeather,
} from "../services/weather/openMeteo";
import {
  MAP_LAYER_LABELS,
  MAP_LAYER_ORDER,
  type MapLayerKind,
} from "../services/offline/mapStyle";
import { playSfx } from "../services/audio/soundscape";

type Mode =
  | "kiosk_board"
  | "map"
  | "preview"
  | "record"
  | "live"
  | "complete"
  | "offline";
type SheetSnap = "peek" | "mid" | "expanded";
type DiffFilter = "all" | "saved" | "easy" | "moderate" | "hard";

const FALLBACK_TRAIL: Trail = {
  id: "echo",
  park_id: "angeles",
  park_name: "Angeles National Forest",
  name: "Echo Mountain via Sam Merrill Trail",
  distance_mi: 5.3,
  elevation_gain_ft: 1400,
  biome_id: "high_sierra",
  is_summit: true,
  is_signature_10: true,
  difficulty: "moderate",
  condition_note: "Check recent hiker reports.",
  expected_rocks: ["Granite", "Anorthosite", "Gabbro", "Milky Quartz"],
  head_lng: -118.1312,
  head_lat: 34.2028,
};

function formatAway(miles: number | null): string | null {
  if (miles == null || !Number.isFinite(miles)) return null;
  if (miles < 0.5) return "At trailhead";
  if (miles < 10) return `${miles.toFixed(1)} mi away`;
  return `${Math.round(miles)} mi away`;
}

function openDirections(trail: Trail) {
  const [lng, lat] =
    trail.head_lng != null && trail.head_lat != null
      ? [trail.head_lng, trail.head_lat]
      : gpsRoute(trail)[0];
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
  saved,
  awayMi,
  offlineReady,
}: {
  trail: Trail;
  on: () => void;
  done: boolean;
  saved: boolean;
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
      <View style={{ flex: 1, gap: 3 }}>
        <View style={[s.row, { gap: 6 }]}>
          <Text style={[s.label, { flexShrink: 1 }]} numberOfLines={1}>
            {title(trail)}
          </Text>
          {trail.is_signature_10 && (
            <View
              style={{
                backgroundColor: "#f0e5c8",
                paddingHorizontal: 6,
                paddingVertical: 1,
                borderRadius: 8,
              }}
            >
              <Text style={[s.kicker, { color: pine, fontSize: 8.5 }]}>
                CROWN
              </Text>
            </View>
          )}
          {done && (
            <View
              style={{
                backgroundColor: gold,
                paddingHorizontal: 6,
                paddingVertical: 1,
                borderRadius: 8,
              }}
            >
              <Text style={[s.kicker, { color: pine, fontSize: 8.5 }]}>
                CLAIMED ✓
              </Text>
            </View>
          )}
          {saved && <Bookmark size={13} color={sienna} fill={sienna} />}
        </View>
        <Text style={s.small}>
          {trail.distance_mi.toFixed(1)} mi · ↑{" "}
          {trail.elevation_gain_ft.toLocaleString()} ft ·{" "}
          {formatDifficulty(trail.difficulty)}
          {trail.park_name ? ` · ${shortParkName(trail.park_name)}` : ""}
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
  // === ALL REACT HOOKS STRICTLY AT TOP (ZERO HOOKS AFTER ANY RETURN) ===
  const { height: winHeight } = useWindowDimensions();
  const { user, profile, refreshQueue } = useAuth();
  const {
    parks,
    activePark,
    chooseActivePark,
    signatureTrails,
    claimedTrailIds,
    isClaimed,
    savedTrailIds,
    toggleBookmark,
    friendships,
    livingBiome,
    atmosphere,
    daylight,
    liveWeather: parkWeather,
    refreshAll,
    addLocalHikeOptimistic,
  } = useTrailclaimStore();

  const [mode, setMode] = useState<Mode>(previewId ? "preview" : "kiosk_board");
  const [snap, setSnap] = useState<SheetSnap>("mid");
  const [kioskParkPicker, setKioskParkPicker] = useState(false);
  const [mapTrails, setMapTrails] = useState<Trail[]>(signatureTrails);
  const [selected, setSelected] = useState<Trail | null>(null);
  const [parkFilter, setParkFilter] = useState<string>(activePark.park_id);
  const [diffFilter, setDiffFilter] = useState<DiffFilter>("all");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customRockHunt, setCustomRockHunt] = useState<RockHuntItem[]>([]);
  const [layer, setLayer] = useState<MapLayerKind>("topo");
  const [userCoord, setUserCoord] = useState<Point | null>(null);
  const [recenterNonce, setRecenterNonce] = useState(0);
  const [fitNonce, setFitNonce] = useState(previewId ? 1 : 0);
  const [flyTarget, setFlyTarget] = useState<{
    lng: number;
    lat: number;
    zoom: number;
    nonce: number;
  } | null>(null);

  // Live Open-Meteo trailhead weather + AQI/UV
  const [weather, setWeather] = useState<TrailWeather | null>(parkWeather);
  const [weatherExpanded, setWeatherExpanded] = useState(false);

  // Real trail conditions + report form
  const [conditions, setConditions] = useState<TrailCondition[]>([]);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportText, setReportText] = useState("");
  const [reportBusy, setReportBusy] = useState(false);

  // Real offline packs
  const [packs, setPacks] = useState<OfflineTrailPack[]>([]);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadPct, setDownloadPct] = useState(0);
  const [downloadError, setDownloadError] = useState("");

  // 1-tap Share Trail to Friend modal
  const [shareOpen, setShareOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState("");

  // Live Hike state + real AI Rock Scanner during hike
  const [panel, showPanel] = useState<"rocks" | "finish" | "discard" | null>(null);
  const [recorded, setRecorded] = useState(false);
  const [hudExpanded, setHudExpanded] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanNotice, setScanNotice] = useState("");
  const [result, saveResult] = useState<CompletedOuting | null>(null);

  const activeTrail = selected ?? mapTrails[0] ?? signatureTrails[0] ?? FALLBACK_TRAIL;
  const hike = useHike(activeTrail, mode === "live", recorded);
  const transition = useRef(new Animated.Value(1)).current;
  const autoCenteredRef = useRef(Boolean(previewId));

  // True touch/drag sheet handle gesture (swipe up/down between peek, mid, expanded)
  const sheetDrag = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderRelease: (_, g) => {
          if (g.dy < -24) {
            playSfx("tap");
            setSnap((cur) => (cur === "peek" ? "mid" : "expanded"));
          } else if (g.dy > 24) {
            playSfx("tap");
            setSnap((cur) => (cur === "expanded" ? "mid" : "peek"));
          }
        },
      }),
    [],
  );

  // Keep parkFilter aligned with activePark when browsing Kiosk
  useEffect(() => {
    if (mode === "kiosk_board") {
      setParkFilter(activePark.park_id);
    }
  }, [activePark.park_id, mode]);

  const reloadPacks = useCallback(async () => {
    const list = await listOfflinePacks();
    setPacks(list);
  }, []);

  useEffect(() => {
    void reloadPacks();
  }, [reloadPacks]);

  // Keep mapTrails hydrated when signatureTrails first arrive
  useEffect(() => {
    if (signatureTrails.length && mapTrails.length === 0) {
      setMapTrails(signatureTrails);
    }
  }, [signatureTrails, mapTrails.length]);

  // Open specific trail directly if previewId passed from Trails / Campfire / Chat
  useEffect(() => {
    if (!previewId) return;
    let alive = true;
    void fetchTrailDetail(previewId).then((detail) => {
      if (!alive || !detail) return;
      setSelected(detail);
      setMode("preview");
      setSnap("mid");
      setFitNonce((n) => n + 1);
      if (!detail.rock_hunt?.length || (detail.elevation_profile?.length ?? 0) < 12) {
        void enrichTrailOnDemand(detail.id).then((enr) => {
          if (!alive || !enr) return;
          setSelected((prev) =>
            prev && prev.id === detail.id
              ? {
                  ...prev,
                  geology_unit: enr.geology_unit ?? prev.geology_unit,
                  geology_age: enr.geology_age ?? prev.geology_age,
                  rock_hunt: enr.rock_hunt?.length ? enr.rock_hunt : prev.rock_hunt,
                  expected_rocks: enr.rock_hunt?.length
                    ? enr.rock_hunt.map((r) => r.name)
                    : prev.expected_rocks,
                  elevation_profile: enr.elevation_profile?.length
                    ? enr.elevation_profile
                    : prev.elevation_profile,
                  elevation_gain_ft: enr.elevation_gain_ft ?? prev.elevation_gain_ft,
                  summit_elevation_ft:
                    enr.summit_elevation_ft ?? prev.summit_elevation_ft,
                }
              : prev,
          );
        });
      }
    });
    return () => {
      alive = false;
    };
  }, [previewId]);

  // Grab live user GPS once on open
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
      // Optional for browsing
    }
  }, []);

  useEffect(() => {
    void locateMe(false);
  }, [locateMe]);

  useEffect(() => {
    if (hike.currentCoord) setUserCoord(hike.currentCoord);
  }, [hike.currentCoord]);

  // Fetch real weather + AQI/UV:
  // - When previewing/hiking a specific trail -> that trailhead's exact coordinates
  // - When browsing the map/kiosk -> user's live GPS location (falling back to active park if GPS unavailable)
  const useTrailWeather = Boolean(
    selected &&
      (mode === "preview" || mode === "live") &&
      selected.head_lng != null &&
      selected.head_lat != null,
  );
  const weatherSourceLabel = useTrailWeather
    ? title(selected!)
    : userCoord
      ? "Your Location"
      : shortParkName(activePark.name);

  const lastWeatherKeyRef = useRef<string>("");

  useEffect(() => {
    const coord: Point = useTrailWeather
      ? [selected!.head_lng!, selected!.head_lat!]
      : userCoord
        ? userCoord
        : [activePark.center_lng, activePark.center_lat];
    const key = useTrailWeather
      ? `trail:${selected!.id}`
      : userCoord
        ? `gps:${userCoord[1].toFixed(2)},${userCoord[0].toFixed(2)}`
        : `park:${activePark.park_id}`;
    let alive = true;
    setWeatherExpanded(false);
    if (lastWeatherKeyRef.current && lastWeatherKeyRef.current !== key) {
      setWeather(null);
    }
    lastWeatherKeyRef.current = key;
    void fetchTrailWeather(key, coord).then((w) => {
      if (alive && w) setWeather(w);
    });
    return () => {
      alive = false;
    };
  }, [
    useTrailWeather,
    selected?.id,
    selected?.head_lng,
    selected?.head_lat,
    userCoord?.[0],
    userCoord?.[1],
    activePark.park_id,
    activePark.center_lng,
    activePark.center_lat,
  ]);

  // Load real hiker trail conditions when previewing a trail
  useEffect(() => {
    if (!selected) {
      setConditions([]);
      return;
    }
    let alive = true;
    void fetchTrailConditions(selected.id).then((rows) => {
      if (alive) setConditions(rows);
    });
    return () => {
      alive = false;
    };
  }, [selected?.id]);

  // Unified fuzzy search across ALL 675 trails (trails, parks, cities, typos!)
  // When user types a search term, always search globally across all parks!
  useEffect(() => {
    const q = query.trim();
    const timer = setTimeout(() => {
      setSearching(true);
      void fetchTrailsInViewport({
        search: q,
        parkId: q ? "" : parkFilter === "all" ? "" : parkFilter,
        difficulty:
          diffFilter === "easy" || diffFilter === "moderate" || diffFilter === "hard"
            ? diffFilter
            : "",
        limit: 50,
      }).then((rows) => {
        setSearching(false);
        setMapTrails(rows);
        if (q && rows.length && rows[0].head_lng != null && rows[0].head_lat != null) {
          setFlyTarget({
            lng: rows[0].head_lng,
            lat: rows[0].head_lat,
            zoom: 11.5,
            nonce: Date.now(),
          });
        }
      });
    }, q ? 240 : 60);
    return () => clearTimeout(timer);
  }, [query, parkFilter, diffFilter]);

  // Quietly auto-load nearby trails when user pans/zooms map (0.3s debounced inside Topo)
  const handleRegionChange = useCallback(
    (bounds: [number, number, number, number], zoom: number) => {
      if (mode !== "map" || query.trim() || zoom < 9.4) return;
      void fetchTrailsInViewport({
        bounds,
        parkId: parkFilter === "all" ? "" : parkFilter,
        difficulty:
          diffFilter === "easy" || diffFilter === "moderate" || diffFilter === "hard"
            ? diffFilter
            : "",
        limit: 45,
      }).then((rows) => {
        if (rows.length) setMapTrails(rows);
      });
    },
    [mode, query, parkFilter, diffFilter],
  );

  const distanceToTrailhead = useCallback(
    (tr: Trail): number | null => {
      if (!userCoord) return null;
      const head: Point =
        tr.head_lng != null && tr.head_lat != null
          ? [tr.head_lng, tr.head_lat]
          : gpsRoute(tr)[0];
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

  const displayedTrails = useMemo(() => {
    let list = mapTrails.length ? mapTrails : signatureTrails;
    if (diffFilter === "saved") {
      list = list.filter((t) => savedTrailIds.includes(t.id));
    }
    return [...list].sort((a, b) => {
      const da = distanceToTrailhead(a);
      const db = distanceToTrailhead(b);
      if (da != null && db != null) return da - db;
      return (b.is_signature_10 ? 1 : 0) - (a.is_signature_10 ? 1 : 0);
    });
  }, [mapTrails, signatureTrails, diffFilter, savedTrailIds, distanceToTrailhead]);

  const kioskTrails = useMemo(() => {
    const inPark = signatureTrails.filter((t) => t.park_id === activePark.park_id);
    const base = inPark.length ? inPark : signatureTrails;
    return [...base]
      .sort((a, b) => {
        const da = distanceToTrailhead(a);
        const db = distanceToTrailhead(b);
        if (da != null && db != null) return da - db;
        return (b.is_signature_10 ? 1 : 0) - (a.is_signature_10 ? 1 : 0);
      })
      .slice(0, 3);
  }, [signatureTrails, activePark.park_id, distanceToTrailhead]);

  const focusTrails = useMemo(() => {
    if (parkFilter !== "all") {
      return displayedTrails.filter((r) => r.park_id === parkFilter);
    }
    return displayedTrails;
  }, [parkFilter, displayedTrails]);

  const acceptedFriends = useMemo(
    () => friendships.filter((f) => f.status === "accepted"),
    [friendships],
  );

  const selectTrailOnMap = useCallback(
    async (id: string) => {
      playSfx("tap");
      const localFound =
        mapTrails.find((r) => r.id === id) ??
        signatureTrails.find((r) => r.id === id) ??
        null;
      if (localFound) {
        setSelected(localFound);
        chooseActivePark(localFound.park_id);
      }
      setDownloadError("");
      setReportOpen(false);
      setShareOpen(false);
      setMode("preview");
      setSnap("mid");
      setFitNonce((n) => n + 1);

      const full = await fetchTrailDetail(id);
      if (full) {
        setSelected(full);
        setFitNonce((n) => n + 1);
        if (!full.rock_hunt?.length || (full.elevation_profile?.length ?? 0) < 12) {
          const enr = await enrichTrailOnDemand(full.id);
          if (enr) {
            setSelected((prev) =>
              prev && prev.id === full.id
                ? {
                    ...prev,
                    geology_unit: enr.geology_unit ?? prev.geology_unit,
                    geology_age: enr.geology_age ?? prev.geology_age,
                    rock_hunt: enr.rock_hunt?.length ? enr.rock_hunt : prev.rock_hunt,
                    expected_rocks: enr.rock_hunt?.length
                      ? enr.rock_hunt.map((r) => r.name)
                      : prev.expected_rocks,
                    elevation_profile: enr.elevation_profile?.length
                      ? enr.elevation_profile
                      : prev.elevation_profile,
                    elevation_gain_ft: enr.elevation_gain_ft ?? prev.elevation_gain_ft,
                    summit_elevation_ft:
                      enr.summit_elevation_ft ?? prev.summit_elevation_ft,
                  }
                : prev,
            );
          }
        }
      }
    },
    [mapTrails, signatureTrails, chooseActivePark],
  );

  const handleSelectParkCluster = useCallback(
    (park: ParkCluster) => {
      playSfx("tap");
      chooseActivePark(park.park_id);
      setParkFilter(park.park_id);
      setFlyTarget({
        lng: park.center_lng,
        lat: park.center_lat,
        zoom: 11,
        nonce: Date.now(),
      });
    },
    [chooseActivePark],
  );

  const close = useCallback(() => {
    if (mode === "live") {
      if (panel) showPanel(null);
      else {
        hike.pause(true);
        showPanel("discard");
      }
    } else if (mode === "kiosk_board" || mode === "complete") {
      back();
    } else if (mode === "map") {
      setSelected(null);
      setMode("kiosk_board");
    } else {
      setSelected(null);
      setMode("map");
      setSnap("mid");
    }
  }, [mode, panel, hike, back]);

  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => listener.remove();
  }, [close]);

  useEffect(() => {
    if (mode === "live") {
      Animated.timing(transition, {
        toValue: 1,
        duration: 240,
        useNativeDriver: Platform.OS !== "web",
      }).start();
    }
  }, [mode, transition]);

  // === ALL HANDLERS BELOW HOOKS ===
  function startHike(isCustom: boolean) {
    playSfx("claim");
    setRecorded(isCustom);
    setCustomRockHunt([]);
    if (isCustom) {
      const customTrail: Trail = {
        ...activeTrail,
        id: "custom-" + Date.now(),
        name: customName.trim() || "Personal Trail",
        is_summit: false,
        rock_hunt: [],
      };
      setSelected(customTrail);
      if (userCoord) {
        void fetchLiveGeologyForPoint(userCoord[1], userCoord[0]).then((geo) => {
          if (geo?.rock_hunt?.length) setCustomRockHunt(geo.rock_hunt);
        });
      }
    }
    setHudExpanded(false);
    transition.setValue(0);
    setMode("live");
    if (isCustom && userCoord) setRecenterNonce((n) => n + 1);
    else setFitNonce((n) => n + 1);
  }

  async function handleDownloadTrail(tr: Trail) {
    if (downloadingKey) return;
    playSfx("tap");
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
    const p = parks.find((x) => x.park_id === parkId);
    if (!p) return;
    playSfx("tap");
    setDownloadError("");
    setDownloadingKey(`park:${parkId}`);
    setDownloadPct(5);
    const parkTrails = await fetchTrailsInViewport({ parkId, limit: 60 });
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

  async function handleLiveRockScan(source: "camera" | "library") {
    setScanNotice("");
    try {
      const perm =
        source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setScanNotice("Camera or photo access is needed to scan rocks.");
        return;
      }
      const picked =
        source === "camera"
          ? await ImagePicker.launchCameraAsync({
              quality: 0.65,
              base64: true,
            })
          : await ImagePicker.launchImageLibraryAsync({
              quality: 0.65,
              base64: true,
            });
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      const pt = hike.currentCoord ?? userCoord;
      const expected = (
        recorded
          ? customRockHunt.map((r) => r.name)
          : activeTrail.rock_hunt?.map((r) => r.name) ?? activeTrail.expected_rocks
      );

      setScanBusy(true);
      const aiRes = asset.base64
        ? await identifyRockWithAi({
            photoBase64: asset.base64,
            lat: pt ? pt[1] : activeTrail.head_lat ?? null,
            lng: pt ? pt[0] : activeTrail.head_lng ?? null,
            trailId: recorded ? null : activeTrail.id,
            expectedRocks: expected,
          })
        : { error: "Missing image data" };

      if (aiRes.error || !aiRes.rock_name) {
        // Offline or API key pending -> queue cleanly in SQLite/AsyncStorage!
        await enqueueOfflineRockScan({
          localId: `rock-${Date.now()}`,
          photoUri: asset.uri,
          photoBase64: asset.base64 ?? undefined,
          lat: pt ? pt[1] : null,
          lng: pt ? pt[0] : null,
          trailId: recorded ? null : activeTrail.id,
          trailName: activeTrail.name,
          expectedRocks: expected,
          capturedAt: Date.now(),
        });
        await refreshQueue();
        setScanNotice(
          aiRes.error === "GEMINI_API_KEY_NOT_SET"
            ? "Photo saved! Waiting for GEMINI_API_KEY secret in Supabase to auto-identify."
            : "Saved offline! Photo will auto-identify once back in service.",
        );
        return;
      }

      const rockName = aiRes.rock_name;
      if (user) {
        await saveRockSpecimen({
          userId: user.id,
          trailId: recorded ? null : activeTrail.id,
          rockName,
          category: aiRes.category,
          rarity: aiRes.rarity ?? "Common",
          confidence: aiRes.confidence ?? null,
          geologyUnit: aiRes.geology_unit,
          geologyAge: aiRes.geology_age,
          geologyNote: aiRes.geology_note,
          photoUri: asset.uri,
          lat: pt ? pt[1] : null,
          lng: pt ? pt[0] : null,
          matchedHunt: Boolean(aiRes.matched_hunt_name),
        });
        void refreshAll();
      }
      playSfx("rock");
      if (!hike.rocks.includes(rockName)) {
        hike.scan([...hike.rocks, rockName]);
      }
      hike.attachPhoto(rockName, asset.uri);
      setScanNotice(
        `Identified: ${rockName} (${aiRes.confidence ?? 88}% · ${aiRes.geology_unit ?? "Local bedrock"})`,
      );
    } finally {
      setScanBusy(false);
    }
  }

  async function finishHike() {
    const t = activeTrail;
    const nowMs = Date.now();
    const out: CompletedOuting = {
      trail: t,
      customName: recorded ? customName.trim() || "Personal Trail" : undefined,
      isCustom: recorded,
      date: nowMs,
      seconds: hike.seconds,
      miles: hike.miles,
      gain: hike.gain,
      rocks: hike.rocks,
      rockPhotos: hike.rockPhotos,
      gpsTrack: hike.track,
      isWebPreview,
      verification: isWebPreview
        ? undefined
        : {
            synced: false,
            gpsVerified: false,
            routeCoveragePct: 0,
            summitReached: false,
            status: recorded ? "personal" : "partial",
          },
    };

    void stopBackgroundTracking();
    showPanel(null);
    saveResult(out);
    setMode("complete");

    // Optimistic local record + real Supabase cloud save & PostGIS verification (BOTH curated & custom!)
    if (!isWebPreview && user) {
      const localId = `hike-${nowMs}`;
      addLocalHikeOptimistic({
        id: localId,
        user_id: user.id,
        trail_id: recorded ? null : t.id,
        trail_name: recorded ? out.customName || "Personal Trail" : t.name,
        park_id: recorded ? null : t.park_id,
        is_custom: recorded,
        custom_name: recorded ? out.customName || "Personal Trail" : null,
        distance_mi: hike.miles,
        elevation_gain_ft: hike.gain,
        duration_sec: hike.seconds,
        route_coverage_pct: 0,
        gps_verified: false,
        summit_reached: false,
        status: recorded ? "personal" : "partial",
        rocks_found: hike.rocks,
        completed_at: new Date(nowMs).toISOString(),
        track_coords: hike.track,
      });

      const queued = {
        localId,
        trailId: recorded ? null : t.id,
        isCustom: recorded,
        customName: recorded ? out.customName || "Personal Trail" : undefined,
        distanceMi: hike.miles,
        elevationGainFt: hike.gain,
        durationSec: hike.seconds,
        maxSpeedMph: hike.maxSpeedMph,
        track: hike.track,
        rocksFound: hike.rocks,
        completedAt: nowMs,
      };
      await queueOfflineHike(queued);
      await refreshQueue();
      const res = await syncAndVerifyHike(queued);
      saveResult((prev) =>
        prev
          ? {
              ...prev,
              verification: {
                synced: res.synced,
                gpsVerified: res.gpsVerified,
                routeCoveragePct: res.routeCoveragePct,
                summitReached: res.summitReached,
                status: res.status,
              },
            }
          : prev,
      );
      await Promise.all([refreshQueue(), refreshAll()]);
    }
  }

  async function submitCondition() {
    if (!selected || !user || !reportText.trim()) return;
    setReportBusy(true);
    await postTrailCondition({
      trailId: selected.id,
      userId: user.id,
      severity: "caution",
      note: reportText.trim(),
    });
    setReportText("");
    setReportOpen(false);
    setReportBusy(false);
    const updated = await fetchTrailConditions(selected.id);
    setConditions(updated);
  }

  async function shareTrailWithFriend(friendId: string, friendName: string) {
    if (!selected || !profile) return;
    setShareStatus(`Sending to ${friendName}...`);
    const res = await sendDirectMessage({
      myProfile: profile,
      recipientId: friendId,
      body: `Check out ${title(selected)} (${selected.distance_mi.toFixed(1)} mi, +${selected.elevation_gain_ft} ft)`,
      attachmentType: "trail",
      attachmentId: selected.id,
      attachmentMeta: {
        name: title(selected),
        distance_mi: selected.distance_mi,
        elevation_gain_ft: selected.elevation_gain_ft,
        park_name: selected.park_name || activePark.name,
      },
    });
    if (res.error) setShareStatus(res.error);
    else {
      playSfx("message");
      setShareStatus(`Sent to ${friendName}!`);
      setTimeout(() => {
        setShareOpen(false);
        setShareStatus("");
      }, 900);
    }
  }

  // === SAFE CONDITIONAL RETURN (ALL HOOKS ABOVE THIS LINE!) ===
  if (mode === "complete" && result) {
    return <Completion entry={result} back={back} />;
  }

  // === SCENIC WOODEN TRAILHEAD KIOSK ENTRY (MATCHING LEE'S MOCKUPS 8-12) ===
  if (mode === "kiosk_board") {
    const primaryKioskTrail = kioskTrails[0] ?? activeTrail;
    const kioskRocks =
      primaryKioskTrail.rock_hunt?.length
        ? primaryKioskTrail.rock_hunt.slice(0, 3)
        : primaryKioskTrail.expected_rocks.slice(0, 3).map((name) => ({
            name,
            rarity: "Common",
            clue: "Spotted along this trail.",
          }));

    return (
      <View style={{ flex: 1, backgroundColor: pine }}>
        <Scene
          biome={livingBiome}
          atmosphere={atmosphere}
          daylight={daylight}
          claimPct={0}
          hideTrail
        />
        <LinearGradient
          colors={["#091a12a8", "#0b1e1538", "#091a12c8"]}
          style={StyleSheet.absoluteFill}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 16,
            paddingTop: 14,
            paddingBottom: 24,
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          {/* Kiosk Top Bar */}
          <View style={{ gap: 10 }}>
            <View style={s.between}>
              <Back on={back} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Switch park"
                onPress={() => {
                  playSfx("tap");
                  setKioskParkPicker((v) => !v);
                }}
                style={{
                  alignItems: "center",
                  flex: 1,
                  paddingHorizontal: 8,
                  minHeight: 42,
                  justifyContent: "center",
                }}
              >
                <Text
                  style={[s.kicker, { color: cream, letterSpacing: 2, fontSize: 11 }]}
                >
                  TRAILCLAIM
                </Text>
                <Text
                  numberOfLines={1}
                  style={{ fontFamily: ui, color: "#e3ebe3", fontSize: 12.5 }}
                >
                  {shortParkName(activePark.name)} · {activePark.trail_count} Trails ▾
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Search or open full map"
                onPress={() => {
                  playSfx("tap");
                  setParkFilter(activePark.park_id);
                  setMode("map");
                  setSnap("mid");
                  setFlyTarget({
                    lng: activePark.center_lng,
                    lat: activePark.center_lat,
                    zoom: 11,
                    nonce: Date.now(),
                  });
                }}
                style={{
                  backgroundColor: "#1a3326e8",
                  borderRadius: 22,
                  paddingHorizontal: 13,
                  minHeight: 42,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  borderWidth: 1,
                  borderColor: "#ffffff28",
                }}
              >
                <Search size={14} color={gold} />
                <Text style={{ fontFamily: ui, color: cream, fontSize: 12 }}>
                  Map
                </Text>
              </Pressable>
            </View>

            {/* 1-Tap Inline Park Switcher right at the Wooden Kiosk */}
            {kioskParkPicker && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 7, paddingVertical: 2 }}
              >
                {parks.map((p) => {
                  const on = p.park_id === activePark.park_id;
                  return (
                    <Pressable
                      key={p.park_id}
                      accessibilityRole="button"
                      onPress={() => {
                        playSfx("tap");
                        chooseActivePark(p.park_id);
                        setParkFilter(p.park_id);
                        setKioskParkPicker(false);
                      }}
                      style={{
                        backgroundColor: on ? gold : "#1a3326eb",
                        borderRadius: 18,
                        paddingHorizontal: 12,
                        minHeight: 36,
                        justifyContent: "center",
                        borderWidth: 1,
                        borderColor: on ? gold : "#ffffff30",
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: ui,
                          fontSize: 11.5,
                          color: on ? pine : cream,
                        }}
                      >
                        {shortParkName(p.name)} ({p.trail_count})
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            {/* Compact Hiker Status Pill: Offline Ready · Live Temp · Sunset/Sunrise · AQI */}
            <View
              style={{
                alignSelf: "center",
                backgroundColor: "#1a3326de",
                borderRadius: 18,
                paddingHorizontal: 13,
                paddingVertical: 6,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                borderWidth: 1,
                borderColor: "#ffffff22",
              }}
            >
              <Text style={{ fontFamily: ui, fontSize: 11.5, color: cream }}>
                {packs.length > 0 ? `● ${packs.length} Offline Ready · ` : "● "}
                {weather
                  ? `${weatherSourceLabel}: ${weather.tempF}°F ${weather.summary}`
                  : `${activePark.trail_count} Surveyed Trails`}
                {weather?.usAqi != null ? ` · AQI ${weather.usAqi}` : ""}
              </Text>
            </View>
          </View>

          {/* RUSTIC WOODEN TRAILHEAD KIOSK BOARD WITH REAL SHINGLED CEDAR ROOF */}
          <View style={{ alignItems: "center" }}>
            <Image
              source={require("../assets/kiosk-roof.png")}
              resizeMode="stretch"
              style={{
                width: "104%",
                height: 62,
                marginBottom: -8,
                zIndex: 2,
              }}
            />
            <View
              style={{
                width: "98%",
                backgroundColor: "#4b3828eb",
                borderRadius: 18,
                padding: 11,
                borderWidth: 3,
                borderColor: "#6d533c",
                gap: 10,
                boxShadow: "0 14px 36px #0007",
              }}
            >

            {/* Interactive Map Window Inside the Kiosk (1-Tap Expands to Full Map!) */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Expand interactive map"
              onPress={() => {
                playSfx("tap");
                setParkFilter(activePark.park_id);
                setMode("map");
                setSnap("mid");
                setFlyTarget({
                  lng: activePark.center_lng,
                  lat: activePark.center_lat,
                  zoom: 11,
                  nonce: Date.now(),
                });
              }}
              style={{
                height: 186,
                borderRadius: 12,
                overflow: "hidden",
                borderWidth: 2,
                borderColor: "#d9d0bd",
              }}
            >
              <Topo
                interactive={false}
                showUserLocation
                userCoord={userCoord}
                allTrails={kioskTrails}
                claimedIds={claimedTrailIds}
              />
              <View
                style={{
                  position: "absolute",
                  right: 8,
                  bottom: 8,
                  backgroundColor: "#1a3326e6",
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <MapIcon size={12} color={gold} />
                <Text style={{ fontFamily: ui, fontSize: 10.5, color: cream }}>
                  Tap to Explore Full Map
                </Text>
              </View>
            </Pressable>

            {/* Pinned Warm Cream Trail List + Rocks Found Here Side-by-Side */}
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View
                style={{
                  flex: 1.55,
                  backgroundColor: cream,
                  borderRadius: 12,
                  padding: 11,
                  gap: 6,
                }}
              >
                {kioskTrails.map((t) => (
                  <Pressable
                    key={t.id}
                    accessibilityRole="button"
                    onPress={() => void selectTrailOnMap(t.id)}
                    style={{
                      paddingBottom: 6,
                      borderBottomWidth: 1,
                      borderColor: "#1a332616",
                    }}
                  >
                    <View style={s.between}>
                      <Text
                        numberOfLines={1}
                        style={[s.label, { flex: 1, fontSize: 12.5 }]}
                      >
                        {title(t)}
                      </Text>
                      {isClaimed(t.id) && (
                        <Text
                          style={{
                            fontFamily: mono,
                            fontSize: 9,
                            backgroundColor: gold,
                            color: pine,
                            paddingHorizontal: 5,
                            paddingVertical: 1,
                            borderRadius: 5,
                          }}
                        >
                          Claimed
                        </Text>
                      )}
                    </View>
                    <Text style={[s.small, { fontSize: 10.5 }]}>
                      {t.distance_mi.toFixed(1)} mi · ↑{" "}
                      {t.elevation_gain_ft.toLocaleString()} ft
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Record New Trail"
                  onPress={() => {
                    playSfx("tap");
                    setCustomName("");
                    setMode("record");
                    setSnap("mid");
                  }}
                  style={({ pressed }) => ({
                    marginTop: 2,
                    minHeight: 40,
                    borderRadius: 10,
                    backgroundColor: "#efe7d8",
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 5,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Plus size={14} color={sienna} />
                  <Text style={{ fontFamily: ui, fontSize: 12, color: sienna }}>
                    Record New Trail
                  </Text>
                </Pressable>
              </View>

              <View
                style={{
                  flex: 1,
                  backgroundColor: "#efe8d8",
                  borderRadius: 12,
                  padding: 10,
                  gap: 6,
                  justifyContent: "space-between",
                }}
              >
                <Text style={[s.kicker, { fontSize: 9, color: pine }]}>
                  ROCKS HERE
                </Text>
                <View style={{ gap: 5 }}>
                  {kioskRocks.map((r) => (
                    <View key={r.name} style={[s.row, { gap: 5 }]}>
                      <Mineral name={r.name} size={22} />
                      <Text
                        numberOfLines={1}
                        style={{ fontFamily: ui, fontSize: 10.5, color: pine, flex: 1 }}
                      >
                        {r.name}
                      </Text>
                    </View>
                  ))}
                </View>
                <Text style={[s.small, { fontSize: 9.5 }]}>
                  Real USGS geology
                </Text>
              </View>
            </View>
            </View>
          </View>

          {/* Primary Bottom CTAs: Preview Nearest Trail (Gold) + Full 675-Trail Explorer */}
          <View style={{ gap: 8 }}>
            <Button
              name={`Preview ${title(primaryKioskTrail)}`}
              icon={<Navigation size={17} color={pine} />}
              color={gold}
              on={() => void selectTrailOnMap(primaryKioskTrail.id)}
            />
            <Button
              name={`Explore All ${parks.reduce((acc, p) => acc + p.trail_count, 0)} Real Trails`}
              icon={<Compass size={17} color={cream} />}
              color={pine}
              style={{ borderWidth: 1, borderColor: "#ffffff26" }}
              on={() => {
                playSfx("tap");
                setParkFilter(activePark.park_id);
                setMode("map");
                setSnap("mid");
                setFlyTarget({
                  lng: activePark.center_lng,
                  lat: activePark.center_lat,
                  zoom: 11,
                  nonce: Date.now(),
                });
              }}
            />
          </View>
        </ScrollView>
      </View>
    );
  }

  // === FULL-SCREEN APPLE-MAPS EXPLORER / TRAIL PREVIEW / LIVE HIKE / OFFLINE ===
  const sheetHeight =
    snap === "peek"
      ? 148
      : snap === "mid"
        ? Math.min(365, Math.round(winHeight * 0.43))
        : Math.min(winHeight - 104, Math.round(winHeight * 0.78));

  const cycleSnap = () => {
    playSfx("tap");
    setSnap((cur) =>
      cur === "expanded" ? "mid" : cur === "mid" ? "expanded" : "mid",
    );
  };

  const mapBottomInset =
    mode === "live"
      ? hudExpanded
        ? 410
        : isWebPreview
          ? 328
          : 268
      : sheetHeight + 10;

  const totalTrailCount = parks.reduce((acc, p) => acc + p.trail_count, 0);
  const estMin = selected
    ? estimateHikeMinutes(selected.distance_mi, selected.elevation_gain_ft)
    : 0;
  const sunsetWarning =
    selected && weather ? checkSunsetWarning(weather, estMin) : null;
  const aqiWarning = selected ? checkAirQualityWarning(weather) : null;
  const selectedAwayMi = selected ? distanceToTrailhead(selected) : null;
  const selectedRockHunt: RockHuntItem[] = selected?.rock_hunt?.length
    ? selected.rock_hunt
    : (selected?.expected_rocks ?? []).map((name) => ({
        name,
        rarity: "Common",
        clue: "Look along trail cuts and rocky outcrops.",
      }));

  const liveHuntList = recorded
    ? customRockHunt
    : activeTrail.rock_hunt?.length
      ? activeTrail.rock_hunt
      : activeTrail.expected_rocks.map((name) => ({
          name,
          rarity: "Common",
          clue: "Spot along trail outcrops.",
        }));

  return (
    <View style={{ flex: 1, backgroundColor: "#dce2d5" }}>
      {/* FULL-BLEED INTERACTIVE 2D MAP */}
      <Topo
        trail={
          mode === "record" || (mode === "live" && recorded) ? null : selected
        }
        allTrails={mode === "live" ? undefined : displayedTrails}
        focusTrails={focusTrails}
        parkClusters={mode === "map" ? parks : undefined}
        claimedIds={claimedTrailIds}
        onSelectTrail={
          mode === "live" ? undefined : (id) => void selectTrailOnMap(id)
        }
        onSelectPark={handleSelectParkCluster}
        onRegionChange={handleRegionChange}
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
        flyTarget={flyTarget}
        bottomInset={mapBottomInset}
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
                accessibilityLabel="Toggle live weather forecast"
                onPress={() => {
                  playSfx("tap");
                  setWeatherExpanded((v) => !v);
                }}
                style={[
                  s.pill,
                  s.row,
                  {
                    backgroundColor: "#1a3326eb",
                    paddingVertical: 9,
                    paddingHorizontal: 13,
                    gap: 6,
                    borderWidth: 1,
                    borderColor: "#ffffff24",
                    maxWidth: "68%",
                  },
                ]}
              >
                {weather.isDay ? (
                  <CloudSun size={15} color={gold} />
                ) : (
                  <Moon size={14} color={gold} />
                )}
                <Text
                  numberOfLines={1}
                  style={[s.small, { color: cream, fontSize: 12 }]}
                >
                  {weather.tempF}°F · {weather.summary}
                  {weather.isDay && weather.sunsetLabel
                    ? ` · Sunset ${weather.sunsetLabel}`
                    : !weather.isDay
                      ? (() => {
                          const upcomingSunrise =
                            weather.sunriseEpochMs != null &&
                            Date.now() < weather.sunriseEpochMs
                              ? weather.sunriseLabel
                              : weather.nextSunriseLabel || weather.sunriseLabel;
                          return upcomingSunrise
                            ? ` · Sunrise ${upcomingSunrise}`
                            : "";
                        })()
                      : ""}
                </Text>
              </Pressable>
            )
          )}

          {/* RIGHT MAP BUTTON STACK (auto-hidden when sheet is expanded so Map ▼ is NEVER occluded!) */}
          {(mode === "live" || snap !== "expanded") && (
            <View style={{ gap: 8, alignItems: "center" }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Switch map layer, currently ${MAP_LAYER_LABELS[layer]}`}
              onPress={() => {
                playSfx("tap");
                setLayer((cur) => {
                  const idx = MAP_LAYER_ORDER.indexOf(cur);
                  return MAP_LAYER_ORDER[(idx + 1) % MAP_LAYER_ORDER.length];
                });
              }}
              style={{
                backgroundColor: layer === "topo" ? "#f5f0e6f2" : gold,
                minWidth: 44,
                paddingVertical: 7,
                paddingHorizontal: 6,
                borderRadius: 18,
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                borderWidth: 1,
                borderColor: layer === "topo" ? "#1a332622" : "#fff4cf",
                boxShadow: "0 4px 12px #0003",
              }}
            >
              <Layers size={17} color={pine} />
              <Text
                style={{
                  fontFamily: ui,
                  fontSize: 9,
                  color: pine,
                }}
              >
                {MAP_LAYER_LABELS[layer]}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Center on my location"
              onPress={() => {
                playSfx("tap");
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

            {mode !== "live" && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Offline maps"
                onPress={() => {
                  playSfx("tap");
                  setMode((m) => (m === "offline" ? "map" : "offline"));
                  setSnap("mid");
                }}
                style={{
                  backgroundColor: mode === "offline" ? pine : "#f5f0e6f2",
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
            )}
            </View>
          )}
        </View>

        {/* EXPANDABLE WEATHER + LOCAL CLOCK + AQI + UV POPOVER */}
        {weatherExpanded && weather && mode !== "live" && (
          <View
            style={[
              s.box,
              {
                backgroundColor: "#f5f0e6fa",
                borderColor: "#1a332626",
                marginRight: 52,
                gap: 9,
              },
            ]}
          >
            <View style={s.between}>
              <View style={{ flex: 1 }}>
                <Text style={s.label} numberOfLines={1}>
                  {weatherSourceLabel} Forecast
                </Text>
                <Text style={[s.small, { fontSize: 11 }]}>
                  Local time {formatLocationClock(weather.utcOffsetSeconds, weather.tzAbbrev)}
                </Text>
              </View>
              <Text style={[s.small, { fontSize: 11 }]}>
                Wind {weather.windMph} mph
                {weather.usAqi != null ? ` · AQI ${weather.usAqi}` : ""}
                {weather.uvIndex != null ? ` · UV ${weather.uvIndex}` : ""}
              </Text>
            </View>
            {(weather.sunriseLabel || weather.sunsetLabel) && (
              <View style={[s.row, { gap: 14 }]}>
                {weather.sunriseLabel && (
                  <View style={[s.row, { gap: 4 }]}>
                    <Sunrise size={13} color={sienna} />
                    <Text style={[s.small, { fontSize: 11 }]}>
                      Sunrise {weather.sunriseLabel}
                    </Text>
                  </View>
                )}
                {weather.sunsetLabel && (
                  <View style={[s.row, { gap: 4 }]}>
                    <Sunset size={13} color={sienna} />
                    <Text style={[s.small, { fontSize: 11 }]}>
                      Sunset {weather.sunsetLabel}
                    </Text>
                  </View>
                )}
              </View>
            )}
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

        {/* LIVE HIKE ROCK SCAVENGER COUNTER + OFF-TRAIL ALERT */}
        {mode === "live" && (
          <View style={{ alignItems: "center", gap: 6 }}>
            <Pressable
              onPress={() => showPanel("rocks")}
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
                Rock Hunt: {hike.rocks.length}/{Math.max(1, liveHuntList.length)}{" "}
                Found{hike.rocks.length ? ` · ${hike.rocks[0]} ✓` : ""}
              </Text>
            </Pressable>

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

      {/* LIVE HIKE MINIMAL FIELD HUD */}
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
                : ["PROGRESS", Math.round(hike.fraction * 100) + "%"],
            ]}
          />

          {hudExpanded && !recorded && (
            <View style={[s.box, { padding: 10 }]}>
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
                Live pocket GPS runs on the iPhone TestFlight app. Web preview is
                for route & UI inspection.
              </Text>
            </View>
          )}

          <View style={s.row}>
            <Button
              on={() => {
                setScanNotice("");
                showPanel("rocks");
              }}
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
              showPanel("finish");
            }}
          />
        </Animated.View>
      ) : (
        /* 3-POSITION WARM CREAM BOTTOM SHEET */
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
          <View
            {...sheetDrag.panHandlers}
            style={{
              ...(Platform.OS === "web"
                ? ({ userSelect: "none", touchAction: "none" } as Record<string, string>)
                : {}),
              borderBottomWidth: 1,
              borderColor: "#1a332612",
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Resize trail sheet"
              onPress={cycleSnap}
              style={{
                paddingTop: 10,
                paddingBottom: 9,
                paddingHorizontal: 18,
                alignItems: "center",
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 4,
                  borderRadius: 4,
                  backgroundColor: "#b8bca9",
                  marginBottom: 7,
                }}
              />
              <View style={[s.between, { width: "100%" }]}>
                <Text style={s.kicker}>
                  {mode === "offline"
                    ? `OFFLINE MAPS · ${packs.length} SAVED`
                    : mode === "record"
                      ? "RECORD PERSONAL TRAIL"
                      : mode === "preview" && selected
                        ? "TRAIL PREVIEW"
                        : `${displayedTrails.length} TRAILS IN VIEW`}
                </Text>
                <View style={[s.row, { gap: 8 }]}>
                  {mode === "map" && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Record personal trail"
                      onPress={(e) => {
                        e.stopPropagation?.();
                        playSfx("tap");
                        setCustomName("");
                        setMode("record");
                        setSnap("mid");
                      }}
                      style={{
                        backgroundColor: "#efe7d8",
                        borderRadius: 14,
                        paddingHorizontal: 10,
                        minHeight: 30,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <Plus size={13} color={sienna} />
                      <Text style={{ fontFamily: ui, fontSize: 11, color: sienna }}>
                        Record
                      </Text>
                    </Pressable>
                  )}
                  <View
                    style={{
                      backgroundColor: "#e8e3d6",
                      borderRadius: 14,
                      paddingHorizontal: 10,
                      minHeight: 30,
                      justifyContent: "center",
                    }}
                  >
                    <Text style={[s.small, { fontSize: 11, color: pine }]}>
                      {snap === "expanded" ? "Map ▼" : "Full ▲"}
                    </Text>
                  </View>
                </View>
              </View>
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 18, paddingBottom: 34, gap: 13 }}
          >
            {mode === "offline" ? (
              <>
                <Text style={s.title}>Offline Maps</Text>
                <Text style={s.small}>
                  Download trail or park USGS topo maps on Wi-Fi so navigation
                  works in Airplane Mode with zero cell service.
                </Text>
                {!!downloadError && (
                  <Text style={[s.small, { color: sienna }]}>
                    {downloadError}
                  </Text>
                )}
                <View style={s.box}>
                  <Text style={s.label}>Download Whole Park</Text>
                  {parks.map((p) => {
                    const key = `park:${p.park_id}`;
                    const hasPark = packs.some((x) => x.trailId === key);
                    const busy = downloadingKey === key;
                    return (
                      <Button
                        key={p.park_id}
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
                        on={() => void handleDownloadPark(p.park_id)}
                      />
                    );
                  })}
                </View>

                <Text style={s.sub}>Saved on Device ({packs.length})</Text>
                {!packs.length ? (
                  <Text style={s.small}>
                    No offline maps saved yet. Download any trail or whole park
                    above.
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
                  Record any hike or walk anywhere on Earth with live GPS. Saved
                  privately to your account and lit Claim Gold in your Territory.
                </Text>
                <TextInput
                  value={customName}
                  onChangeText={setCustomName}
                  maxLength={48}
                  accessibilityLabel="Trail name"
                  style={[s.box, s.label, { padding: 14 }]}
                  placeholder="Name your walk (e.g. Sunset Ridge Loop)"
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
              /* IMAGE-13 INSPIRED CRISP WARM CREAM TRAIL PREVIEW */
              <>
                <View style={s.between}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.title}>{title(selected)}</Text>
                    <Text style={s.small}>
                      {selected.park_name || selected.area_name}
                      {selectedAwayMi != null
                        ? ` · ${formatAway(selectedAwayMi)}`
                        : ""}
                    </Text>
                  </View>
                  <View style={[s.row, { gap: 6 }]}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Bookmark trail"
                      onPress={() => {
                        playSfx("tap");
                        void toggleBookmark(selected.id);
                      }}
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 19,
                        backgroundColor: "#e8e3d6",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Bookmark
                        size={17}
                        color={savedTrailIds.includes(selected.id) ? sienna : pine}
                        fill={
                          savedTrailIds.includes(selected.id)
                            ? sienna
                            : "transparent"
                        }
                      />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Send trail to friend"
                      onPress={() => {
                        playSfx("tap");
                        setShareOpen((v) => !v);
                      }}
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 19,
                        backgroundColor: "#e8e3d6",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Send size={16} color={pine} />
                    </Pressable>
                  </View>
                </View>

                {shareOpen && (
                  <View style={s.box}>
                    <Text style={s.label}>Send Trail to a Friend</Text>
                    {!acceptedFriends.length ? (
                      <Text style={s.small}>
                        Add friends in Campfire first to share trails directly
                        into chat.
                      </Text>
                    ) : (
                      acceptedFriends.map((f) => (
                        <Button
                          key={f.id}
                          name={`Send to ${f.other_profile.display_name}`}
                          color={gold}
                          on={() =>
                            void shareTrailWithFriend(
                              f.other_profile.id,
                              f.other_profile.display_name,
                            )
                          }
                        />
                      ))
                    )}
                    {!!shareStatus && (
                      <Text style={[s.small, { color: pine }]}>{shareStatus}</Text>
                    )}
                  </View>
                )}

                <Stats
                  items={[
                    ["Distance", selected.distance_mi.toFixed(1) + " mi"],
                    ["Elev Gain", formatGain(selected.elevation_gain_ft)],
                    ["Est. Time", `${Math.floor(estMin / 60)}h ${estMin % 60}m`],
                    ["Difficulty", formatDifficulty(selected.difficulty)],
                  ]}
                />

                {(sunsetWarning || aqiWarning) && (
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
                      {sunsetWarning || aqiWarning}
                    </Text>
                  </View>
                )}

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

                <Button
                  name={
                    downloadingKey === selected.id
                      ? `Downloading Offline Map… ${downloadPct}%`
                      : isPackDownloaded(selected)
                        ? "Offline Map Ready (Tap to Manage)"
                        : `Download Offline Map (${(selected.offline_pack_mb ?? 4.2).toFixed(1)} MB)`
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

                {/* Real Elevation Profile */}
                <View style={s.box}>
                  <View style={s.between}>
                    <Text style={s.label}>Elevation Profile</Text>
                    <Text style={s.small}>
                      {selected.is_summit ? "Summit Route" : "Trail Profile"}
                    </Text>
                  </View>
                  <Profile trail={selected} />
                </View>

                {/* REAL MACROSTRAT GEOLOGY ROCK SCAVENGER HUNT */}
                <View style={s.box}>
                  <View style={s.between}>
                    <Text style={s.sub}>Rocks Found Here</Text>
                    {selected.geology_age && (
                      <Text style={[s.kicker, { color: pine }]}>
                        {selected.geology_age.toUpperCase()}
                      </Text>
                    )}
                  </View>
                  {selected.geology_unit && (
                    <Text style={s.small}>
                      Bedrock: {selected.geology_unit}
                    </Text>
                  )}
                  <View style={{ gap: 9 }}>
                    {selectedRockHunt.map((r) => (
                      <View key={r.name} style={[s.row, { alignItems: "flex-start" }]}>
                        <Mineral name={r.name} size={42} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <View style={s.between}>
                            <Text style={s.label}>{r.name}</Text>
                            <Text
                              style={[
                                s.kicker,
                                {
                                  color: r.rarity === "Rare" ? sienna : pine,
                                },
                              ]}
                            >
                              {r.rarity.toUpperCase()}
                            </Text>
                          </View>
                          <Text style={s.small}>{r.clue}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>

                {/* REAL HIKER TRAIL CONDITIONS */}
                <View style={s.box}>
                  <View style={s.between}>
                    <Text style={s.label}>Recent Trail Conditions</Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setReportOpen((v) => !v)}
                      style={{
                        minHeight: 38,
                        paddingHorizontal: 13,
                        borderRadius: 19,
                        backgroundColor: "#f2e8df",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={[s.small, { color: sienna, fontSize: 12.5 }]}>
                        {reportOpen ? "Cancel" : "+ Report"}
                      </Text>
                    </Pressable>
                  </View>
                  {reportOpen && (
                    <View style={{ gap: 8 }}>
                      <TextInput
                        value={reportText}
                        onChangeText={setReportText}
                        placeholder="Snow, mud, fallen tree, water crossing..."
                        placeholderTextColor="#616d64"
                        style={[s.box, s.label, { padding: 11 }]}
                      />
                      <Button
                        name={reportBusy ? "Posting..." : "Post Condition"}
                        color={gold}
                        disabled={reportBusy || !reportText.trim()}
                        on={() => void submitCondition()}
                      />
                    </View>
                  )}
                  {conditions.length ? (
                    conditions.slice(0, 3).map((c) => (
                      <View
                        key={c.id}
                        style={{
                          paddingTop: 6,
                          borderTopWidth: 1,
                          borderColor: "#1a332614",
                        }}
                      >
                        <Text style={s.small}>
                          <Text style={s.label}>{c.author_name}: </Text>
                          {c.note}
                        </Text>
                      </View>
                    ))
                  ) : (
                    <Text style={s.small}>
                      No recent hazard reports. Tap + Report after your hike to
                      help other hikers.
                    </Text>
                  )}
                </View>
              </>
            ) : (
              /* EXPLORE / SEARCH / FILTER 675 REAL TRAILS */
              <>
                <View style={[s.box, s.row, { paddingVertical: 8, paddingHorizontal: 12 }]}>
                  <Search size={17} color={pine} />
                  <TextInput
                    accessibilityLabel="Search trails, parks, or cities"
                    value={query}
                    onChangeText={setQuery}
                    style={[
                      s.label,
                      { flex: 1, paddingVertical: 5 },
                      Platform.OS === "web"
                        ? ({ outlineStyle: "none" } as Record<string, string>)
                        : {},
                    ]}
                    placeholder={`Search all ${totalTrailCount.toLocaleString()} trails (e.g. Yosemite, Hocking)...`}
                    placeholderTextColor="#616d64"
                  />
                  {query.length > 0 && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Clear search"
                      onPress={() => setQuery("")}
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 15,
                        backgroundColor: "#e8e3d6",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <X size={15} color={pine} />
                    </Pressable>
                  )}
                </View>

                {/* Quick Park Jump Chips */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 7 }}
                >
                  {[
                    { id: "all", label: "All Parks" },
                    ...parks.map((p) => ({
                      id: p.park_id,
                      label: shortParkName(p.name),
                    })),
                  ].map((chip) => {
                    const isGlobalSearch = query.trim().length > 0;
                    const on = isGlobalSearch
                      ? chip.id === "all"
                      : parkFilter === chip.id;
                    return (
                      <Pressable
                        key={chip.id}
                        accessibilityRole="button"
                        onPress={() => {
                          playSfx("tap");
                          setQuery("");
                          setParkFilter(chip.id);
                          setSelected(null);
                          if (chip.id === "all") {
                            setFlyTarget({
                              lng: -98.5,
                              lat: 38.2,
                              zoom: 4,
                              nonce: Date.now(),
                            });
                          } else {
                            chooseActivePark(chip.id);
                            const found = parks.find((p) => p.park_id === chip.id);
                            if (found) {
                              setFlyTarget({
                                lng: found.center_lng,
                                lat: found.center_lat,
                                zoom: 11,
                                nonce: Date.now(),
                              });
                            }
                          }
                        }}
                        style={[
                          s.pill,
                          {
                            backgroundColor: on ? pine : "#e8e3d6",
                            paddingVertical: 8,
                            paddingHorizontal: 13,
                            minHeight: 36,
                            justifyContent: "center",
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

                {/* Clean Difficulty / Saved Filter Row + Compact Map Color Legend */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 7 }}
                >
                  {(
                    [
                      ["all", "Nearby"],
                      ["saved", `Saved (${savedTrailIds.length})`],
                      ["easy", "Easy"],
                      ["moderate", "Moderate"],
                      ["hard", "Hard"],
                    ] as const
                  ).map(([key, lbl]) => {
                    const on = diffFilter === key;
                    return (
                      <Pressable
                        key={key}
                        onPress={() => setDiffFilter(key)}
                        style={[
                          s.pill,
                          {
                            backgroundColor: on ? gold : "#efeae0",
                            paddingVertical: 5,
                            paddingHorizontal: 11,
                          },
                        ]}
                      >
                        <Text style={[s.small, { color: pine, fontSize: 11 }]}>
                          {lbl}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View style={[s.row, { gap: 10, flexWrap: "wrap" }]}>
                  {[
                    ["#2e6f40", "Easy"],
                    ["#1A3326", "Moderate"],
                    ["#C85A2B", "Hard"],
                    ["#D4A024", "Claimed"],
                  ].map(([dot, lbl]) => (
                    <View key={lbl} style={[s.row, { gap: 4 }]}>
                      <View
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: dot,
                        }}
                      />
                      <Text style={[s.small, { fontSize: 10.5 }]}>{lbl}</Text>
                    </View>
                  ))}
                </View>

                {searching && (
                  <Text style={s.small}>Searching real PostGIS trails...</Text>
                )}

                <View>
                  {displayedTrails.slice(0, 35).map((r) => (
                    <TrailRow
                      key={r.id}
                      trail={r}
                      done={isClaimed(r.id)}
                      saved={savedTrailIds.includes(r.id)}
                      awayMi={distanceToTrailhead(r)}
                      offlineReady={isPackDownloaded(r)}
                      on={() => void selectTrailOnMap(r.id)}
                    />
                  ))}
                  {!displayedTrails.length && !searching && (
                    <Text style={s.small}>
                      No matching trails in this area. Pan the map or search
                      “Angeles”, “Yosemite”, “Marin”, “Tahoe”, or “Hocking Hills”.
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

      {/* LIVE HIKE MODALS: REAL AI ROCK SCANNER / FINISH / DISCARD */}
      {mode === "live" && panel && (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: "#09181188",
              justifyContent: "flex-end",
              zIndex: 40,
            },
          ]}
        >
          <View style={[s.sheet, { maxHeight: "88%" }]}>
            <ScrollView contentContainerStyle={{ gap: 13 }}>
              {panel === "rocks" ? (
                <>
                  <Text style={s.kicker}>GEOLOGY-GROUNDED ROCK SCANNER</Text>
                  <Text style={s.title}>Scan Trail Rock</Text>
                  <Text style={s.small}>
                    Snap a close-up photo in good light. Offline photos save
                    locally and auto-identify when signal returns. Leave rocks in
                    place.
                  </Text>
                  <View style={s.row}>
                    <Button
                      name={scanBusy ? "Identifying..." : "Take Photo"}
                      color={gold}
                      disabled={scanBusy}
                      style={{ flex: 1 }}
                      on={() => void handleLiveRockScan("camera")}
                    />
                    <Button
                      name="Library"
                      color={cream}
                      disabled={scanBusy}
                      style={{
                        flex: 1,
                        borderWidth: 1,
                        borderColor: "#1a33262e",
                      }}
                      on={() => void handleLiveRockScan("library")}
                    />
                  </View>
                  {!!scanNotice && (
                    <View
                      style={[
                        s.box,
                        { backgroundColor: "#fff8e8", borderColor: gold },
                      ]}
                    >
                      <Text style={[s.label, { color: pine }]}>
                        {scanNotice}
                      </Text>
                    </View>
                  )}
                  <Text style={s.kicker}>LOCAL SCAVENGER HUNT</Text>
                  {liveHuntList.map((r) => (
                    <View key={r.name} style={[s.box, s.row]}>
                      <Mineral
                        name={r.name}
                        size={44}
                        photoUri={hike.rockPhotos[r.name]}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={s.label}>{r.name}</Text>
                        <Text style={s.small}>{r.clue}</Text>
                      </View>
                      <Text style={s.sub}>
                        {hike.rocks.includes(r.name) ? "✓" : "○"}
                      </Text>
                    </View>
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
                      ? "This recording will be discarded and not saved."
                      : recorded
                        ? "Saves privately to your Trailclaim account and lights up Claim Gold on your Territory map."
                        : "Saves to your account and verifies against real PostGIS trail geometry (75% match required for Claim Gold)."}
                  </Text>
                  <Button
                    name={panel === "discard" ? "Discard hike" : "Save hike"}
                    color={panel === "discard" ? sienna : gold}
                    on={
                      panel === "discard"
                        ? () => {
                            void stopBackgroundTracking();
                            showPanel(null);
                            setSelected(null);
                            setMode("map");
                            setSnap("mid");
                          }
                        : () => void finishHike()
                    }
                  />
                </>
              )}
              <Button
                name={panel === "rocks" ? "Back to hike" : "Keep hiking"}
                on={() => {
                  if (panel !== "rocks") hike.pause(false);
                  showPanel(null);
                }}
              />
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  );
}
