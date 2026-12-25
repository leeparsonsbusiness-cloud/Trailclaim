import { useEffect, useRef } from "react";
import Svg, { Polyline as SvgPolyline, Polygon, Circle } from "react-native-svg";
import type {
  Map as LeafletMap,
  TileLayer,
  LayerGroup,
} from "leaflet";
import { pine, gold, sienna, cream } from "../theme/tokens";
import { Point, gpsRoute, route, segment } from "../data/hikes";
import type { Trail } from "../types/schema";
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
  style.textContent = `.leaflet-container { width: 100%; height: 100%; background: #dce2d5; font-family: inherit; }`;
  document.head.appendChild(style);
}

const toLatLng = ([lng, lat]: Point): [number, number] => [lat, lng];

export function Topo({
  trail,
  allTrails,
  focusTrails,
  claimedIds = [],
  onSelectTrail,
  fraction,
  track = [],
  native = false,
  full = false,
  interactive = true,
  layer = "topo",
  userCoord = null,
  recenterNonce = 0,
  fitNonce = 0,
  bottomInset = 240,
}: {
  trail?: Trail | null;
  allTrails?: Trail[];
  focusTrails?: Trail[];
  claimedIds?: string[];
  onSelectTrail?: (trailId: string) => void;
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
  bottomInset?: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const tileRef = useRef<TileLayer | null>(null);
  const overlaysRef = useRef<LayerGroup | null>(null);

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

      const pts = trail
        ? gpsRoute(trail)
        : track.length > 1
          ? track
          : (focusTrails?.length ? focusTrails : allTrails ?? []).flatMap((t) =>
              gpsRoute(t),
            );
      if (pts.length) {
        map.fitBounds(L.latLngBounds(pts.map(toLatLng)), {
          paddingTopLeft: [28, full ? 76 : 18],
          paddingBottomRight: [28, full ? Math.min(300, bottomInset) : 18],
          maxZoom: 15,
          animate: false,
        });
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

  // Redraw clickable trails, gold progress, and pins
  useEffect(() => {
    const map = mapRef.current;
    const group = overlaysRef.current;
    if (!map || !group || typeof window === "undefined") return;
    const L = require("leaflet") as typeof import("leaflet");
    group.clearLayers();

    const list = allTrails ?? (trail ? [trail] : []);
    for (const t of list) {
      if (t.id === trail?.id) continue;
      const pts = gpsRoute(t).map(toLatLng);
      const isClaimed = claimedIds.includes(t.id);
      const line = L.polyline(pts, {
        color: isClaimed ? gold : pine,
        weight: 2.6,
        opacity: 0.65,
      });
      if (onSelectTrail) line.on("click", () => onSelectTrail(t.id));
      line.addTo(group);

      if (pts.length) {
        const pin = L.circleMarker(pts[0], {
          radius: 6.5,
          color: cream,
          weight: 2.5,
          fillColor: isClaimed ? gold : pine,
          fillOpacity: 1,
        }).bindTooltip(t.name, { direction: "top", offset: [0, -8] });
        if (onSelectTrail) pin.on("click", () => onSelectTrail(t.id));
        pin.addTo(group);
      }
    }

    if (trail) {
      const pts = gpsRoute(trail);
      const latLngs = pts.map(toLatLng);
      const isClaimed = claimedIds.includes(trail.id);

      L.polyline(latLngs, {
        color: cream,
        weight: 6,
        opacity: 0.72,
      }).addTo(group);

      L.polyline(latLngs, {
        color: isClaimed ? gold : pine,
        weight: 3.5,
        dashArray: isClaimed ? undefined : "6 6",
        opacity: 0.92,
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
              : "Turnaround",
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
      L.polyline(pLatLngs, {
        color: gold,
        weight: 10,
        opacity: 0.34,
      }).addTo(group);
      L.polyline(pLatLngs, {
        color: gold,
        weight: 4.5,
        opacity: 1,
      }).addTo(group);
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
  }, [trail, allTrails, claimedIds, fraction, track, native, userCoord, onSelectTrail]);

  // Recenter on user GPS dead-center in the visible area above the bottom sheet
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
          gpsRoute(t),
        );
    if (pts.length) {
      map.fitBounds(L.latLngBounds(pts.map(toLatLng)), {
        paddingTopLeft: [28, 76],
        paddingBottomRight: [28, Math.min(300, bottomInset)],
        maxZoom: 15,
        animate: true,
      });
    }
  }, [fitNonce, trail, focusTrails, allTrails, bottomInset]);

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
          bottom: full ? Math.max(8, bottomInset - 16) : 6,
          zIndex: 450,
          pointerEvents: "none",
          background: "rgba(245, 240, 230, 0.86)",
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
  const pts = route(trail).map(([x, y], i, points) => [
    (300 * i) / Math.max(1, points.length - 1),
    trail.is_summit
      ? y * 0.56 + Math.sin(i * 2) * 5
      : 36 + Math.sin(x) * 12 + Math.cos(y) * 9,
  ]);
  const data = pts.map((a) => a.join(",")).join(" ");
  const clamped =
    progress !== undefined ? Math.min(1, Math.max(0, progress)) : undefined;
  const dotIdx =
    clamped !== undefined
      ? Math.min(pts.length - 1, Math.round(clamped * (pts.length - 1)))
      : -1;
  const dot = dotIdx >= 0 ? pts[dotIdx] : null;
  return (
    <Svg
      width="100%"
      height={62}
      viewBox="0 0 300 64"
      preserveAspectRatio="none"
    >
      <Polygon points={"0,64 " + data + " 300,64"} fill="#d4a02444" />
      <SvgPolyline points={data} stroke={sienna} fill="none" strokeWidth={2} />
      {dot && (
        <>
          <Circle cx={dot[0]} cy={dot[1]} r={6} fill="#d4a02455" />
          <Circle
            cx={dot[0]}
            cy={dot[1]}
            r={3.5}
            fill={gold}
            stroke={pine}
            strokeWidth={1.5}
          />
        </>
      )}
    </Svg>
  );
}
