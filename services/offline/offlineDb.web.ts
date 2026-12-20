import AsyncStorage from "@react-native-async-storage/async-storage";
import type { GpsBreadcrumb, StoredPackRecord } from "./offlineDb";

const WEB_CRUMBS_KEY = "trailclaim:sql_breadcrumbs:v1:";
const WEB_PACK_KEY = "trailclaim:sql_pack:v1:";
const WEB_QUEUE_KEY = "trailclaim:sql_hike_queue:v1";

export async function appendBreadcrumb(crumb: GpsBreadcrumb): Promise<void> {
  if (typeof window === "undefined") return;
  const raw = await AsyncStorage.getItem(WEB_CRUMBS_KEY + crumb.sessionId);
  const arr: GpsBreadcrumb[] = raw ? JSON.parse(raw) : [];
  arr.push(crumb);
  await AsyncStorage.setItem(
    WEB_CRUMBS_KEY + crumb.sessionId,
    JSON.stringify(arr),
  );
}

export async function readBreadcrumbs(
  sessionId: string,
): Promise<GpsBreadcrumb[]> {
  if (typeof window === "undefined") return [];
  const raw = await AsyncStorage.getItem(WEB_CRUMBS_KEY + sessionId);
  return raw ? (JSON.parse(raw) as GpsBreadcrumb[]) : [];
}

export async function clearBreadcrumbs(sessionId: string): Promise<void> {
  if (typeof window === "undefined") return;
  await AsyncStorage.removeItem(WEB_CRUMBS_KEY + sessionId);
}

export async function savePackRecord(record: StoredPackRecord): Promise<void> {
  if (typeof window === "undefined") return;
  await AsyncStorage.setItem(
    WEB_PACK_KEY + record.trailId,
    JSON.stringify(record),
  );
}

export async function loadPackRecord(
  trailId: string,
): Promise<StoredPackRecord | null> {
  if (typeof window === "undefined") return null;
  const raw = await AsyncStorage.getItem(WEB_PACK_KEY + trailId);
  return raw ? (JSON.parse(raw) as StoredPackRecord) : null;
}

export async function saveQueuedHike(
  localId: string,
  trailId: string,
  payloadJson: string,
): Promise<void> {
  if (typeof window === "undefined") return;
  const raw = await AsyncStorage.getItem(WEB_QUEUE_KEY);
  const existing: Array<{
    localId: string;
    trailId: string;
    payloadJson: string;
    synced: number;
    createdAt: number;
  }> = raw ? JSON.parse(raw) : [];
  existing.unshift({
    localId,
    trailId,
    payloadJson,
    synced: 0,
    createdAt: Date.now(),
  });
  await AsyncStorage.setItem(WEB_QUEUE_KEY, JSON.stringify(existing));
}
