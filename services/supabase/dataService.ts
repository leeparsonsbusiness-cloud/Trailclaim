import { castleEnabled } from "../../stronghold/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./client";
import { dispatchPush } from "../notifications/push";
import type {
  ActivityItem,
  CampfireEvent,
  DirectMessage,
  EventComment,
  FriendshipRow,
  HikeRecord,
  LeaderboardEntry,
  OfflineRockQueueItem,
  ParkCluster,
  PublicShareRecord,
  RockHuntItem,
  RockSpecimen,
  Trail,
  TrailCondition,
  UserProfile,
} from "../../types/schema";
import type { Point } from "../../data/hikes";

const OFFLINE_ROCK_QUEUE_KEY = "trailclaim:offline_rocks:v1";

function toWktLineString(track: Point[]): string | null {
  if (track.length < 2) return null;
  const coords = track.map(([lng, lat]) => `${lng} ${lat}`).join(", ");
  return `SRID=4326;LINESTRING(${coords})`;
}

function normalizeTrailRow(row: Record<string, unknown>): Trail {
  const coords = Array.isArray(row.route_coords)
    ? (row.route_coords as Array<[number, number]>)
    : undefined;
  const rockHunt = Array.isArray(row.rock_hunt)
    ? (row.rock_hunt as RockHuntItem[])
    : [];
  const elevProf = Array.isArray(row.elevation_profile)
    ? (row.elevation_profile as number[])
    : [];
  return {
    id: String(row.id),
    park_id: String(row.park_id),
    park_name: row.park_name ? String(row.park_name) : undefined,
    name: String(row.name),
    area_name: row.area_name ? String(row.area_name) : null,
    city: row.city ? String(row.city) : null,
    state: row.state ? String(row.state) : null,
    distance_mi: Number(row.distance_mi ?? 0),
    elevation_gain_ft: Number(row.elevation_gain_ft ?? 0),
    summit_elevation_ft:
      row.summit_elevation_ft != null ? Number(row.summit_elevation_ft) : null,
    biome_id: (row.biome_id as Trail["biome_id"]) || "high_sierra",
    is_summit: Boolean(row.is_summit),
    is_signature_10: Boolean(row.is_signature_10),
    difficulty: (row.difficulty as Trail["difficulty"]) || "moderate",
    condition_note: String(row.condition_note || "Check recent hiker reports."),
    expected_rocks: Array.isArray(row.expected_rocks)
      ? (row.expected_rocks as string[])
      : rockHunt.map((r) => r.name),
    rock_hunt: rockHunt,
    geology_unit: row.geology_unit ? String(row.geology_unit) : null,
    geology_age: row.geology_age ? String(row.geology_age) : null,
    elevation_profile: elevProf,
    offline_pack_mb: Number(row.offline_pack_mb ?? 4.2),
    head_lng: row.head_lng != null ? Number(row.head_lng) : coords?.[0]?.[0],
    head_lat: row.head_lat != null ? Number(row.head_lat) : coords?.[0]?.[1],
    route_coords: coords,
    data_source: row.data_source ? String(row.data_source) : null,
  };
}

// ---------- TRAILS & SPATIAL VIEWPORT ----------

export async function fetchParkClusters(): Promise<ParkCluster[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc("get_park_clusters");
  if (error || !Array.isArray(data)) return [];
  return data.map((r: Record<string, unknown>) => ({
    park_id: String(r.park_id),
    name: String(r.name),
    region: String(r.region),
    default_biome: (r.default_biome as ParkCluster["default_biome"]) || "high_sierra",
    center_lng: Number(r.center_lng ?? -118.08),
    center_lat: Number(r.center_lat ?? 34.28),
    trail_count: Number(r.trail_count ?? 0),
    signature_count: Number(r.signature_count ?? 10),
  }));
}

export async function fetchTrailsInViewport(params: {
  bounds?: [number, number, number, number] | null;
  search?: string;
  difficulty?: string;
  parkId?: string;
  limit?: number;
}): Promise<Trail[]> {
  if (!supabase) return [];
  const { bounds, search = "", difficulty = "", parkId = "", limit = 45 } = params;
  const { data, error } = await supabase.rpc("get_trails_in_viewport", {
    p_west: bounds ? bounds[0] : null,
    p_south: bounds ? bounds[1] : null,
    p_east: bounds ? bounds[2] : null,
    p_north: bounds ? bounds[3] : null,
    p_search: search,
    p_difficulty: difficulty,
    p_park_id: parkId,
    p_limit: limit,
  });
  if (error || !Array.isArray(data)) return [];
  return data.map((r) => normalizeTrailRow(r as Record<string, unknown>));
}

export async function fetchTrailDetail(trailId: string): Promise<Trail | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("get_trail_detail", {
    p_trail_id: trailId,
  });
  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) return null;
  return normalizeTrailRow(row as Record<string, unknown>);
}

export async function enrichTrailOnDemand(trailId: string): Promise<{
  geology_unit?: string | null;
  geology_age?: string | null;
  rock_hunt?: RockHuntItem[];
  elevation_profile?: number[];
  elevation_gain_ft?: number;
  summit_elevation_ft?: number | null;
} | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.functions.invoke("enrich-trail", {
      body: { trail_id: trailId },
    });
    if (error || !data) return null;
    return data;
  } catch {
    return null;
  }
}

export async function fetchLiveGeologyForPoint(
  lat: number,
  lng: number,
): Promise<{
  geology_unit: string | null;
  geology_age: string | null;
  rock_hunt: RockHuntItem[];
} | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.functions.invoke("enrich-trail", {
      body: { lat, lng },
    });
    if (error || !data) return null;
    return {
      geology_unit: data.geology_unit ?? null,
      geology_age: data.geology_age ?? null,
      rock_hunt: Array.isArray(data.rock_hunt) ? data.rock_hunt : [],
    };
  } catch {
    return null;
  }
}

// ---------- BOOKMARKS ("WANT TO HIKE") ----------

export async function fetchSavedTrailIds(): Promise<string[]> {
  if (!supabase) return [];
  const { data } = await supabase.from("saved_trails").select("trail_id");
  return (data ?? []).map((r) => String(r.trail_id));
}

export async function toggleSavedTrail(
  userId: string,
  trailId: string,
  currentlySaved: boolean,
): Promise<boolean> {
  if (!supabase) return currentlySaved;
  if (currentlySaved) {
    await supabase
      .from("saved_trails")
      .delete()
      .eq("user_id", userId)
      .eq("trail_id", trailId);
    return false;
  }
  await supabase.from("saved_trails").insert({ user_id: userId, trail_id: trailId });
  return true;
}

// ---------- HIKES & VERIFICATION ----------

export async function fetchUserHikes(userId?: string): Promise<HikeRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc("get_user_hikes", {
    p_user_id: userId ?? null,
  });
  if (error || !Array.isArray(data)) return [];
  return data.map((r: Record<string, unknown>) => ({
    id: String(r.id),
    user_id: String(r.user_id),
    trail_id: r.trail_id ? String(r.trail_id) : null,
    trail_name: String(r.trail_name || r.custom_name || "Personal Trail"),
    park_id: r.park_id ? String(r.park_id) : null,
    is_custom: Boolean(r.is_custom),
    custom_name: r.custom_name ? String(r.custom_name) : null,
    distance_mi: Number(r.distance_mi ?? 0),
    elevation_gain_ft: Number(r.elevation_gain_ft ?? 0),
    duration_sec: Number(r.duration_sec ?? 0),
    route_coverage_pct: Number(r.route_coverage_pct ?? 0),
    gps_verified: Boolean(r.gps_verified),
    summit_reached: Boolean(r.summit_reached),
    status: (r.status as HikeRecord["status"]) || "personal",
    rocks_found: Array.isArray(r.rocks_found) ? (r.rocks_found as string[]) : [],
    completed_at: String(r.completed_at),
    track_coords: Array.isArray(r.track_coords)
      ? (r.track_coords as Array<[number, number]>)
      : [],
  }));
}

export async function saveAndVerifyHike(input: {
  id: string;
  userId: string;
  trailId: string | null;
  isCustom: boolean;
  customName?: string;
  distanceMi: number;
  elevationGainFt: number;
  durationSec: number;
  maxSpeedMph: number;
  track: Point[];
  rocksFound: string[];
  completedAt: number;
}): Promise<{
  hikeId?: string;
  synced: boolean;
  gpsVerified: boolean;
  routeCoveragePct: number;
  summitReached: boolean;
  status: "verified" | "partial" | "personal";
  error?: string;
}> {
  if (!supabase) {
    return {
      synced: false,
      gpsVerified: false,
      routeCoveragePct: 0,
      summitReached: false,
      status: input.isCustom ? "personal" : "partial",
    };
  }

  const wkt = toWktLineString(input.track);
  const { data: inserted, error } = await supabase
    .from("hikes")
    .insert({
      id: input.id,
      started_at: new Date(
        input.completedAt - input.durationSec * 1000,
      ).toISOString(),
      user_id: input.userId,
      trail_id: input.isCustom ? null : input.trailId,
      is_custom: input.isCustom,
      custom_name: input.isCustom ? (input.customName || "Personal Trail") : null,
      distance_mi: Number(input.distanceMi.toFixed(3)),
      elevation_gain_ft: Math.max(0, Math.round(input.elevationGainFt)),
      duration_sec: Math.max(0, Math.round(input.durationSec)),
      max_speed_mph: Number(input.maxSpeedMph.toFixed(2)),
      track: wkt,
      rocks_found: input.rocksFound,
      status: input.isCustom ? "personal" : "partial",
      completed_at: new Date(input.completedAt).toISOString(),
      is_offline_synced: true,
    })
    .select("id")
    .single();

  const saved =
    error?.code === "23505"
      ? (
          await supabase
            .from("hikes")
            .select("id,gps_verified,route_coverage_pct,summit_reached,status")
            .eq("id", input.id)
            .eq("user_id", input.userId)
            .maybeSingle()
        ).data
      : null;
  const hike = inserted ?? saved;
  if (saved?.gps_verified)
    return {
      hikeId: saved.id,
      synced: true,
      gpsVerified: true,
      routeCoveragePct: saved.route_coverage_pct,
      summitReached: saved.summit_reached,
      status: "verified",
    };
  if (!hike) {
    return {
      synced: false,
      gpsVerified: false,
      routeCoveragePct: 0,
      summitReached: false,
      status: input.isCustom ? "personal" : "partial",
      error: error?.message,
    };
  }

  if (input.isCustom) {
    return {
      hikeId: hike.id,
      synced: true,
      gpsVerified: false,
      routeCoveragePct: 0,
      summitReached: false,
      status: "personal",
    };
  }

  const { data: verified, error: verificationError } = await supabase.rpc(
    "verify_hike_claim",
    {
      p_hike_id: hike.id,
    },
  );
  const row = Array.isArray(verified) ? verified[0] : verified;
  return {
    hikeId: hike.id,
    synced: !verificationError && !!row,
    gpsVerified: Boolean(row?.gps_verified),
    routeCoveragePct: Number(row?.route_coverage_pct ?? 0),
    summitReached: Boolean(row?.summit_reached),
    status: (row?.status as "verified" | "partial" | "personal") || "partial",
  };
}

export async function renameHike(hikeId: string, newName: string): Promise<void> {
  if (!supabase) return;
  await supabase
    .from("hikes")
    .update({ custom_name: newName.trim() })
    .eq("id", hikeId);
}

export async function deleteHike(hikeId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from("hikes").delete().eq("id", hikeId);
}

// ---------- STORAGE IMAGE UPLOAD (AVATARS & ROCK PHOTOS) ----------

export async function uploadImageToBucket(
  bucket: "avatars" | "rock-photos",
  userId: string,
  localUri: string,
): Promise<string | null> {
  if (!supabase) return null;
  try {
    const arrayBuffer = localUri.startsWith("data:")
      ? Uint8Array.from(atob(localUri.slice(localUri.indexOf(",") + 1)), (c) =>
          c.charCodeAt(0),
        ).buffer
      : await (await fetch(localUri)).arrayBuffer();
    const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error } = await supabase.storage
      .from(bucket)
      .upload(path, arrayBuffer, {
        contentType: "image/jpeg",
        upsert: true,
      });
    if (error) return null;
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  } catch {
    return null;
  }
}

// ---------- REAL AI ROCK SCANNER & COLLECTION ----------

export interface RockIdentifyResponse {
  is_rock?: boolean;
  rock_name?: string;
  confidence?: number;
  category?: string;
  rarity?: string;
  geology_unit?: string | null;
  geology_age?: string | null;
  geology_note?: string;
  matched_hunt_name?: string | null;
  second_guess?: string | null;
  tie_breaker_tip?: string | null;
  error?: string;
  message?: string;
  detail?: string;
  gemini_status?: number;
  isOffline?: boolean;
}

export async function identifyRockWithAi(input: {
  captureId: string;
  capturedAt: number;
  userId: string;
  live: boolean;
  photoBase64: string;
  mimeType?: string;
  secondaryPhotoBase64?: string | null;
  secondaryMimeType?: string;
  lat: number | null;
  lng: number | null;
  trailId?: string | null;
  expectedRocks?: string[];
  fieldClues?: string[];
}): Promise<RockIdentifyResponse> {
  if (!supabase) return { error: "Supabase not configured", isOffline: true };
  try {
    const { data, error } = await supabase.functions.invoke("identify-rock", {
      body: {
        ...(castleEnabled
          ? {
              capture_id: input.captureId,
              captured_at: input.capturedAt,
              live_hike: input.live,
              owner_id: input.userId,
            }
          : {}),
        photo_base64: input.photoBase64,
        mime_type: input.mimeType || "image/jpeg",
        ...(input.secondaryPhotoBase64
          ? {
              secondary_photo_base64: input.secondaryPhotoBase64,
              secondary_mime_type: input.secondaryMimeType || "image/jpeg",
            }
          : {}),
        lat: input.lat,
        lng: input.lng,
        trail_id: input.trailId ?? null,
        expected_rocks: input.expectedRocks ?? [],
        field_clues: input.fieldClues ?? [],
      },
    });
    if (error) {
      // Extract real JSON error payload from Supabase FunctionsHttpError if available
      let serverErr = "";
      let serverStatus: number | undefined;
      let detail = "";
      const errObj = error as unknown as {
        name?: string;
        message?: string;
        context?: { status?: number; json?: () => Promise<Record<string, unknown>> };
      };
      if (errObj.context) {
        serverStatus = errObj.context.status;
        if (typeof errObj.context.json === "function") {
          try {
            const parsed = await errObj.context.json();
            if (typeof parsed?.error === "string") serverErr = parsed.error;
            if (typeof parsed?.detail === "string") detail = parsed.detail;
            if (typeof parsed?.gemini_status === "number") {
              serverStatus = parsed.gemini_status;
            }
          } catch {
            // ignore non-JSON body
          }
        }
      }
      const isFetchFailure =
        errObj.name === "FunctionsFetchError" ||
        /network|fetch|offline|timed out|failed to send/i.test(
          errObj.message ?? "",
        );
      return {
        error: serverErr || errObj.message || "AI Rock Scanner unavailable",
        detail: detail || undefined,
        gemini_status: serverStatus,
        isOffline:
          isFetchFailure ||
          (serverStatus === 503 && serverErr.startsWith("Cannot verify scan")),
      };
    }
    return (data ?? {}) as RockIdentifyResponse;
  } catch (e) {
    const msg = String(e);
    return {
      error: msg,
      isOffline: /network|fetch|offline|timed out/i.test(msg),
    };
  }
}

export async function saveRockSpecimen(input: {
  captureId: string;
  capturedAt: number;
  userId: string;
  trailId: string | null;
  parkId?: string | null;
  publicHighlights?: boolean;
  hikeId?: string | null;
  rockName: string;
  category?: string | null;
  rarity?: string;
  confidence?: number | null;
  geologyUnit?: string | null;
  geologyAge?: string | null;
  geologyNote?: string | null;
  photoUri?: string | null;
  lat?: number | null;
  lng?: number | null;
  matchedHunt?: boolean;
  notes?: string;
}): Promise<RockSpecimen | null> {
  if (!supabase) return null;
  const existing = async () =>
    (
      await supabase!
        .from("real_rock_collection")
        .select("*")
        .eq("user_id", input.userId)
        .eq("id", input.captureId)
        .maybeSingle()
    ).data as RockSpecimen | null;
  const previous = await existing();
  if (previous) return previous;
  let photoUrl: string | null = null;
  if (input.photoUri) {
    photoUrl = input.photoUri.startsWith("http")
      ? input.photoUri
      : await uploadImageToBucket("rock-photos", input.userId, input.photoUri);
  }
  if (input.photoUri && !photoUrl) return null;
  const fuzzed =
    input.lat != null && input.lng != null
      ? `${Math.abs(input.lat).toFixed(2)}° ${input.lat >= 0 ? "N" : "S"}, ${Math.abs(input.lng).toFixed(2)}° ${input.lng >= 0 ? "E" : "W"}`
      : null;

  const { data, error } = await supabase
    .from("real_rock_collection")
    .insert({
      id: input.captureId,
      observed_at: new Date(input.capturedAt).toISOString(),
      user_id: input.userId,
      trail_id: input.trailId,
      hike_id: input.hikeId ?? null,
      rock_name: input.rockName,
      category: input.category ?? null,
      rarity: input.rarity ?? "Common",
      confidence: input.confidence ?? null,
      geology_unit: input.geologyUnit ?? null,
      geology_age: input.geologyAge ?? null,
      geology_note: input.geologyNote ?? null,
      photo_path: photoUrl,
      fuzzed_zone: fuzzed,
      exact_point:
        input.lat != null && input.lng != null
          ? `SRID=4326;POINT(${input.lng} ${input.lat})`
          : null,
      matched_hunt: Boolean(input.matchedHunt),
      notes: input.notes ?? null,
    })
    .select("*")
    .single();

  if (error?.code === "23505") return existing();
  if (error || !data) return null;

  // Post milestone to Activity Feed (respecting user's opt-in Park Pulse visibility)
  if (input.rarity === "Rare" || input.rarity === "Uncommon" || input.rarity === "Super Rare") {
    await supabase.from("activity_feed").insert({
      user_id: input.userId,
      kind: "rare_rock",
      trail_id: input.trailId,
      park_id: input.parkId ?? null,
      visibility: input.publicHighlights === false ? "friends" : "public",
      rock_id: data.id,
      summary: `Identified ${input.rockName} (${input.rarity})`,
      metadata: {
        rock_name: input.rockName,
        rarity: input.rarity,
        geology_unit: input.geologyUnit,
        photo_path: photoUrl,
      },
    });
  }

  return data as RockSpecimen;
}

export async function fetchRockCollection(userId?: string): Promise<RockSpecimen[]> {
  if (!supabase) return [];
  const { data: rpcData, error: rpcErr } = await supabase.rpc(
    "get_rock_collection_with_coords",
    { p_user_id: userId ?? null },
  );
  if (!rpcErr && Array.isArray(rpcData)) {
    return rpcData.map((r: Record<string, unknown>) => ({
      ...(r as unknown as RockSpecimen),
      exact_lat: r.exact_lat != null ? Number(r.exact_lat) : null,
      exact_lng: r.exact_lng != null ? Number(r.exact_lng) : null,
    }));
  }
  let q = supabase
    .from("real_rock_collection")
    .select("*")
    .order("observed_at", { ascending: false })
    .limit(200);
  if (userId) q = q.eq("user_id", userId);
  const { data } = await q;
  return (data ?? []) as RockSpecimen[];
}

export async function updateRockNotes(rockId: string, notes: string): Promise<void> {
  if (!supabase) return;
  await supabase.from("real_rock_collection").update({ notes }).eq("id", rockId);
}

export async function deleteRockSpecimen(rockId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from("real_rock_collection").delete().eq("id", rockId);
}

// Offline rock photo queue (saves locally when no cell service, auto-scans when online)
// Only reveal and send records created under the current authenticated account.
// v1 entries lack any owner. Leave those bytes in place for explicit recovery.
const rockKey = (uid: string) => OFFLINE_ROCK_QUEUE_KEY + ":" + uid;
export async function listOfflineRockQueue(
  uid?: string,
): Promise<OfflineRockQueueItem[]> {
  if (!uid) return [];
  const raw = await AsyncStorage.getItem(rockKey(uid));
  return raw
    ? (JSON.parse(raw) as OfflineRockQueueItem[]).filter(
        (r) => r.userId === uid,
      )
    : [];
}
let pendingWrites = Promise.resolve();
function editQueue(
  uid: string,
  edit: (entries: OfflineRockQueueItem[]) => OfflineRockQueueItem[],
) {
  const write = pendingWrites.then(async () => {
    const entries = await listOfflineRockQueue(uid);
    await AsyncStorage.setItem(rockKey(uid), JSON.stringify(edit(entries)));
  });
  pendingWrites = write.catch(() => {});
  return write;
}
export function enqueueOfflineRockScan(item: OfflineRockQueueItem) {
  return editQueue(item.userId, (rows) => [
    item,
    ...rows.filter((x) => x.localId !== item.localId),
  ]);
}
export function removeOfflineRockScan(uid: string, id: string) {
  return editQueue(uid, (rows) => rows.filter((x) => x.localId !== id));
}

// ---------- SOCIAL: PROFILES, FRIENDS, REAL-TIME MESSAGES & PUSH ----------

export async function searchHikerProfiles(
  query: string,
  excludeUserId: string,
): Promise<UserProfile[]> {
  if (!supabase) return [];
  const clean = query.trim().replace(/^@/, "");
  let q = supabase
    .from("profiles")
    .select("*")
    .neq("id", excludeUserId)
    .limit(20);
  if (clean) {
    q = q.or(`handle.ilike.%${clean}%,display_name.ilike.%${clean}%`);
  }
  const { data } = await q;
  return (data ?? []) as UserProfile[];
}

export async function fetchFriendships(myUserId: string): Promise<FriendshipRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("friendships")
    .select("*")
    .or(`requester_id.eq.${myUserId},addressee_id.eq.${myUserId}`)
    .neq("status", "blocked")
    .order("created_at", { ascending: false });
  if (error || !data?.length) return [];

  const otherIds = data.map((r) =>
    r.requester_id === myUserId ? r.addressee_id : r.requester_id,
  );
  const { data: profiles } = await supabase
    .from("profiles")
    .select("*")
    .in("id", otherIds);
  const map = new Map((profiles ?? []).map((p) => [p.id, p as UserProfile]));

  return data
    .map((r) => {
      const otherId = r.requester_id === myUserId ? r.addressee_id : r.requester_id;
      const other = map.get(otherId);
      if (!other) return null;
      const direction: FriendshipRow["direction"] =
        r.status === "accepted"
          ? "accepted"
          : r.addressee_id === myUserId
            ? "incoming"
            : "outgoing";
      return {
        id: r.id,
        requester_id: r.requester_id,
        addressee_id: r.addressee_id,
        status: r.status,
        created_at: r.created_at,
        other_profile: other,
        direction,
      } satisfies FriendshipRow;
    })
    .filter((x): x is FriendshipRow => Boolean(x));
}

export async function sendFriendRequest(
  myProfile: UserProfile,
  targetUserId: string,
): Promise<{ error?: string }> {
  if (!supabase) return { error: "Offline" };
  const { error } = await supabase.from("friendships").insert({
    requester_id: myProfile.id,
    addressee_id: targetUserId,
    status: "pending",
  });
  if (error) return { error: error.message };
  void dispatchPush({
    recipient_user_id: targetUserId,
    kind: "friend_request",
    title: "New Trailclaim Friend Request",
    body: `${myProfile.display_name} (@${myProfile.handle ?? "hiker"}) wants to connect on Campfire.`,
    data: { route: "Campfire", tab: 0 },
  });
  return {};
}

export async function respondFriendRequest(
  myProfile: UserProfile,
  friendship: FriendshipRow,
  accept: boolean,
): Promise<void> {
  if (!supabase) return;
  if (!accept) {
    await supabase.from("friendships").delete().eq("id", friendship.id);
    return;
  }
  await supabase
    .from("friendships")
    .update({ status: "accepted", updated_at: new Date().toISOString() })
    .eq("id", friendship.id);
  void dispatchPush({
    recipient_user_id: friendship.requester_id,
    kind: "friend_accepted",
    title: "Friend Request Accepted",
    body: `${myProfile.display_name} accepted your friend request!`,
    data: { route: "Campfire", tab: 0, friendId: myProfile.id },
  });
}

export async function removeFriend(friendshipId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from("friendships").delete().eq("id", friendshipId);
}

export async function fetchThreadMessages(
  myUserId: string,
  friendId: string,
): Promise<DirectMessage[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from("messages")
    .select("*")
    .or(
      `and(sender_id.eq.${myUserId},recipient_id.eq.${friendId}),and(sender_id.eq.${friendId},recipient_id.eq.${myUserId})`,
    )
    .order("created_at", { ascending: true })
    .limit(120);
  return (data ?? []) as DirectMessage[];
}

export async function markThreadRead(
  myUserId: string,
  friendId: string,
): Promise<void> {
  if (!supabase) return;
  await supabase
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("sender_id", friendId)
    .eq("recipient_id", myUserId)
    .is("read_at", null);
}

export async function fetchUnreadMessageCount(myUserId: string): Promise<number> {
  if (!supabase) return 0;
  const { count } = await supabase
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", myUserId)
    .is("read_at", null);
  return count ?? 0;
}

export async function sendDirectMessage(input: {
  myProfile: UserProfile;
  recipientId: string;
  body: string;
  attachmentType?: "rock" | "trail" | null;
  attachmentId?: string | null;
  attachmentMeta?: Record<string, unknown> | null;
}): Promise<{ message?: DirectMessage; error?: string }> {
  if (!supabase) return { error: "Offline" };
  const text = input.body.trim();
  if (!text) return { error: "Message cannot be empty." };

  const { data, error } = await supabase
    .from("messages")
    .insert({
      sender_id: input.myProfile.id,
      recipient_id: input.recipientId,
      body: text,
      attachment_type: input.attachmentType ?? null,
      attachment_id: input.attachmentId ?? null,
      attachment_meta: input.attachmentMeta ?? null,
    })
    .select("*")
    .single();

  if (error || !data) return { error: error?.message ?? "Failed to send." };

  void dispatchPush({
    recipient_user_id: input.recipientId,
    kind: "message",
    title: input.myProfile.display_name,
    body:
      input.attachmentType === "rock"
        ? `Shared a rock specimen: ${text}`
        : input.attachmentType === "trail"
          ? `Shared a trail: ${text}`
          : text,
    data: {
      route: "Campfire",
      tab: 0,
      friendId: input.myProfile.id,
    },
  });

  return { message: data as DirectMessage };
}

// ---------- CAMPFIRE EVENTS, CONDITIONS, FEED & LEADERBOARD ----------

export async function fetchCampfireEvents(myUserId: string): Promise<CampfireEvent[]> {
  if (!supabase) return [];
  const { data: rows } = await supabase
    .from("events")
    .select("*, trails(name)")
    .gte("starts_at", new Date(Date.now() - 12 * 3600000).toISOString())
    .order("starts_at", { ascending: true })
    .limit(50);
  if (!rows?.length) return [];

  const hostIds = [...new Set(rows.map((r) => r.host_id))];
  const eventIds = rows.map((r) => r.id);
  const [{ data: hosts }, { data: rsvps }] = await Promise.all([
    supabase.from("profiles").select("*").in("id", hostIds),
    supabase.from("event_rsvps").select("*").in("event_id", eventIds),
  ]);
  const hostMap = new Map((hosts ?? []).map((h) => [h.id, h as UserProfile]));

  return rows.map((r) => {
    const h = hostMap.get(r.host_id);
    const list = (rsvps ?? []).filter((x) => x.event_id === r.id);
    const trailJoin = r.trails as { name?: string } | null;
    return {
      id: r.id,
      host_id: r.host_id,
      host_name: h?.display_name ?? "Hiker",
      host_handle: h?.handle ?? null,
      host_avatar: h?.avatar_url ?? null,
      title: r.title,
      trail_id: r.trail_id,
      trail_name: trailJoin?.name ?? null,
      park_id: r.park_id,
      starts_at: r.starts_at,
      meetup_note: r.meetup_note ?? "",
      visibility: r.visibility,
      rsvp_count: list.length,
      user_going: list.some((x) => x.user_id === myUserId),
    };
  });
}

export async function createCampfireEvent(input: {
  hostId: string;
  title: string;
  trailId?: string | null;
  parkId?: string | null;
  startsAtIso: string;
  meetupNote: string;
  visibility: "friends" | "public";
}): Promise<{ error?: string }> {
  if (!supabase) return { error: "Offline" };
  const { error } = await supabase.from("events").insert({
    host_id: input.hostId,
    title: input.title.trim(),
    trail_id: input.trailId ?? null,
    park_id: input.parkId ?? null,
    starts_at: input.startsAtIso,
    meetup_note: input.meetupNote.trim(),
    visibility: input.visibility,
  });
  return error ? { error: error.message } : {};
}

export async function toggleEventRsvp(
  myProfile: UserProfile,
  event: CampfireEvent,
): Promise<boolean> {
  if (!supabase) return event.user_going;
  if (event.user_going) {
    await supabase
      .from("event_rsvps")
      .delete()
      .eq("event_id", event.id)
      .eq("user_id", myProfile.id);
    return false;
  }
  await supabase
    .from("event_rsvps")
    .insert({ event_id: event.id, user_id: myProfile.id });
  if (event.host_id !== myProfile.id) {
    void dispatchPush({
      recipient_user_id: event.host_id,
      kind: "event_rsvp",
      title: "New Event RSVP",
      body: `${myProfile.display_name} is going to "${event.title}"!`,
      data: { route: "Campfire", tab: 1 },
    });
  }
  return true;
}

export async function deleteCampfireEvent(eventId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from("events").delete().eq("id", eventId);
}

export async function fetchEventComments(eventId: string): Promise<EventComment[]> {
  if (!supabase) return [];
  const { data: rows } = await supabase
    .from("event_comments")
    .select("*")
    .eq("event_id", eventId)
    .order("created_at", { ascending: true })
    .limit(60);
  if (!rows?.length) return [];

  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data: profs } = await supabase
    .from("profiles")
    .select("id, display_name, handle, avatar_url")
    .in("id", userIds);
  const map = new Map((profs ?? []).map((p) => [p.id, p]));

  return rows.map((r) => {
    const p = map.get(r.user_id);
    return {
      id: r.id,
      event_id: r.event_id,
      user_id: r.user_id,
      author_name: p?.display_name ?? "Hiker",
      author_handle: p?.handle ?? null,
      author_avatar: p?.avatar_url ?? null,
      body: r.body,
      created_at: r.created_at,
    };
  });
}

export async function postEventComment(input: {
  myProfile: UserProfile;
  event: CampfireEvent;
  body: string;
}): Promise<{ comment?: EventComment; error?: string }> {
  if (!supabase) return { error: "Offline" };
  const clean = input.body.trim();
  if (!clean) return { error: "Write a comment first." };
  const { data, error } = await supabase
    .from("event_comments")
    .insert({
      event_id: input.event.id,
      user_id: input.myProfile.id,
      body: clean,
    })
    .select("*")
    .single();
  if (error || !data) return { error: error?.message ?? "Could not post comment." };

  if (input.event.host_id !== input.myProfile.id) {
    void dispatchPush({
      recipient_user_id: input.event.host_id,
      kind: "event_rsvp",
      title: `New comment on ${input.event.title}`,
      body: `${input.myProfile.display_name}: ${clean}`,
      data: { route: "Campfire", tab: 1 },
    });
  }

  return {
    comment: {
      id: data.id,
      event_id: data.event_id,
      user_id: data.user_id,
      author_name: input.myProfile.display_name,
      author_handle: input.myProfile.handle,
      author_avatar: input.myProfile.avatar_url,
      body: data.body,
      created_at: data.created_at,
    },
  };
}

export async function deleteEventComment(commentId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from("event_comments").delete().eq("id", commentId);
}

export async function fetchTrailConditions(trailId?: string): Promise<TrailCondition[]> {
  if (!supabase) return [];
  const since = new Date(Date.now() - 14 * 86400000).toISOString();
  let q = supabase
    .from("trail_conditions")
    .select("*, trails(name)")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(30);
  if (trailId) q = q.eq("trail_id", trailId);
  const { data: rows } = await q;
  if (!rows?.length) return [];

  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data: profs } = await supabase.from("profiles").select("id, display_name").in("id", userIds);
  const pMap = new Map((profs ?? []).map((p) => [p.id, p.display_name]));

  return rows.map((r) => ({
    id: r.id,
    trail_id: r.trail_id,
    trail_name: (r.trails as { name?: string } | null)?.name,
    user_id: r.user_id,
    author_name: pMap.get(r.user_id) ?? "Hiker",
    severity: r.severity,
    note: r.note,
    created_at: r.created_at,
  }));
}

export async function postTrailCondition(input: {
  trailId: string;
  userId: string;
  severity: "info" | "caution" | "closure";
  note: string;
}): Promise<{ error?: string }> {
  if (!supabase) return { error: "Offline" };
  const { error } = await supabase.from("trail_conditions").insert({
    trail_id: input.trailId,
    user_id: input.userId,
    severity: input.severity,
    note: input.note.trim(),
  });
  return error ? { error: error.message } : {};
}

export async function fetchActivityFeed(
  myUserId: string,
  options?: { scope?: "friends" | "park"; parkId?: string; friendIds?: string[] },
): Promise<ActivityItem[]> {
  if (!supabase) return [];
  let q = supabase
    .from("activity_feed")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(40);

  if (options?.scope === "park") {
    q = q.eq("visibility", "public");
    if (options.parkId) q = q.eq("park_id", options.parkId);
  } else if (options?.scope === "friends" && options.friendIds) {
    const allowed = [myUserId, ...options.friendIds];
    q = q.in("user_id", allowed);
  }

  const { data: rows } = await q;
  if (!rows?.length) return [];

  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const ids = rows.map((r) => r.id);
  const [{ data: profs }, { data: cheers }] = await Promise.all([
    supabase.from("profiles").select("*").in("id", userIds),
    supabase.from("activity_cheers").select("*").in("activity_id", ids),
  ]);
  const pMap = new Map((profs ?? []).map((p) => [p.id, p as UserProfile]));

  return rows.map((r) => {
    const u = pMap.get(r.user_id);
    const list = (cheers ?? []).filter((c) => c.activity_id === r.id);
    return {
      id: r.id,
      user_id: r.user_id,
      user_name: u?.display_name ?? "Hiker",
      user_handle: u?.handle ?? null,
      user_avatar: u?.avatar_url ?? null,
      kind: r.kind,
      trail_id: r.trail_id,
      hike_id: r.hike_id,
      rock_id: r.rock_id,
      park_id: r.park_id ?? null,
      visibility: r.visibility ?? "friends",
      summary: r.summary,
      metadata: (r.metadata as Record<string, unknown>) ?? {},
      created_at: r.created_at,
      cheer_count: list.length,
      user_cheered: list.some((c) => c.user_id === myUserId),
    };
  });
}

export async function toggleActivityCheer(
  myProfile: UserProfile,
  item: ActivityItem,
): Promise<boolean> {
  if (!supabase) return item.user_cheered;
  if (item.user_cheered) {
    await supabase
      .from("activity_cheers")
      .delete()
      .eq("activity_id", item.id)
      .eq("user_id", myProfile.id);
    return false;
  }
  await supabase
    .from("activity_cheers")
    .insert({ activity_id: item.id, user_id: myProfile.id });
  if (item.user_id !== myProfile.id) {
    void dispatchPush({
      recipient_user_id: item.user_id,
      kind: "cheer",
      title: "Trail Cheer!",
      body: `${myProfile.display_name} cheered your milestone: ${item.summary}`,
      data: { route: "Campfire", tab: 2 },
    });
  }
  return true;
}

export async function fetchFriendsLeaderboard(days = 90): Promise<LeaderboardEntry[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc("get_friends_leaderboard", {
    p_days: days,
  });
  if (error || !Array.isArray(data)) return [];
  return data.map((r: Record<string, unknown>) => ({
    user_id: String(r.user_id),
    display_name: String(r.display_name || "Hiker"),
    handle: r.handle ? String(r.handle) : null,
    avatar_url: r.avatar_url ? String(r.avatar_url) : null,
    claimed_trails: Number(r.claimed_trails ?? 0),
    total_miles: Number(r.total_miles ?? 0),
    total_gain_ft: Number(r.total_gain_ft ?? 0),
  }));
}

export async function deleteMyAccountRemote(): Promise<{ error?: string }> {
  if (!supabase) return { error: "Offline" };
  const { error } = await supabase.functions.invoke("delete-account");
  return error ? { error: error.message } : {};
}

// ---------- PARK REQUESTS ("REQUEST MY PARK") ----------

export async function submitParkRequest(input: {
  userId: string;
  parkName: string;
  stateRegion: string;
  favoriteTrail?: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: "Offline — try again with signal." };
  const parkName = input.parkName.trim();
  const stateRegion = input.stateRegion.trim();
  if (parkName.length < 2 || stateRegion.length < 2) {
    return { ok: false, error: "Enter both a park name and state/region." };
  }
  const { error } = await supabase.from("park_requests").insert({
    user_id: input.userId,
    park_name: parkName,
    state_region: stateRegion,
    favorite_trail: input.favoriteTrail?.trim() || null,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

// ---------- PUBLIC WEB SHARE CARDS (ZERO PII / ZERO LOGIN WALL) ----------

export async function upsertPublicShare(input: {
  slug: string;
  kind: "trail" | "rock" | "profile";
  ownerId: string;
  payload: Record<string, unknown>;
}): Promise<{ slug: string; error?: string }> {
  if (!supabase) return { slug: input.slug, error: "Offline" };
  const cleanSlug = input.slug.trim().toLowerCase().replace(/[^a-z0-9:_-]/g, "");
  const { error } = await supabase.from("public_shares").upsert(
    {
      slug: cleanSlug,
      kind: input.kind,
      owner_id: input.ownerId,
      payload: input.payload,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "slug" },
  );
  return error ? { slug: cleanSlug, error: error.message } : { slug: cleanSlug };
}

export async function fetchPublicShare(
  slug: string,
): Promise<PublicShareRecord | null> {
  if (!supabase) return null;
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;
  const { data, error } = await supabase
    .from("public_shares")
    .select("*")
    .eq("slug", cleanSlug)
    .maybeSingle();
  if (error || !data) return null;
  return data as PublicShareRecord;
}
