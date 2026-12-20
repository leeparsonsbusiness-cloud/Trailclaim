import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Trail } from "../../types/schema";
import type { Point } from "../../data/hikes";
import { supabase } from "../supabase/client";

const PACK_PREFIX = "trailclaim:pack:v1:";
const HIKE_QUEUE_KEY = "trailclaim:offline_hikes:v1";

export interface OfflineTrailPack {
  trailId: string;
  name: string;
  distanceMi: number;
  elevationGainFt: number;
  summitElevationFt: number | null;
  elevationProfile: number[];
  packSizeMb: number;
  downloadedAt: number;
  source: "supabase" | "local";
}

export interface QueuedHike {
  localId: string;
  trailId: string;
  distanceMi: number;
  elevationGainFt: number;
  durationSec: number;
  maxSpeedMph: number;
  track: Point[];
  completedAt: number;
}

export interface HikeVerificationResult {
  gpsVerified: boolean;
  routeCoveragePct: number;
  summitReached: boolean;
  synced: boolean;
}

/**
 * Downloads and caches a trail's offline pack (metadata + elevation profile)
 * from Supabase when online, falling back cleanly to local seed data.
 */
export async function downloadTrailPack(
  trail: Trail,
): Promise<OfflineTrailPack> {
  let remote: {
    summit_elevation_ft?: number | null;
    elevation_profile?: number[];
    offline_pack_mb?: number;
  } | null = null;

  if (supabase) {
    try {
      const { data } = await supabase
        .from("trails")
        .select("summit_elevation_ft, elevation_profile, offline_pack_mb")
        .eq("id", trail.id)
        .maybeSingle();
      if (data) remote = data;
    } catch {
      // Offline fallback below
    }
  }

  const pack: OfflineTrailPack = {
    trailId: trail.id,
    name: trail.name,
    distanceMi: trail.distance_mi,
    elevationGainFt: trail.elevation_gain_ft,
    summitElevationFt: remote?.summit_elevation_ft ?? null,
    elevationProfile: Array.isArray(remote?.elevation_profile)
      ? remote.elevation_profile
      : [],
    packSizeMb: Number(remote?.offline_pack_mb ?? 4.2),
    downloadedAt: Date.now(),
    source: remote ? "supabase" : "local",
  };

  await AsyncStorage.setItem(PACK_PREFIX + trail.id, JSON.stringify(pack));
  return pack;
}

export async function getOfflineTrailPack(
  trailId: string,
): Promise<OfflineTrailPack | null> {
  const raw = await AsyncStorage.getItem(PACK_PREFIX + trailId);
  return raw ? (JSON.parse(raw) as OfflineTrailPack) : null;
}

export async function queueOfflineHike(hike: QueuedHike): Promise<void> {
  const raw = await AsyncStorage.getItem(HIKE_QUEUE_KEY);
  const existing: QueuedHike[] = raw ? JSON.parse(raw) : [];
  await AsyncStorage.setItem(
    HIKE_QUEUE_KEY,
    JSON.stringify([hike, ...existing]),
  );
}

function toWktLineString(track: Point[]): string | null {
  if (track.length < 2) return null;
  const coords = track.map(([lng, lat]) => `${lng} ${lat}`).join(", ");
  return `LINESTRING(${coords})`;
}

/**
 * Syncs a completed hike to Supabase and runs PostGIS verification.
 * Returns { synced: false } if offline or unauthenticated so caller can keep it queued.
 */
export async function syncAndVerifyHike(
  hike: QueuedHike,
): Promise<HikeVerificationResult> {
  if (!supabase) {
    return {
      gpsVerified: false,
      routeCoveragePct: 0,
      summitReached: false,
      synced: false,
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      gpsVerified: false,
      routeCoveragePct: 0,
      summitReached: false,
      synced: false,
    };
  }

  const wkt = toWktLineString(hike.track);
  const { data: inserted, error: insertError } = await supabase
    .from("hikes")
    .insert({
      user_id: user.id,
      trail_id: hike.trailId,
      distance_mi: hike.distanceMi,
      elevation_gain_ft: hike.elevationGainFt,
      duration_sec: hike.durationSec,
      max_speed_mph: hike.maxSpeedMph,
      track: wkt,
      completed_at: new Date(hike.completedAt).toISOString(),
      is_offline_synced: true,
    })
    .select("id")
    .single();

  if (insertError || !inserted) {
    return {
      gpsVerified: false,
      routeCoveragePct: 0,
      summitReached: false,
      synced: false,
    };
  }

  const { data: verified } = await supabase.rpc("verify_hike_claim", {
    p_hike_id: inserted.id,
  });
  const row = Array.isArray(verified) ? verified[0] : verified;
  return {
    gpsVerified: Boolean(row?.gps_verified),
    routeCoveragePct: Number(row?.route_coverage_pct ?? 0),
    summitReached: Boolean(row?.summit_reached),
    synced: true,
  };
}
