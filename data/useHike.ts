import { useEffect, useRef, useState } from "react";
import { Platform, AppState } from "react-native";
import * as Location from "expo-location";
import { distance, Point } from "./hikes";
import type { Trail } from "../types/schema";
import {
  startBackgroundTracking,
  stopBackgroundTracking,
  readSessionBreadcrumbs,
} from "../services/gps/backgroundTracker";
import { appendBreadcrumb } from "../services/offline/offlineDb";

export const simulation = Platform.OS === "web";

function computeStatsFromPoints(
  crumbs: Array<{ lng: number; lat: number; altitudeM: number | null; recordedAt: number }>,
) {
  let miles = 0;
  let gainFt = 0;
  let maxSpeedMph = 0;
  let lastAlt: number | null = null;
  const pts: Point[] = [];

  for (let i = 0; i < crumbs.length; i++) {
    const c = crumbs[i];
    const pt: Point = [c.lng, c.lat];
    pts.push(pt);
    if (i > 0) {
      const prev = crumbs[i - 1];
      const deltaMi = distance([prev.lng, prev.lat], pt);
      const dtHr = Math.max(1, c.recordedAt - prev.recordedAt) / 3600000;
      const mph = deltaMi / dtHr;
      if (deltaMi >= 0.002 && mph <= 18) {
        miles += deltaMi;
        if (mph > maxSpeedMph) maxSpeedMph = mph;
      }
    }
    if (c.altitudeM != null) {
      if (lastAlt != null && c.altitudeM - lastAlt > 4) {
        gainFt += (c.altitudeM - lastAlt) * 3.281;
      }
      if (lastAlt == null || Math.abs(c.altitudeM - lastAlt) > 4) {
        lastAlt = c.altitudeM;
      }
    }
  }
  return { miles, gain: Math.round(gainFt), maxSpeedMph, track: pts };
}

export function useHike(trail: Trail, active: boolean) {
  // Start paused on web simulation so the map never auto-moves until Play is tapped.
  const [paused, pause] = useState(simulation);
  const [seconds, time] = useState(0);
  const [miles, mileage] = useState(0);
  const [gain, climb] = useState(0);
  const [maxSpeedMph, setMaxSpeed] = useState(0);
  const [track, trace] = useState<Point[]>([]);
  const [status, signal] = useState(
    simulation ? "Demo paused" : "Acquiring GPS",
  );
  const [rocks, scan] = useState<string[]>([]);
  const [rockPhotos, setRockPhotos] = useState<Record<string, string>>({});
  const [attempt, retry] = useState(0);

  const sessionIdRef = useRef(`hike-${trail.id}-${Date.now()}`);
  const millis = useRef(0);
  const anchor = useRef(Date.now());

  // Timer continues running in background on native (only pauses if user explicitly taps Pause)
  useEffect(() => {
    if (!active || paused) return;
    anchor.current = Date.now() - millis.current;
    const timer = setInterval(
      () => time(Math.floor((Date.now() - anchor.current) / 1000)),
      500,
    );
    return () => {
      clearInterval(timer);
      millis.current = Date.now() - anchor.current;
    };
  }, [active, paused]);

  // Hydrate any GPS breadcrumbs recorded in SQLite while phone was locked in pocket
  useEffect(() => {
    if (!active || simulation) return;
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void readSessionBreadcrumbs(sessionIdRef.current).then((crumbs) => {
          if (!crumbs.length) return;
          const stats = computeStatsFromPoints(crumbs);
          mileage(stats.miles);
          climb(stats.gain);
          setMaxSpeed(stats.maxSpeedMph);
          trace(stats.track);
        });
      }
    });
    return () => sub.remove();
  }, [active]);

  // Real GPS tracking: background TaskManager + SQLite on EAS Dev Build, foreground fallback in Expo Go
  useEffect(() => {
    if (!active || paused || simulation) {
      if (!active && !simulation) void stopBackgroundTracking();
      return;
    }
    let stopped = false;
    let watch: Location.LocationSubscription | undefined;
    let prior: Location.LocationObject | undefined;
    let alt: number | null = null;
    const sessionId = sessionIdRef.current;

    async function start() {
      signal("Acquiring GPS");
      const bgResult = await startBackgroundTracking(sessionId, trail.id);
      if (stopped) return;
      if (bgResult.mode === "denied") {
        signal("Enable location in Settings");
        return;
      }

      const modeTag = bgResult.mode === "background" ? "Pocket GPS" : "GPS";
      signal(`${modeTag} Locked`);

      watch = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          distanceInterval: 5,
          timeInterval: 3000,
        },
        (fix) => {
          if (stopped) return;
          const {
            longitude,
            latitude,
            accuracy,
            altitude,
            altitudeAccuracy,
            speed,
          } = fix.coords;
          if (accuracy == null || accuracy > 35) {
            signal("Weak GPS signal");
            return;
          }
          const point: Point = [longitude, latitude];
          signal(`${modeTag} ±${Math.round(accuracy)} m`);

          if (bgResult.mode === "foreground") {
            void appendBreadcrumb({
              sessionId,
              trailId: trail.id,
              lng: longitude,
              lat: latitude,
              altitudeM: altitude ?? null,
              accuracyM: accuracy ?? null,
              speedMps: speed ?? null,
              recordedAt: fix.timestamp,
            });
          }

          if (prior) {
            const delta = distance(
              [prior.coords.longitude, prior.coords.latitude],
              point,
            );
            if (delta < 0.003) return;
            const mph =
              delta / (Math.max(1, fix.timestamp - prior.timestamp) / 3600000);
            if (mph > 18) {
              prior = fix;
              alt = null;
              return;
            }
            setMaxSpeed((prev) => Math.max(prev, mph));
            mileage((m) => m + delta);
          }
          if (
            altitude != null &&
            altitudeAccuracy != null &&
            altitudeAccuracy < 12
          ) {
            if (alt !== null && altitude - alt > 4) {
              const rise = (altitude - alt) * 3.281;
              climb((g) => g + rise);
            }
            if (alt === null || Math.abs(altitude - alt) > 4) alt = altitude;
          }
          prior = fix;
          trace((points) => [...points, point]);
        },
        () => {
          if (!stopped) signal("GPS unavailable");
        },
      );
      if (stopped) watch.remove();
    }
    start().catch(() => {
      if (!stopped) signal("GPS unavailable");
    });
    return () => {
      stopped = true;
      watch?.remove();
    };
  }, [active, paused, attempt, trail.id]);

  const fraction = Math.min(
    1,
    simulation ? seconds / 60 : miles / trail.distance_mi,
  );

  function jumpTo(targetFraction: number) {
    if (!simulation) return;
    const clamped = Math.min(1, Math.max(0, targetFraction));
    const targetSec = Math.round(clamped * 60);
    millis.current = targetSec * 1000;
    anchor.current = Date.now() - millis.current;
    time(targetSec);
  }

  return {
    paused,
    pause,
    status,
    seconds,
    track,
    rocks,
    rockPhotos,
    maxSpeedMph,
    scan,
    attachPhoto: (name: string, uri: string) =>
      setRockPhotos((prev) => ({ ...prev, [name]: uri })),
    jumpTo,
    fraction,
    retry: () => retry((n) => n + 1),
    miles: simulation ? trail.distance_mi * fraction : miles,
    gain: Math.round(simulation ? trail.elevation_gain_ft * fraction : gain),
  };
}
