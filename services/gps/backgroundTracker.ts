import { Platform } from "react-native";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  appendBreadcrumb,
  readBreadcrumbs,
  type GpsBreadcrumb,
} from "../offline/offlineDb";

export const BG_GPS_TASK = "trailclaim-bg-gps";
const ACTIVE_SESSION_KEY = "trailclaim:active_gps_session:v1";

export interface ActiveSessionMeta {
  sessionId: string;
  trailId: string | null;
  trailName: string;
  isCustom: boolean;
  startedAt: number;
}

// Register top-level background location task on native platforms.
if (Platform.OS !== "web" && !TaskManager.isTaskDefined(BG_GPS_TASK)) {
  TaskManager.defineTask(BG_GPS_TASK, async ({ data, error }) => {
    if (error || !data) return;
    const { locations } = data as { locations?: Location.LocationObject[] };
    if (!locations?.length) return;
    const raw = await AsyncStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return;
    const meta = JSON.parse(raw) as ActiveSessionMeta;
    for (const loc of locations) {
      const { longitude, latitude, altitude, accuracy, speed } = loc.coords;
      if (accuracy != null && accuracy > 40) continue;
      await appendBreadcrumb({
        sessionId: meta.sessionId,
        trailId: meta.trailId ?? "custom",
        lng: longitude,
        lat: latitude,
        altitudeM: altitude ?? null,
        accuracyM: accuracy ?? null,
        speedMps: speed ?? null,
        recordedAt: loc.timestamp,
      });
    }
  });
}

export async function getActiveSessionMeta(): Promise<ActiveSessionMeta | null> {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_SESSION_KEY);
    return raw ? (JSON.parse(raw) as ActiveSessionMeta) : null;
  } catch {
    return null;
  }
}

export async function startBackgroundTracking(
  sessionId: string,
  trailId: string | null,
  trailName = "Active Hike",
  isCustom = false,
): Promise<{ mode: "background" | "foreground" | "denied" }> {
  if (Platform.OS === "web") return { mode: "denied" };

  const fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) return { mode: "denied" };

  await AsyncStorage.setItem(
    ACTIVE_SESSION_KEY,
    JSON.stringify({
      sessionId,
      trailId,
      trailName,
      isCustom,
      startedAt: Date.now(),
    } satisfies ActiveSessionMeta),
  );

  try {
    const bg = await Location.requestBackgroundPermissionsAsync();
    if (!bg.granted) return { mode: "foreground" };

    const alreadyRunning =
      await Location.hasStartedLocationUpdatesAsync(BG_GPS_TASK);
    if (alreadyRunning) {
      await Location.stopLocationUpdatesAsync(BG_GPS_TASK);
    }

    await Location.startLocationUpdatesAsync(BG_GPS_TASK, {
      accuracy: Location.Accuracy.BestForNavigation,
      distanceInterval: 5,
      timeInterval: 3000,
      activityType: Location.ActivityType.Fitness,
      showsBackgroundLocationIndicator: true,
      pausesUpdatesAutomatically: false,
      foregroundService: {
        notificationTitle: "Trailclaim GPS Active",
        notificationBody: "Recording your trail in the background.",
      },
    });
    return { mode: "background" };
  } catch {
    // Expo Go or devices without background capability cleanly fall back to foreground watch.
    return { mode: "foreground" };
  }
}

export async function stopBackgroundTracking(): Promise<void> {
  if (Platform.OS === "web") return;
  await AsyncStorage.removeItem(ACTIVE_SESSION_KEY);
  try {
    const running = await Location.hasStartedLocationUpdatesAsync(BG_GPS_TASK);
    if (running) {
      await Location.stopLocationUpdatesAsync(BG_GPS_TASK);
    }
  } catch {
    // Ignore when running outside a dev build
  }
}

export async function readSessionBreadcrumbs(
  sessionId: string,
): Promise<GpsBreadcrumb[]> {
  return readBreadcrumbs(sessionId);
}
