import type { Trail } from "../../types/schema";
import { gpsRoute, type Point } from "../../data/hikes";
import { supabase } from "../supabase/client";
import { saveAndVerifyHike } from "../supabase/dataService";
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
  trailId: string | null;
  isCustom?: boolean;
  customName?: string;
  distanceMi: number;
  elevationGainFt: number;
  durationSec: number;
  maxSpeedMph: number;
  track: Point[];
  rocksFound?: string[];
  completedAt: number;
}

export interface HikeVerificationResult {
  hikeId?: string;
  gpsVerified: boolean;
  routeCoveragePct: number;
  summitReached: boolean;
  status: "verified" | "partial" | "personal";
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
  const coords = trail.route_coords?.length ? trail.route_coords : gpsRoute(trail);
  const bounds = boundsForPoints(coords, 0.014);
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
    summitElevationFt: trail.summit_elevation_ft ?? null,
    elevationProfile: trail.elevation_profile ?? [],
    packSizeMb: nativeRes.sizeMb || Number(trail.offline_pack_mb ?? 4.2),
    downloadedAt: Date.now(),
    nativePackId: nativeRes.packId,
    source: "supabase",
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
  const allPts = parkTrails.flatMap((t) =>
    t.route_coords?.length ? t.route_coords : gpsRoute(t),
  );
  if (!allPts.length) return { error: "No trails loaded for this park yet." };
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
    source: "supabase",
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
  await saveQueuedHike(
    hike.localId,
    hike.trailId ?? "custom",
    JSON.stringify(hike),
  );
}

export async function syncAndVerifyHike(
  hike: QueuedHike,
): Promise<HikeVerificationResult> {
  if (!supabase) {
    return {
      gpsVerified: false,
      routeCoveragePct: 0,
      summitReached: false,
      status: hike.isCustom ? "personal" : "partial",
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
      status: hike.isCustom ? "personal" : "partial",
      synced: false,
    };
  }

  const res = await saveAndVerifyHike({
    userId: user.id,
    trailId: hike.trailId,
    isCustom: Boolean(hike.isCustom),
    customName: hike.customName,
    distanceMi: hike.distanceMi,
    elevationGainFt: hike.elevationGainFt,
    durationSec: hike.durationSec,
    maxSpeedMph: hike.maxSpeedMph,
    track: hike.track,
    rocksFound: hike.rocksFound ?? [],
    completedAt: hike.completedAt,
  });

  if (res.synced) {
    await markHikeSynced(hike.localId);
  }
  return res;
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
      // keep queued for next online window
    }
  }
  const after = await listPendingHikes();
  return { syncedCount, verifiedCount, remainingCount: after.length };
}
