import { useEffect, useRef, useState } from "react";
import { Platform, AppState, Vibration } from "react-native";
import * as Location from "expo-location";
import { distance, gpsRoute, Point } from "./hikes";
import type { Trail } from "../types/schema";
import {
  startBackgroundTracking,
  stopBackgroundTracking,
  readSessionBreadcrumbs,
} from "../services/gps/backgroundTracker";
import { appendBreadcrumb } from "../services/offline/offlineDb";
import {
  hapticSuccess,
  hapticWarning,
  playSfx,
} from "../services/audio/soundscape";

// Live GPS runs on native iOS/Android only — no fake 60s auto-walk on web.
export const isWebPreview = Platform.OS === "web";

function pointToSegmentFeet(p: Point, a: Point, b: Point): number {
  const cosLat = Math.cos(((a[1] + b[1]) * Math.PI) / 360);
  const px = (p[0] - a[0]) * cosLat;
  const py = p[1] - a[1];
  const bx = (b[0] - a[0]) * cosLat;
  const by = b[1] - a[1];
  const lenSq = bx * bx + by * by;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, (px * bx + py * by) / lenSq)) : 0;
  const proj: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return distance(p, proj) * 5280;
}

export function distanceToTrailFeet(point: Point, routePts: Point[]): number | null {
  if (routePts.length < 2) return null;
  let minFt = Infinity;
  for (let i = 1; i < routePts.length; i++) {
    const d = pointToSegmentFeet(point, routePts[i - 1], routePts[i]);
    if (d < minFt) minFt = d;
  }
  return Number.isFinite(minFt) ? Math.round(minFt) : null;
}

function computeStatsFromPoints(
  crumbs: Array<{
    lng: number;
    lat: number;
    altitudeM: number | null;
    recordedAt: number;
  }>,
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

export function useHike(trail: Trail, active: boolean, isCustomRecording = false) {
  // Manual pause ONLY (no auto-pause).
  const [paused, pause] = useState(false);
  const [seconds, time] = useState(0);
  const [miles, mileage] = useState(0);
  const [gain, climb] = useState(0);
  const [maxSpeedMph, setMaxSpeed] = useState(0);
  const [track, trace] = useState<Point[]>([]);
  const [currentCoord, setCurrentCoord] = useState<Point | null>(null);
  const [offTrailFt, setOffTrailFt] = useState<number | null>(null);
  const [summitReached, setSummitReached] = useState(false);
  const [summitJustHit, setSummitJustHit] = useState(false);
  const [status, signal] = useState(
    isWebPreview ? "iOS app required for GPS" : "Acquiring GPS",
  );
  const [rocks, scan] = useState<string[]>([]);
  const [rockPhotos, setRockPhotos] = useState<Record<string, string>>({});
  const [attempt, retry] = useState(0);

  const sessionIdRef = useRef(`hike-${trail.id}-${Date.now()}`);
  const millis = useRef(0);
  const anchor = useRef(Date.now());
  const lastBuzzRef = useRef(0);
  const summitHitRef = useRef(false);
  const milesRef = useRef(0);

  // Reset session metrics whenever a new hike starts
  useEffect(() => {
    if (!active) return;
    sessionIdRef.current = `hike-${trail.id}-${Date.now()}`;
    millis.current = 0;
    anchor.current = Date.now();
    lastBuzzRef.current = 0;
    summitHitRef.current = false;
    milesRef.current = 0;
    pause(false);
    time(0);
    mileage(0);
    climb(0);
    setMaxSpeed(0);
    trace([]);
    setOffTrailFt(null);
    setSummitReached(false);
    setSummitJustHit(false);
    scan([]);
    setRockPhotos({});
  }, [active, trail.id]);

  // Manual-only timer (continues in background while phone is locked)
  useEffect(() => {
    if (!active || paused || isWebPreview) return;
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

  // Hydrate breadcrumbs recorded in SQLite while screen was locked
  useEffect(() => {
    if (!active || isWebPreview) return;
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void readSessionBreadcrumbs(sessionIdRef.current).then((crumbs) => {
          if (!crumbs.length) return;
          const stats = computeStatsFromPoints(crumbs);
          mileage(stats.miles);
          climb(stats.gain);
          setMaxSpeed(stats.maxSpeedMph);
          trace(stats.track);
          const latest = stats.track[stats.track.length - 1];
          if (latest) setCurrentCoord(latest);
        });
      }
    });
    return () => sub.remove();
  }, [active]);

  // Live GPS tracking + Off-Trail alert (> 150 ft from curated route)
  useEffect(() => {
    if (!active || paused || isWebPreview) {
      if (!active && !isWebPreview) void stopBackgroundTracking();
      return;
    }
    let stopped = false;
    let watch: Location.LocationSubscription | undefined;
    let prior: Location.LocationObject | undefined;
    let alt: number | null = null;
    const sessionId = sessionIdRef.current;
    const routePts = isCustomRecording ? [] : gpsRoute(trail);

    async function start() {
      signal("Acquiring GPS");
      const bgResult = await startBackgroundTracking(
        sessionId,
        isCustomRecording ? null : trail.id,
        trail.name,
        isCustomRecording,
      );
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
          setCurrentCoord(point);
          signal(`${modeTag} ±${Math.round(accuracy)} m`);

          // Real Off-Trail check (> 150 ft from surveyed route, gentle cue max once per 90s)
          if (!isCustomRecording && routePts.length >= 2) {
            const ft = distanceToTrailFeet(point, routePts);
            setOffTrailFt(ft);
            if (ft !== null && ft > 150 && Date.now() - lastBuzzRef.current > 90000) {
              lastBuzzRef.current = Date.now();
              hapticWarning();
              playSfx("message");
              Vibration.vibrate([0, 120, 90, 120]);
            }

            // Summit / Turnaround celebration check (within 120 ft of summit/end point after walking)
            if (!summitHitRef.current) {
              const endPt = routePts[routePts.length - 1];
              const distToEndFt = distance(point, endPt) * 5280;
              const minWalked = Math.min(0.12, trail.distance_mi * 0.15);
              if (distToEndFt <= 120 && milesRef.current >= minWalked) {
                summitHitRef.current = true;
                setSummitReached(true);
                setSummitJustHit(true);
                hapticSuccess();
                setTimeout(() => hapticSuccess(), 240);
                playSfx("claim");
              }
            }
          }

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
            milesRef.current += delta;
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
  }, [active, paused, attempt, trail.id, isCustomRecording]);

  const fraction = Math.min(1, miles / Math.max(0.1, trail.distance_mi));
  const isOffTrail = !isCustomRecording && offTrailFt !== null && offTrailFt > 150;

  return {
    paused,
    pause,
    status,
    seconds,
    track,
    currentCoord,
    offTrailFt,
    isOffTrail,
    summitReached,
    summitJustHit,
    dismissSummitBanner: () => setSummitJustHit(false),
    rocks,
    rockPhotos,
    maxSpeedMph,
    scan,
    attachPhoto: (name: string, uri: string) =>
      setRockPhotos((prev) => ({ ...prev, [name]: uri })),
    fraction,
    retry: () => retry((n) => n + 1),
    miles,
    gain: Math.round(gain),
  };
}
