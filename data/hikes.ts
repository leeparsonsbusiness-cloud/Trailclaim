import type { Trail } from "../types/schema";
import { biomes } from "./biomes";
import { parks, trails } from "./seed";
import angelesTrails from "./angelesTrails.json";
export type HikeVerification = {
  synced: boolean;
  gpsVerified: boolean;
  routeCoveragePct: number;
  summitReached: boolean;
  pendingOffline?: boolean;
};
export type Outing = {
  trail: Trail;
  date: number;
  miles: number;
  gain: number;
  seconds: number;
  rocks: string[];
  rockPhotos?: Record<string, string>;
  simulation: boolean;
  recorded: boolean;
  track: Point[];
  gpsTrack?: Point[];
  verification?: HikeVerification;
};
export type Point = [number, number];
export const scene = (t: Trail) => {
  const biome = biomes.find((b) => b.id === t.biome_id) ?? biomes[0];
  const image =
    t.id === "echo"
      ? require("../assets/echo.jpg")
      : t.id === "eaton"
        ? require("../assets/eaton.jpg")
        : biome.image;
  return { ...biome, image };
};
export const parkFor = (t: Trail) =>
  parks.find((p) => p.id === t.park_id) ?? {
    id: t.park_id,
    name: t.park_name || t.area_name || "Trailclaim Territory",
    region: [t.city, t.state].filter(Boolean).join(", ") || "California",
  };
export const rockNames = [
  "Gneiss",
  "Granite",
  "Schist",
  "Sharon Conglomerate",
  "Sandstone",
  "Shale",
  "Quartz",
  "Jasper",
  "Slate",
];
export const descriptions = [
  "Alternating bands of light and dark minerals",
  "Interlocking crystals of quartz and feldspar",
  "Silvery mica flakes that catch the light",
  "Rounded quartz pebbles set in coarse sand",
  "Visible grains and warm sediment layers",
  "Thin layers of compacted mud",
  "Glassy crystals with a milky sheen",
  "Iron-rich, opaque red quartz",
  "Fine grain with flat cleavage planes",
];
export const title = (t: Trail) => t.name.split(" via ")[0];
export const elapsed = (n: number) =>
  [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
export function progress(
  history: Pick<Outing, "trail" | "recorded">[],
  t: Trail,
) {
  const ids = new Set(
    history
      .filter((h) => !h.recorded && h.trail.park_id === t.park_id)
      .map((h) => h.trail.id),
  );
  return Math.round(
    (100 * ids.size) / trails.filter((r) => r.park_id === t.park_id).length,
  );
}
// Real surveyed WGS84 [lng, lat] routes for Angeles NF (USFS & OpenStreetMap ODbL)
// Cuyahoga Valley routes remain placeholder approximations until Phase 2 expansion.
const fallbackGpsRoutes: Record<string, Point[]> = {
  ledges: [
    [-81.5094, 41.2196],
    [-81.5122, 41.2221],
    [-81.5148, 41.2249],
    [-81.5117, 41.2268],
    [-81.5089, 41.2232],
    [-81.5094, 41.2196],
  ],
  "blue-hen": [
    [-81.5632, 41.2662],
    [-81.5698, 41.2681],
    [-81.5764, 41.2699],
    [-81.5821, 41.2712],
  ],
  brandywine: [
    [-81.5396, 41.2757],
    [-81.5429, 41.2772],
    [-81.5458, 41.2751],
    [-81.5421, 41.2734],
    [-81.5396, 41.2757],
  ],
};

export const mapAttribution = angelesTrails.attribution;

export function gpsRoute(t: Trail): Point[] {
  if (t.route_coords && t.route_coords.length >= 2) {
    return t.route_coords;
  }
  const real = (
    angelesTrails.trails as unknown as Record<string, { coordinates: Point[] }>
  )[t.id];
  if (real?.coordinates?.length) return real.coordinates;
  if (fallbackGpsRoutes[t.id]?.length) return fallbackGpsRoutes[t.id];
  if (t.head_lng != null && t.head_lat != null) {
    return [
      [t.head_lng, t.head_lat],
      [t.head_lng + 0.004, t.head_lat + 0.004],
    ];
  }
  return angelesTrails.trails["baden-powell"].coordinates as Point[];
}

// Normalized sample waypoints on illustrative terrain, never navigation data.
const routes: Record<string, Point[]> = {
  "baden-powell": [
    [19, 83],
    [26, 77],
    [21, 72],
    [35, 70],
    [29, 64],
    [44, 60],
    [36, 55],
    [50, 52],
    [46, 44],
    [60, 41],
    [55, 36],
    [66, 29],
    [65, 23],
    [78, 17],
  ],
  echo: [
    [19, 83],
    [32, 78],
    [29, 71],
    [44, 67],
    [42, 58],
    [60, 55],
    [57, 48],
    [74, 46],
    [64, 38],
    [67, 33],
    [49, 30],
    [53, 24],
    [40, 17],
  ],
  ledges: [
    [43, 84],
    [28, 77],
    [23, 67],
    [31, 58],
    [24, 45],
    [29, 33],
    [46, 28],
    [54, 17],
    [69, 23],
    [80, 38],
    [69, 51],
    [75, 61],
    [61, 73],
    [45, 80],
  ],
  "blue-hen": [
    [77, 84],
    [68, 73],
    [53, 72],
    [46, 62],
    [51, 53],
    [35, 50],
    [23, 40],
    [33, 34],
    [30, 24],
    [43, 17],
  ],
};
export function route(t: Trail) {
  return (
    routes[t.id] ??
    ([
      [22, 84],
      [40, 68],
      [35, 57],
      [64, 48],
      [57, 32],
      [80, 19],
    ] as Point[])
  );
}
export function segment(points: Point[], fraction: number) {
  const n = (points.length - 1) * Math.min(1, Math.max(0, fraction)),
    i = Math.floor(n);
  const [x, y] = points[i],
    [u, v] = points[i + 1] ?? points[i];
  return [
    ...points.slice(0, i + 1),
    [x + (u - x) * (n - i), y + (v - y) * (n - i)] as Point,
  ];
}
export function distance([x, y]: Point, [u, v]: Point) {
  return (
    Math.hypot((x - u) * Math.cos(((y + v) * Math.PI) / 360), y - v) * 69.093
  );
}
export function project(track: Point[]): Point[] {
  const [lng, lat] = track[0];
  const local = track.map(([x, y]) => [
    (x - lng) * Math.cos((lat * Math.PI) / 180),
    (y - lat) * 0.67,
  ]);
  const bounds = local.reduce(
    ([a, b, c, d], [x, y]) => [
      Math.min(a, x),
      Math.max(b, x),
      Math.min(c, y),
      Math.max(d, y),
    ],
    [0, 0, 0, 0],
  );
  const [l, r, b, t] = bounds,
    scale = 64 / Math.max(r - l, t - b, 0.001);
  return local.map(([x, y]) => [
    50 + (x - (l + r) / 2) * scale,
    50 - (y - (t + b) / 2) * scale,
  ]);
}
export type CardInfo = {
  image: number | string;
  name: string;
  park: string;
  stats: string;
  badge: string;
  parkSummary?: string;
  watermark?: string;
  filename?: string;
  isRockCard?: boolean;
};
