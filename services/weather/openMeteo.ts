import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Point } from "../../data/hikes";

const CACHE_PREFIX = "trailclaim:weather:v1:";
const CACHE_TTL_MS = 15 * 60 * 1000;

export interface HourlyForecast {
  timeIso: string;
  hourLabel: string;
  tempF: number;
  precipPct: number;
  summary: string;
}

export interface TrailWeather {
  tempF: number;
  windMph: number;
  summary: string;
  weatherCode: number;
  sunsetIso: string | null;
  sunsetLabel: string | null;
  hourly: HourlyForecast[];
  fetchedAt: number;
  cached: boolean;
}

export function describeWmoCode(code: number): string {
  if (code === 0) return "Clear";
  if (code === 1 || code === 2) return "Partly Cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Fog";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Showers";
  if (code >= 85 && code <= 86) return "Snow Showers";
  if (code >= 95) return "Thunderstorm";
  return "Fair";
}

function formatIsoTime(iso: string | undefined): string | null {
  if (!iso) return null;
  const parts = iso.split("T")[1];
  if (!parts) return null;
  const [hStr, mStr] = parts.split(":");
  const h = Number(hStr);
  if (!Number.isFinite(h)) return null;
  const suffix = h >= 12 ? "PM" : "AM";
  const hr12 = h % 12 || 12;
  return `${hr12}:${mStr ?? "00"} ${suffix}`;
}

export function estimateHikeMinutes(distanceMi: number, gainFt: number): number {
  // Naismith's rule: ~2.5 mph + 30 min per 1,000 ft elevation gain
  return Math.round((distanceMi / 2.5) * 60 + (gainFt / 1000) * 30);
}

export function checkSunsetWarning(
  sunsetIso: string | null,
  estMinutes: number,
): string | null {
  if (!sunsetIso) return null;
  const sunsetMs = new Date(sunsetIso).getTime();
  if (!Number.isFinite(sunsetMs)) return null;
  const now = Date.now();
  if (now > sunsetMs) {
    return `Past sunset (${formatIsoTime(sunsetIso)}) — headlamp required.`;
  }
  if (now + estMinutes * 60 * 1000 > sunsetMs - 20 * 60 * 1000) {
    return `Finishes near/after sunset (${formatIsoTime(sunsetIso)}) — bring a headlamp.`;
  }
  return null;
}

export async function fetchTrailWeather(
  trailId: string,
  trailhead: Point,
): Promise<TrailWeather | null> {
  const cacheKey = CACHE_PREFIX + trailId;
  let cached: TrailWeather | null = null;
  try {
    const raw = await AsyncStorage.getItem(cacheKey);
    if (raw) cached = JSON.parse(raw) as TrailWeather;
  } catch {
    // ignore storage read error
  }

  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached;
  }

  const [lng, lat] = trailhead;
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&current=temperature_2m,weather_code,wind_speed_10m` +
    `&hourly=temperature_2m,precipitation_probability,weather_code` +
    `&daily=sunset&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=2`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const cur = data.current;
    const sunsetIso: string | null = data.daily?.sunset?.[0] ?? null;

    const nowHourIso = typeof cur?.time === "string" ? cur.time.slice(0, 13) : "";
    const times: string[] = data.hourly?.time ?? [];
    const temps: number[] = data.hourly?.temperature_2m ?? [];
    const precips: number[] = data.hourly?.precipitation_probability ?? [];
    const codes: number[] = data.hourly?.weather_code ?? [];

    let startIdx = times.findIndex((t) => t.slice(0, 13) >= nowHourIso);
    if (startIdx < 0) startIdx = 0;

    const hourly: HourlyForecast[] = [];
    for (let i = startIdx; i < Math.min(times.length, startIdx + 12); i += 2) {
      hourly.push({
        timeIso: times[i],
        hourLabel: formatIsoTime(times[i])?.replace(":00 ", " ") ?? "",
        tempF: Math.round(temps[i] ?? cur.temperature_2m),
        precipPct: Math.round(precips[i] ?? 0),
        summary: describeWmoCode(codes[i] ?? 0),
      });
    }

    const fresh: TrailWeather = {
      tempF: Math.round(cur.temperature_2m),
      windMph: Math.round(cur.wind_speed_10m),
      weatherCode: cur.weather_code ?? 0,
      summary: describeWmoCode(cur.weather_code ?? 0),
      sunsetIso,
      sunsetLabel: formatIsoTime(sunsetIso ?? undefined),
      hourly,
      fetchedAt: Date.now(),
      cached: false,
    };

    try {
      await AsyncStorage.setItem(
        cacheKey,
        JSON.stringify({ ...fresh, cached: true }),
      );
    } catch {
      // ignore storage write error
    }
    return fresh;
  } catch {
    return cached ? { ...cached, cached: true } : null;
  }
}
