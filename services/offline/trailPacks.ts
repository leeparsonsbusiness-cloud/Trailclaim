import type { Trail } from "../../types/schema";
import { gpsRoute, type Point } from "../../data/hikes";
import { supabase } from "../supabase/client";
import {
  deleteNativeTilePack,
  downloadNativeTilePack,
} from "./nativePack";
import {
  deletePackRecord,
  listAllPackRecords,
  listPendingHikes,
  loadPackRecord,
  markHikeSynced,
  savePackRecord,
  saveQueuedHike,
} from "./offlineDb";

export interface OfflineTrailPack {
  trailId: string;
  kind: "trail" | "park";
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

function boundsForPoints(
  points: Point[],
  pad: number,
): [number, number, number, number] {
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
  return [west - pad, south - pad, east + pad, north + pad];
}

export async function downloadTrailPack(
  trail: Trail,
  onProgress?: (percent: number) => void,
): Promise<{ pack?: OfflineTrailPack; error?: string }> {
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
      // Offline metadata fallback
    }
  }

  const bounds = boundsForPoints(gpsRoute(trail), 0.014);
  const nativeRes = await downloadNativeTilePack(
    trail.id,
    trail.name,
    bounds,
    15,
    onProgress,
  );
  if (nativeRes.error) return { error: nativeRes.error };

  const pack: OfflineTrailPack = {
    trailId: trail.id,
    kind: "trail",
    name: trail.name,
    distanceMi: trail.distance_mi,
    elevationGainFt: trail.elevation_gain_ft,
    summitElevationFt: remote?.summit_elevation_ft ?? null,
    elevationProfile: Array.isArray(remote?.elevation_profile)
      ? remote.elevation_profile
      : [],
    packSizeMb: nativeRes.sizeMb || Number(remote?.offline_pack_mb ?? 4.2),
    downloadedAt: Date.now(),
    nativePackId: nativeRes.packId,
    source: remote ? "supabase" : "local",
  };

  await savePackRecord({
    trailId: trail.id,
    nativePackId: pack.nativePackId,
    sizeMb: pack.packSizeMb,
    downloadedAt: pack.downloadedAt,
    metadataJson: JSON.stringify(pack),
  });

  return { pack };
}

export async function downloadParkPack(
  parkId: string,
  parkName: string,
  parkTrails: Trail[],
  onProgress?: (percent: number) => void,
): Promise<{ pack?: OfflineTrailPack; error?: string }> {
  const allPts = parkTrails.flatMap((t) => gpsRoute(t));
  if (!allPts.length) return { error: "No trails found for this park." };
  const bounds = boundsForPoints(allPts, 0.02);
  const key = `park:${parkId}`;
  const nativeRes = await downloadNativeTilePack(
    key,
    `${parkName} (All Trails)`,
    bounds,
    14,
    onProgress,
  );
  if (nativeRes.error) return { error: nativeRes.error };

  const pack: OfflineTrailPack = {
    trailId: key,
    kind: "park",
    name: `${parkName} · Whole Park`,
    distanceMi: parkTrails.reduce((acc, t) => acc + t.distance_mi, 0),
    elevationGainFt: 0,
    summitElevationFt: null,
    elevationProfile: [],
    packSizeMb: nativeRes.sizeMb || 18.5,
    downloadedAt: Date.now(),
    nativePackId: nativeRes.packId,
    source: "local",
  };

  await savePackRecord({
    trailId: key,
    nativePackId: pack.nativePackId,
    sizeMb: pack.packSizeMb,
    downloadedAt: pack.downloadedAt,
    metadataJson: JSON.stringify(pack),
  });

  return { pack };
}

export async function listOfflinePacks(): Promise<OfflineTrailPack[]> {
  const records = await listAllPackRecords();
  return records
    .map((r) => {
      try {
        return JSON.parse(r.metadataJson) as OfflineTrailPack;
      } catch {
        return null;
      }
    })
    .filter((x): x is OfflineTrailPack => Boolean(x));
}

export async function deleteOfflinePack(packIdKey: string): Promise<void> {
  const rec = await loadPackRecord(packIdKey);
  if (rec?.nativePackId) {
    await deleteNativeTilePack(rec.nativePackId);
  }
  await deletePackRecord(packIdKey);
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
