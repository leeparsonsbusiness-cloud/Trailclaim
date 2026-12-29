import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "../services/supabase/AuthContext";
import { supabase } from "../services/supabase/client";
import {
  fetchFriendships,
  fetchParkClusters,
  fetchRockCollection,
  fetchSavedTrailIds,
  fetchTrailsInViewport,
  fetchUnreadMessageCount,
  fetchUserHikes,
  toggleSavedTrail,
} from "../services/supabase/dataService";
import {
  fetchTrailWeather,
  type TrailWeather,
} from "../services/weather/openMeteo";
import {
  classifyAtmosphere,
  classifyDaylight,
  resolveLivingBiome,
  type Biome,
  type DaylightPhase,
  type WeatherAtmosphere,
} from "./biomes";
import type {
  FriendshipRow,
  HikeRecord,
  ParkCluster,
  RockSpecimen,
  Trail,
} from "../types/schema";

const CACHE_KEY = "trailclaim:real_store_cache:v1";

interface CachedState {
  parks: ParkCluster[];
  signatureTrails: Trail[];
  hikes: HikeRecord[];
  rocks: RockSpecimen[];
  savedTrailIds: string[];
}

interface TrailclaimStoreValue {
  parks: ParkCluster[];
  activePark: ParkCluster;
  signatureTrails: Trail[];
  hikes: HikeRecord[];
  rocks: RockSpecimen[];
  savedTrailIds: string[];
  friendships: FriendshipRow[];
  unreadCount: number;
  pendingFriendCount: number;
  liveWeather: TrailWeather | null;
  livingBiome: Biome;
  atmosphere: WeatherAtmosphere;
  daylight: DaylightPhase;
  claimedTrailIds: string[];
  isClaimed: (trailId: string) => boolean;
  parkClaimPercent: (parkId: string) => number;
  chooseActivePark: (parkId: string) => void;
  toggleBookmark: (trailId: string) => Promise<void>;
  refreshAll: () => Promise<void>;
  refreshSocialBadges: () => Promise<void>;
  addLocalHikeOptimistic: (hike: HikeRecord) => void;
}

const DEFAULT_PARKS: ParkCluster[] = [
  {
    park_id: "angeles",
    name: "Angeles National Forest",
    region: "Los Angeles, CA",
    default_biome: "high_sierra",
    center_lng: -118.08,
    center_lat: 34.28,
    trail_count: 150,
    signature_count: 10,
  },
  {
    park_id: "cuyahoga",
    name: "Cuyahoga Valley & NE Ohio",
    region: "Northeast Ohio",
    default_biome: "appalachian_autumn",
    center_lng: -81.55,
    center_lat: 41.26,
    trail_count: 78,
    signature_count: 10,
  },
];

const StoreContext = createContext<TrailclaimStoreValue | null>(null);

export function FieldJournal({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return <OwnerJournal key={user?.id ?? "guest"}>{children}</OwnerJournal>;
}
function OwnerJournal({ children }: { children: ReactNode }) {
  const { user, profile, updateProfile, syncing } = useAuth();
  const ownerKey = CACHE_KEY + ":" + (user?.id ?? "guest");
  const [parks, setParks] = useState<ParkCluster[]>(DEFAULT_PARKS);
  const [signatureTrails, setSignatureTrails] = useState<Trail[]>([]);
  const [hikes, setHikes] = useState<HikeRecord[]>([]);
  const [rocks, setRocks] = useState<RockSpecimen[]>([]);
  const [savedTrailIds, setSavedTrailIds] = useState<string[]>([]);
  const [friendships, setFriendships] = useState<FriendshipRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [liveWeather, setLiveWeather] = useState<TrailWeather | null>(null);
  const [localParkId, setLocalParkId] = useState<string>("angeles");

  const activeParkId = profile?.active_park_id || localParkId;
  const activePark = useMemo(
    () => parks.find((p) => p.park_id === activeParkId) ?? parks[0] ?? DEFAULT_PARKS[0],
    [parks, activeParkId],
  );

  // Load offline snapshot immediately on cold boot
  useEffect(() => {
    void AsyncStorage.getItem(ownerKey)
      .then((raw) => {
        if (!raw) return;
        const c = JSON.parse(raw) as Partial<CachedState>;
        if (c.parks?.length) setParks(c.parks);
        if (c.signatureTrails?.length) setSignatureTrails(c.signatureTrails);
        if (Array.isArray(c.hikes)) setHikes(c.hikes);
        if (Array.isArray(c.rocks)) setRocks(c.rocks);
        if (Array.isArray(c.savedTrailIds)) setSavedTrailIds(c.savedTrailIds);
      })
      .catch(() => {});
  }, []);

  const refreshSocialBadges = useCallback(async () => {
    if (!user) {
      setFriendships([]);
      setUnreadCount(0);
      return;
    }
    const [fs, unread] = await Promise.all([
      fetchFriendships(user.id),
      fetchUnreadMessageCount(user.id),
    ]);
    setFriendships(fs);
    setUnreadCount(unread);
  }, [user]);

  const refreshAll = useCallback(async () => {
    const [parkRows, sigRows] = await Promise.all([
      fetchParkClusters(),
      fetchTrailsInViewport({ limit: 80 }),
    ]);
    if (parkRows.length) setParks(parkRows);
    if (sigRows.length) setSignatureTrails(sigRows);

    if (!user) {
      setHikes([]);
      setRocks([]);
      setSavedTrailIds([]);
      setFriendships([]);
      setUnreadCount(0);
      return;
    }

    const [myHikes, myRocks, saved, fs, unread] = await Promise.all([
      fetchUserHikes(user.id),
      fetchRockCollection(user.id),
      fetchSavedTrailIds(),
      fetchFriendships(user.id),
      fetchUnreadMessageCount(user.id),
    ]);

    setHikes(myHikes);
    setRocks(myRocks);
    setSavedTrailIds(saved);
    setFriendships(fs);
    setUnreadCount(unread);

    void AsyncStorage.setItem(
      ownerKey,
      JSON.stringify({
        parks: parkRows.length ? parkRows : parks,
        signatureTrails: sigRows.length ? sigRows : signatureTrails,
        hikes: myHikes,
        rocks: myRocks,
        savedTrailIds: saved,
      } satisfies CachedState),
    );
  }, [user]);

  useEffect(() => {
    if (!syncing) void refreshAll();
  }, [refreshAll, syncing]);

  // Real-time subscription for incoming DMs & friend requests -> updates Home unread badge live!
  useEffect(() => {
    if (!supabase || !user) return;
    const channel = supabase
      .channel(`trailclaim-badges-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `recipient_id=eq.${user.id}`,
        },
        () => void refreshSocialBadges(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "friendships",
          filter: `addressee_id=eq.${user.id}`,
        },
        () => void refreshSocialBadges(),
      )
      .subscribe();

    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void refreshAll();
    });
    return () => {
      void supabase?.removeChannel(channel);
      sub.remove();
    };
  }, [user, refreshAll, refreshSocialBadges]);

  // Fetch live Open-Meteo weather + AQI/UV for active park -> drives Living Home Biome & atmosphere!
  useEffect(() => {
    let alive = true;
    void fetchTrailWeather(`park:${activePark.park_id}`, [
      activePark.center_lng,
      activePark.center_lat,
    ]).then((wx) => {
      if (alive && wx) setLiveWeather(wx);
    });
    return () => {
      alive = false;
    };
  }, [activePark.park_id, activePark.center_lng, activePark.center_lat]);

  const livingBiome = useMemo(
    () =>
      resolveLivingBiome(
        profile?.home_biome ?? activePark.default_biome,
        profile?.auto_weather_biome ?? true,
        liveWeather,
        activePark.park_id,
      ),
    [
      profile?.home_biome,
      profile?.auto_weather_biome,
      liveWeather,
      activePark.park_id,
      activePark.default_biome,
    ],
  );

  const atmosphere = useMemo(
    () => classifyAtmosphere(liveWeather, livingBiome.id),
    [liveWeather, livingBiome.id],
  );

  const daylight = useMemo(() => classifyDaylight(liveWeather), [liveWeather]);

  const claimedTrailIds = useMemo(() => {
    const ids = new Set<string>();
    for (const h of hikes) {
      if (!h.is_custom && h.trail_id && h.gps_verified) {
        ids.add(h.trail_id);
      }
    }
    return [...ids];
  }, [hikes]);

  const isClaimed = useCallback(
    (trailId: string) => claimedTrailIds.includes(trailId),
    [claimedTrailIds],
  );

  // Honest Signature-10 Park Crown % (0% for brand new accounts, +10% per verified Signature trail!)
  const parkClaimPercent = useCallback(
    (parkId: string) => {
      const sigIds = new Set(
        signatureTrails
          .filter((t) => t.park_id === parkId && t.is_signature_10)
          .map((t) => t.id),
      );
      const denom = Math.max(1, sigIds.size || 10);
      let hits = 0;
      for (const tid of claimedTrailIds) {
        if (sigIds.has(tid)) hits++;
      }
      return Math.min(100, Math.round((hits / denom) * 100));
    },
    [signatureTrails, claimedTrailIds],
  );

  const chooseActivePark = useCallback(
    (parkId: string) => {
      setLocalParkId(parkId);
      if (user) void updateProfile({ active_park_id: parkId });
    },
    [user, updateProfile],
  );

  const toggleBookmark = useCallback(
    async (trailId: string) => {
      if (!user) return;
      const cur = savedTrailIds.includes(trailId);
      setSavedTrailIds((prev) =>
        cur ? prev.filter((x) => x !== trailId) : [trailId, ...prev],
      );
      await toggleSavedTrail(user.id, trailId, cur);
    },
    [user, savedTrailIds],
  );

  const addLocalHikeOptimistic = useCallback((hike: HikeRecord) => {
    setHikes((prev) => [hike, ...prev.filter((x) => x.id !== hike.id)]);
  }, []);

  const pendingFriendCount = useMemo(
    () => friendships.filter((f) => f.direction === "incoming").length,
    [friendships],
  );

  const value: TrailclaimStoreValue = {
    parks,
    activePark,
    signatureTrails,
    hikes,
    rocks,
    savedTrailIds,
    friendships,
    unreadCount,
    pendingFriendCount,
    liveWeather,
    livingBiome,
    atmosphere,
    daylight,
    claimedTrailIds,
    isClaimed,
    parkClaimPercent,
    chooseActivePark,
    toggleBookmark,
    refreshAll,
    refreshSocialBadges,
    addLocalHikeOptimistic,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useTrailclaimStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("Missing Trailclaim FieldJournal provider");
  return ctx;
}
