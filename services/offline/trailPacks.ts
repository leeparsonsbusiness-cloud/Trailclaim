import type { Trail } from "../../types/schema";
import { gpsRoute, type Point } from "../../data/hikes";
import { supabase } from "../supabase/client";
import { downloadNativeTilePack } from "./nativePack";
import {
  listPendingHikes,
  loadPackRecord,
  markHikeSynced,
  savePackRecord,
  saveQueuedHike,
} from "./offlineDb";

export interface OfflineTrailPack {
  trailId: string;
  name: string;
  distanceMi: number;
  elevationGainFt: number;
  summitElevationFt: number | null;
  elevationProfile: number[];
  packSizeMb: number;
  downloadedAt: number;
  nativePackId: string | null;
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

function trailBounds(points: Point[]): [number, number, number, number] {
  let west = Infinity,
    south = Infinity,
    east = -Infinity,
    north = -Infinity;
  for (const [lng, lat] of points) {
    if (lng < west) west = lng;
    if (lng > east) east = lng;
    if (lat < south) south = lat;
    if (lat > north) north = lat;
  }
  const pad = 0.015; // ~1 mile corridor around the trail
  return [west - pad, south - pad, east + pad, north + pad];
}

/**
 * Downloads trail metadata from Supabase (when online) AND on native iOS/Android
 * downloads real offline USGS Topo map tiles via MapLibre OfflineManager.
 */
export async function downloadTrailPack(
  trail: Trail,
  onProgress?: (percent: number) => void,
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
      // Offline fallback
    }
  }

  const bounds = trailBounds(gpsRoute(trail));
  const nativePackId = await downloadNativeTilePack(
    trail.id,
    trail.name,
    bounds,
    onProgress,
  );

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
    nativePackId,
    source: remote ? "supabase" : "local",
  };

  await savePackRecord({
    trailId: trail.id,
    nativePackId,
    sizeMb: pack.packSizeMb,
    downloadedAt: pack.downloadedAt,
    metadataJson: JSON.stringify(pack),
  });

  return pack;
}

export async function getOfflineTrailPack(
  trailId: string,
): Promise<OfflineTrailPack | null> {
  const rec = await loadPackRecord(trailId);
  return rec ? (JSON.parse(rec.metadataJson) as OfflineTrailPack) : null;
}

export async function queueOfflineHike(hike: QueuedHike): Promise<void> {
  await saveQueuedHike(hike.localId, hike.trailId, JSON.stringify(hike));
}

function toWktLineString(track: Point[]): string | null {
  if (track.length < 2) return null;
  const coords = track.map(([lng, lat]) => `${lng} ${lat}`).join(", ");
  return `SRID=4326;LINESTRING(${coords})`;
}

/**
 * Syncs a completed hike to Supabase and runs PostGIS verification.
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
  await markHikeSynced(hike.localId);
  const row = Array.isArray(verified) ? verified[0] : verified;
  return {
    gpsVerified: Boolean(row?.gps_verified),
    routeCoveragePct: Number(row?.route_coverage_pct ?? 0),
    summitReached: Boolean(row?.summit_reached),
    synced: true,
  };
}

export async function syncAllPendingHikes(): Promise<{
  syncedCount: number;
  verifiedCount: number;
  remainingCount: number;
}> {
  const pending = await listPendingHikes();
  let syncedCount = 0;
  let verifiedCount = 0;
  for (const row of pending) {
    try {
      const hike = JSON.parse(row.payloadJson) as QueuedHike;
      const res = await syncAndVerifyHike(hike);
      if (res.synced) {
        syncedCount++;
        if (res.gpsVerified) verifiedCount++;
      }
    } catch {
      // Keep unsynced in queue for next attempt
    }
  }
  const after = await listPendingHikes();
  return { syncedCount, verifiedCount, remainingCount: after.length };
}
