import type { RockHuntItem, Trail } from "../../types/schema";
import { gpsRoute, type Point } from "../../data/hikes";
import { supabase } from "../supabase/client";
import { saveAndVerifyHike } from "../supabase/dataService";
import { fetchTrailWeather, type TrailWeather } from "../weather/openMeteo";
import {
  deleteNativeTilePack,
  downloadNativeTilePack,
  type NativePackProgress,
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

export interface OfflineDownloadProgress extends NativePackProgress {
  stage: string;
}

export interface OfflineTrailPack {
  trailId: string;
  kind: "trail" | "park";
  name: string;
  parkId?: string;
  distanceMi: number;
  elevationGainFt: number;
  summitElevationFt: number | null;
  elevationProfile: number[];
  rockHunt?: RockHuntItem[];
  geologyUnit?: string | null;
  geologyAge?: string | null;
  weatherSnapshot?: TrailWeather | null;
  tileCount?: number;
  packSizeMb: number;
  downloadedAt: number;
  nativePackId: string | null;
  source: "supabase" | "local";
}

export interface QueuedHike {
  userId: string;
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
  onProgress?: (progress: OfflineDownloadProgress) => void,
): Promise<{ pack?: OfflineTrailPack; error?: string }> {
  const coords = trail.route_coords?.length ? trail.route_coords : gpsRoute(trail);
  const bounds = boundsForPoints(coords, 0.014);
  const headCoord: Point =
    trail.head_lng != null && trail.head_lat != null
      ? [trail.head_lng, trail.head_lat]
      : coords[0] ?? [-118.12, 34.24];

  onProgress?.({
    percent: 4,
    completedTiles: 0,
    requiredTiles: 0,
    sizeMb: 0,
    stage: "Downloading USGS topo tiles...",
  });

  const nativeRes = await downloadNativeTilePack(
    trail.id,
    trail.name,
    bounds,
    15,
    (p) =>
      onProgress?.({
        ...p,
        percent: Math.min(92, Math.max(5, Math.round(p.percent * 0.92))),
        stage:
          p.requiredTiles > 0
            ? `Caching ${p.completedTiles}/${p.requiredTiles} topo tiles...`
            : "Downloading USGS topo tiles...",
      }),
  );
  if (nativeRes.error) return { error: nativeRes.error };

  onProgress?.({
    percent: 95,
    completedTiles: nativeRes.tileCount,
    requiredTiles: nativeRes.tileCount,
    sizeMb: nativeRes.sizeMb || Number(trail.offline_pack_mb ?? 4.2),
    stage: "Caching 48h forecast & rock hunt...",
  });

  const weatherSnapshot = await fetchTrailWeather(`trail:${trail.id}`, headCoord).catch(
    () => null,
  );

  const pack: OfflineTrailPack = {
    trailId: trail.id,
    kind: "trail",
    name: trail.name,
    parkId: trail.park_id,
    distanceMi: trail.distance_mi,
    elevationGainFt: trail.elevation_gain_ft,
    summitElevationFt: trail.summit_elevation_ft ?? null,
    elevationProfile: trail.elevation_profile ?? [],
    rockHunt: trail.rock_hunt ?? [],
    geologyUnit: trail.geology_unit ?? null,
    geologyAge: trail.geology_age ?? null,
    weatherSnapshot,
    tileCount: nativeRes.tileCount,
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

  onProgress?.({
    percent: 100,
    completedTiles: nativeRes.tileCount,
    requiredTiles: nativeRes.tileCount,
    sizeMb: pack.packSizeMb,
    stage: "Offline Ready",
  });

  return { pack };
}

export async function downloadParkPack(
  parkId: string,
  parkName: string,
  parkTrails: Trail[],
  onProgress?: (progress: OfflineDownloadProgress) => void,
): Promise<{ pack?: OfflineTrailPack; error?: string }> {
  const allPts = parkTrails.flatMap((t) =>
    t.route_coords?.length ? t.route_coords : gpsRoute(t),
  );
  if (!allPts.length) return { error: "No trails loaded for this park yet." };
  const bounds = boundsForPoints(allPts, 0.02);
  const key = `park:${parkId}`;

  onProgress?.({
    percent: 4,
    completedTiles: 0,
    requiredTiles: 0,
    sizeMb: 0,
    stage: `Downloading ${parkName} topo tiles...`,
  });

  const nativeRes = await downloadNativeTilePack(
    key,
    `${parkName} (All Trails)`,
    bounds,
    14,
    (p) =>
      onProgress?.({
        ...p,
        percent: Math.min(95, Math.max(5, Math.round(p.percent * 0.95))),
        stage:
          p.requiredTiles > 0
            ? `Caching ${p.completedTiles}/${p.requiredTiles} park tiles...`
            : `Downloading ${parkName} tiles...`,
      }),
  );
  if (nativeRes.error) return { error: nativeRes.error };

  const pack: OfflineTrailPack = {
    trailId: key,
    kind: "park",
    name: `${parkName} · Whole Park`,
    parkId,
    distanceMi: parkTrails.reduce((acc, t) => acc + t.distance_mi, 0),
    elevationGainFt: 0,
    summitElevationFt: null,
    elevationProfile: [],
    tileCount: nativeRes.tileCount,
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

  onProgress?.({
    percent: 100,
    completedTiles: nativeRes.tileCount,
    requiredTiles: nativeRes.tileCount,
    sizeMb: pack.packSizeMb,
    stage: "Offline Ready",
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
  if (!user || user.id !== hike.userId) {
    return {
      gpsVerified: false,
      routeCoveragePct: 0,
      summitReached: false,
      status: hike.isCustom ? "personal" : "partial",
      synced: false,
    };
  }

  const res = await saveAndVerifyHike({
    id: hike.localId,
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

export async function pendingFor(uid: string) {
  return (await listPendingHikes()).filter((row) => {
    try {
      return JSON.parse(row.payloadJson).userId === uid;
    } catch {
      return false;
    }
  });
}
export async function syncAllPendingHikes(uid: string): Promise<{
  syncedCount: number;
  verifiedCount: number;
  remainingCount: number;
}> {
  const pending = await pendingFor(uid);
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
  const after = await pendingFor(uid);
  return { syncedCount, verifiedCount, remainingCount: after.length };
}
