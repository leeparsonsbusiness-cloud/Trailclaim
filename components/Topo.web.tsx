import { useEffect, useMemo, useRef, useState } from "react";
import { View, Text } from "react-native";
import Svg, {
  Defs,
  LinearGradient as SvgGradient,
  Stop,
  Path,
  Line,
  Circle,
} from "react-native-svg";
import type { Map as LeafletMap, TileLayer, LayerGroup } from "leaflet";
import { pine, gold, sienna, cream, ui } from "../theme/tokens";
import { Point, gpsRoute, route, segment } from "../data/hikes";
import { shortParkName } from "./Field";
import type { ParkCluster, Trail } from "../types/schema";
import {
  USGS_SATELLITE_TILES,
  USGS_TOPO_TILES,
  type MapLayerKind,
} from "../services/offline/mapStyle";

const LEAFLET_CSS_ID = "trailclaim-leaflet-css";

function ensureLeafletCss() {
  if (typeof document === "undefined") return;
  if (document.getElementById(LEAFLET_CSS_ID)) return;
  const link = document.createElement("link");
  link.id = LEAFLET_CSS_ID;
  link.rel = "stylesheet";
  link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
  document.head.appendChild(link);

  const style = document.createElement("style");
  style.textContent = `
    .leaflet-container { width: 100%; height: 100%; background: #dce2d5; font-family: inherit; }
    .tc-cluster-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #1A3326;
      color: #F5F0E6;
      border: 2px solid #D4A024;
      border-radius: 20px;
      padding: 5px 11px;
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
      box-shadow: 0 4px 14px rgba(10, 24, 18, 0.35);
      cursor: pointer;
      transform: translate(-50%, -50%);
    }
    .tc-cluster-count {
      background: #D4A024;
      color: #1A3326;
      border-radius: 10px;
      padding: 1px 6px;
      font-size: 10px;
      font-weight: 800;
    }
  `;
  document.head.appendChild(style);
}

const toLatLng = ([lng, lat]: Point): [number, number] => [lat, lng];

function smoothPath(pts: number[][]): string {
  if (!pts.length) return "";
  if (pts.length === 1) return `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const midX = (prev[0] + curr[0]) / 2;
    const midY = (prev[1] + curr[1]) / 2;
    d += ` Q${prev[0].toFixed(1)},${prev[1].toFixed(1)} ${midX.toFixed(1)},${midY.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L${last[0].toFixed(1)},${last[1].toFixed(1)}`;
  return d;
}

export interface TerritoryTrackItem {
  id: string;
  coords: Point[];
  verified: boolean;
}

export function Topo({
  trail,
  allTrails,
  focusTrails,
  parkClusters,
  territoryTracks,
  claimedIds = [],
  onSelectTrail,
  onSelectPark,
  onRegionChange,
  fraction,
  track = [],
  native = false,
  full = false,
  interactive = true,
  layer = "topo",
  userCoord = null,
  recenterNonce = 0,
  fitNonce = 0,
  flyTarget = null,
  bottomInset = 240,
}: {
  trail?: Trail | null;
  allTrails?: Trail[];
  focusTrails?: Trail[];
  parkClusters?: ParkCluster[];
  territoryTracks?: TerritoryTrackItem[];
  claimedIds?: string[];
  onSelectTrail?: (trailId: string) => void;
  onSelectPark?: (park: ParkCluster) => void;
  onRegionChange?: (bounds: [number, number, number, number], zoom: number) => void;
  fraction?: number;
  track?: Point[];
  native?: boolean;
  normalized?: boolean;
  full?: boolean;
  interactive?: boolean;
  layer?: MapLayerKind;
  showUserLocation?: boolean;
  userCoord?: Point | null;
  recenterNonce?: number;
  fitNonce?: number;
  flyTarget?: { lng: number; lat: number; zoom: number; nonce: number } | null;
  bottomInset?: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const tileRef = useRef<TileLayer | null>(null);
  const overlaysRef = useRef<LayerGroup | null>(null);
  const onRegionRef = useRef(onRegionChange);
  onRegionRef.current = onRegionChange;
  const [zoomVer, setZoomVer] = useState(0);

  useEffect(() => {
    ensureLeafletCss();
    const el = hostRef.current;
    if (!el || typeof window === "undefined") return;
    const L = require("leaflet") as typeof import("leaflet");

    if (!mapRef.current) {
      const map = L.map(el, {
        zoomControl: false,
        attributionControl: false,
        dragging: interactive,
        scrollWheelZoom: interactive,
        doubleClickZoom: interactive,
        touchZoom: interactive,
      });
      tileRef.current = L.tileLayer(
        layer === "satellite" ? USGS_SATELLITE_TILES : USGS_TOPO_TILES,
        { maxZoom: 16 },
      ).addTo(map);
      overlaysRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;

      let debounce: number | undefined;
      map.on("zoomend", () => setZoomVer((v) => v + 1));
      map.on("moveend", () => {
        if (!onRegionRef.current) return;
        window.clearTimeout(debounce);
        debounce = window.setTimeout(() => {
          const b = map.getBounds();
          onRegionRef.current?.(
            [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()],
            map.getZoom(),
          );
        }, 300);
      });

      const pts = trail
        ? gpsRoute(trail)
        : track.length > 1
          ? track
          : territoryTracks?.length
            ? territoryTracks.flatMap((t) => t.coords)
            : (focusTrails?.length ? focusTrails : allTrails ?? []).flatMap((t) =>
                t.head_lng != null && t.head_lat != null
                  ? ([[t.head_lng, t.head_lat]] as Point[])
                  : gpsRoute(t).slice(0, 1),
              );

      if (pts.length) {
        map.fitBounds(L.latLngBounds(pts.map(toLatLng)), {
          paddingTopLeft: [28, full ? 76 : 16],
          paddingBottomRight: [28, full ? Math.min(340, bottomInset) : 44],
          maxZoom: 13,
          animate: false,
        });
      } else {
        map.setView([34.24, -118.12], 11);
      }
    }

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() =>
            mapRef.current?.invalidateSize({ animate: false }),
          )
        : null;
    observer?.observe(el);
    const t = window.setTimeout(
      () => mapRef.current?.invalidateSize({ animate: false }),
      140,
    );
    return () => {
      window.clearTimeout(t);
      observer?.disconnect();
    };
  }, [interactive]);

  // Swap basemap tiles cleanly when layer switches
  useEffect(() => {
    const map = mapRef.current;
    if (!map || typeof window === "undefined") return;
    const L = require("leaflet") as typeof import("leaflet");
    tileRef.current?.remove();
    tileRef.current = L.tileLayer(
      layer === "satellite" ? USGS_SATELLITE_TILES : USGS_TOPO_TILES,
      { maxZoom: 16 },
    ).addTo(map);
    tileRef.current.bringToBack();
  }, [layer]);

  // Redraw clickable pins, labeled park cluster pills, territory gold webs, and active route
  useEffect(() => {
    const map = mapRef.current;
    const group = overlaysRef.current;
    if (!map || !group || typeof window === "undefined") return;
    const L = require("leaflet") as typeof import("leaflet");
    group.clearLayers();

    if (territoryTracks?.length) {
      for (const item of territoryTracks) {
        if (item.coords.length < 2) continue;
        const latLngs = item.coords.map(toLatLng);
        L.polyline(latLngs, { color: gold, weight: 9, opacity: 0.34 }).addTo(group);
        L.polyline(latLngs, { color: gold, weight: 4, opacity: 1 }).addTo(group);
      }
    }

    const showClusters = Boolean(
      parkClusters?.length && !trail && map.getZoom() < 9.5 && !territoryTracks,
    );

    if (showClusters && parkClusters) {
      for (const p of parkClusters) {
        const label = shortParkName(p.name);
        const icon = L.divIcon({
          className: "",
          html: `<div class="tc-cluster-pill"><span>${label}</span><span class="tc-cluster-count">${p.trail_count}</span></div>`,
          iconSize: [0, 0],
        });
        const marker = L.marker([p.center_lat, p.center_lng], { icon });
        if (onSelectPark) marker.on("click", () => onSelectPark(p));
        marker.addTo(group);
      }
    } else if (!territoryTracks) {
      const list = allTrails ?? (trail ? [trail] : []);
      for (const t of list) {
        if (t.id === trail?.id) continue;
        const pt: Point =
          t.head_lng != null && t.head_lat != null
            ? [t.head_lng, t.head_lat]
            : gpsRoute(t)[0];
        if (!pt) continue;
        const isClaimed = claimedIds.includes(t.id);
        const pin = L.circleMarker(toLatLng(pt), {
          radius: t.is_signature_10 ? 7 : 5.5,
          color: cream,
          weight: 2.2,
          fillColor: isClaimed ? gold : pine,
          fillOpacity: 0.96,
        }).bindTooltip(`${t.name} (${t.distance_mi.toFixed(1)} mi)`, {
          direction: "top",
          offset: [0, -8],
        });
        if (onSelectTrail) pin.on("click", () => onSelectTrail(t.id));
        pin.addTo(group);
      }
    }

    if (trail) {
      const pts = gpsRoute(trail);
      const latLngs = pts.map(toLatLng);
      const isClaimed = claimedIds.includes(trail.id);

      L.polyline(latLngs, { color: cream, weight: 6, opacity: 0.78 }).addTo(group);
      L.polyline(latLngs, {
        color: isClaimed ? gold : pine,
        weight: 3.6,
        dashArray: isClaimed ? undefined : "6 6",
        opacity: 0.94,
      }).addTo(group);

      if (latLngs.length) {
        L.circleMarker(latLngs[0], {
          radius: 8,
          color: cream,
          weight: 2.5,
          fillColor: sienna,
          fillOpacity: 1,
        })
          .bindTooltip("Trailhead", { direction: "top", offset: [0, -8] })
          .addTo(group);

        L.circleMarker(latLngs[latLngs.length - 1], {
          radius: 6.5,
          color: cream,
          weight: 2,
          fillColor: trail.is_summit ? gold : pine,
          fillOpacity: 1,
        })
          .bindTooltip(
            trail.is_summit
              ? `Summit (+${trail.elevation_gain_ft.toLocaleString()} ft)`
              : "End",
            { direction: "top", offset: [0, -8] },
          )
          .addTo(group);
      }
    }

    const painted =
      native && track.length > 1
        ? track
        : trail && fraction && fraction > 0
          ? segment(gpsRoute(trail), fraction)
          : [];
    if (painted.length > 1) {
      const pLatLngs = painted.map(toLatLng);
      L.polyline(pLatLngs, { color: gold, weight: 10, opacity: 0.34 }).addTo(group);
      L.polyline(pLatLngs, { color: gold, weight: 4.5, opacity: 1 }).addTo(group);
    }

    if (userCoord) {
      const u = toLatLng(userCoord);
      L.circleMarker(u, {
        radius: 15,
        stroke: false,
        fillColor: "#2973bf",
        fillOpacity: 0.25,
      }).addTo(group);
      L.circleMarker(u, {
        radius: 6.5,
        color: "#ffffff",
        weight: 2.5,
        fillColor: "#2973bf",
        fillOpacity: 1,
      }).addTo(group);
    }
  }, [
    trail,
    allTrails,
    parkClusters,
    territoryTracks,
    claimedIds,
    fraction,
    track,
    native,
    userCoord,
    onSelectTrail,
    onSelectPark,
    zoomVer,
  ]);

  // Recenter on user GPS dead-center above bottom sheet
  useEffect(() => {
    const map = mapRef.current;
    if (!map || recenterNonce <= 0 || !userCoord || typeof window === "undefined") return;
    const L = require("leaflet") as typeof import("leaflet");
    const [lng, lat] = userCoord;
    const dLat = 0.0065;
    const dLng = dLat / Math.max(0.25, Math.cos((lat * Math.PI) / 180));
    map.fitBounds(
      L.latLngBounds([
        [lat - dLat, lng - dLng],
        [lat + dLat, lng + dLng],
      ]),
      {
        paddingTopLeft: [24, 82],
        paddingBottomRight: [24, Math.min(360, bottomInset)],
        maxZoom: 15,
        animate: true,
      },
    );
  }, [recenterNonce, userCoord, bottomInset]);

  // Fit bounds when selected trail or focused park changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || fitNonce <= 0 || typeof window === "undefined") return;
    const L = require("leaflet") as typeof import("leaflet");
    const pts = trail
      ? gpsRoute(trail)
      : (focusTrails?.length ? focusTrails : allTrails ?? []).flatMap((t) =>
          t.head_lng != null && t.head_lat != null
            ? ([[t.head_lng, t.head_lat]] as Point[])
            : gpsRoute(t).slice(0, 1),
        );
    if (pts.length) {
      map.fitBounds(L.latLngBounds(pts.map(toLatLng)), {
        paddingTopLeft: [28, 76],
        paddingBottomRight: [28, Math.min(340, bottomInset)],
        maxZoom: 14,
        animate: true,
      });
    }
  }, [fitNonce, trail, focusTrails, allTrails, bottomInset]);

  // Fly to park cluster or searched city
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    const L = require("leaflet") as typeof import("leaflet");
    const dLat = flyTarget.zoom <= 9 ? 1.8 : flyTarget.zoom <= 10.5 ? 0.18 : 0.06;
    const dLng = dLat / Math.max(0.25, Math.cos((flyTarget.lat * Math.PI) / 180));
    map.fitBounds(
      L.latLngBounds([
        [flyTarget.lat - dLat, flyTarget.lng - dLng],
        [flyTarget.lat + dLat, flyTarget.lng + dLng],
      ]),
      {
        paddingTopLeft: [24, 78],
        paddingBottomRight: [24, Math.min(340, bottomInset)],
        maxZoom: flyTarget.zoom,
        animate: true,
      },
    );
  }, [flyTarget, bottomInset]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 0,
        isolation: "isolate",
        backgroundColor: "#dce2d5",
        overflow: "hidden",
      }}
    >
      <div ref={hostRef} style={{ position: "absolute", inset: 0 }} />
      <div
        style={{
          position: "absolute",
          left: 10,
          bottom: full ? Math.max(8, bottomInset + 6) : 6,
          zIndex: 450,
          pointerEvents: "none",
          background: "rgba(245, 240, 230, 0.88)",
          color: "#1A3326",
          fontSize: 9,
          padding: "2px 6px",
          borderRadius: 6,
          fontFamily: "monospace",
        }}
      >
        USGS {layer === "satellite" ? "Imagery" : "Topo"} · © OSM · USFS
      </div>
    </div>
  );
}

export function Profile({
  trail,
  progress,
}: {
  trail: Trail;
  progress?: number;
}) {
  const realElev =
    Array.isArray(trail.elevation_profile) && trail.elevation_profile.length >= 3
      ? trail.elevation_profile
      : null;

  const pts = useMemo(() => {
    if (realElev) {
      const minE = Math.min(...realElev);
      const maxE = Math.max(...realElev);
      const span = Math.max(40, maxE - minE);
      return realElev.map((e, i) => [
        (300 * i) / Math.max(1, realElev.length - 1),
        60 - ((e - minE) / span) * 48,
      ]);
    }
    return route(trail).map(([x, y], i, points) => [
      (300 * i) / Math.max(1, points.length - 1),
      trail.is_summit
        ? y * 0.56 + Math.sin(i * 2) * 5
        : 36 + Math.sin(x) * 12 + Math.cos(y) * 9,
    ]);
  }, [realElev, trail]);

  const strokeD = smoothPath(pts);
  const fillD = pts.length ? `${strokeD} L300,70 L0,70 Z` : "";
  const clamped =
    progress !== undefined ? Math.min(1, Math.max(0, progress)) : undefined;
  const dotIdx =
    clamped !== undefined
      ? Math.min(pts.length - 1, Math.round(clamped * (pts.length - 1)))
      : -1;
  const dot = dotIdx >= 0 ? pts[dotIdx] : null;
  const startFt = realElev ? realElev[0] : null;
  const peakFt = realElev
    ? Math.max(...realElev)
    : trail.summit_elevation_ft ?? null;

  return (
    <View style={{ gap: 6 }}>
      <Svg
        width="100%"
        height={72}
        viewBox="0 0 300 72"
        preserveAspectRatio="none"
      >
        <Defs>
          <SvgGradient id="elevFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={gold} stopOpacity={0.42} />
            <Stop offset="100%" stopColor={gold} stopOpacity={0.04} />
          </SvgGradient>
        </Defs>
        {[18, 40, 62].map((y) => (
          <Line
            key={y}
            x1="0"
            y1={y}
            x2="300"
            y2={y}
            stroke="#1a3326"
            strokeOpacity={0.08}
            strokeDasharray="3 4"
            strokeWidth={1}
          />
        ))}
        {!!fillD && <Path d={fillD} fill="url(#elevFill)" />}
        {!!strokeD && (
          <Path
            d={strokeD}
            stroke={gold}
            fill="none"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {dot && (
          <>
            <Circle cx={dot[0]} cy={dot[1]} r={7} fill="#d4a02448" />
            <Circle
              cx={dot[0]}
              cy={dot[1]}
              r={3.8}
              fill={gold}
              stroke={pine}
              strokeWidth={1.6}
            />
          </>
        )}
      </Svg>
      {(startFt != null || peakFt != null) && (
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ fontFamily: ui, fontSize: 10.5, color: "#647063" }}>
            {startFt != null ? `Start ${startFt.toLocaleString()} ft` : "Trailhead"}
          </Text>
          <Text style={{ fontFamily: ui, fontSize: 10.5, color: sienna }}>
            +{trail.elevation_gain_ft.toLocaleString()} ft gain
          </Text>
          <Text style={{ fontFamily: ui, fontSize: 10.5, color: "#647063" }}>
            {peakFt != null ? `High ${peakFt.toLocaleString()} ft` : ""}
          </Text>
        </View>
      )}
    </View>
  );
}
