import { useEffect, useRef, useState } from "react";
import { Platform, AppState } from "react-native";
import * as Location from "expo-location";
import { distance, Point } from "./hikes";
import type { Trail } from "../types/schema";
export const simulation = Platform.OS === "web";
export function useHike(trail: Trail, active: boolean) {
  const [paused, pause] = useState(false);
  const [seconds, time] = useState(0);
  const [miles, mileage] = useState(0);
  const [gain, climb] = useState(0);
  const [track, trace] = useState<Point[]>([]);
  const [status, signal] = useState(
    simulation ? "Web simulation" : "Acquiring GPS",
  );
  const [rocks, scan] = useState<string[]>([]);
  const [attempt, retry] = useState(0);
  const millis = useRef(0);
  useEffect(() => {
    if (!active || paused) return;
    const start = Date.now(),
      before = millis.current;
    const timer = setInterval(
      () => time(Math.floor((before + Date.now() - start) / 1000)),
      500,
    );
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background" && !simulation) pause(true);
    });
    return () => {
      clearInterval(timer);
      sub.remove();
      millis.current = before + Date.now() - start;
    };
  }, [active, paused]);
  useEffect(() => {
    if (!active || paused || simulation) return;
    let stopped = false,
      watch: Location.LocationSubscription | undefined;
    let prior: Location.LocationObject | undefined,
      alt: number | null = null;
    async function start() {
      signal("Acquiring GPS");
      const p = await Location.requestForegroundPermissionsAsync();
      if (stopped) return;
      if (!p.granted) {
        signal("Enable location in Settings");
        return;
      }
      watch = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 5,
          timeInterval: 3000,
        },
        (fix) => {
          if (stopped) return;
          const { longitude, latitude, accuracy, altitude, altitudeAccuracy } =
            fix.coords;
          if (accuracy == null || accuracy > 35) {
            signal("Weak GPS signal");
            return;
          }
          const point: Point = [longitude, latitude];
          signal("GPS ±" + Math.round(accuracy) + " m");
          if (prior) {
            const delta = distance(
              [prior.coords.longitude, prior.coords.latitude],
              point,
            );
            if (delta < 0.003) return;
            if (delta / ((fix.timestamp - prior.timestamp) / 3600000) > 18) {
              prior = fix;
              alt = null;
              return;
            }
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
  }, [active, paused, attempt]);
  const fraction = Math.min(
    1,
    simulation ? seconds / 60 : miles / trail.distance_mi,
  );
  return {
    paused,
    pause,
    status,
    seconds,
    track,
    rocks,
    scan,
    fraction,
    retry: () => retry((n) => n + 1),
    miles: simulation ? trail.distance_mi * fraction : miles,
    gain: Math.round(simulation ? trail.elevation_gain_ft * fraction : gain),
  };
}
