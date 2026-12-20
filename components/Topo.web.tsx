import { useEffect, useRef } from "react";
import Svg, { Polyline as SvgPolyline, Polygon } from "react-native-svg";
import type {
  Map as LeafletMap,
  Polyline as LeafletPolyline,
  CircleMarker,
} from "leaflet";
import { pine, gold, sienna } from "../theme/tokens";
import { Point, gpsRoute, route, segment } from "../data/hikes";
import type { Trail } from "../types/schema";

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
  fraction,
  track = [],
  native = false,
  full = false,
}: {
  trail: Trail;
  fraction?: number;
  track?: Point[];
  native?: boolean;
  normalized?: boolean;
  full?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const baseLineRef = useRef<LeafletPolyline | null>(null);
  const glowLineRef = useRef<LeafletPolyline | null>(null);
  const goldLineRef = useRef<LeafletPolyline | null>(null);
  const startDotRef = useRef<CircleMarker | null>(null);
  const endDotRef = useRef<CircleMarker | null>(null);
  const hikerHaloRef = useRef<CircleMarker | null>(null);
  const hikerDotRef = useRef<CircleMarker | null>(null);

  useEffect(() => {
    ensureLeafletCss();
    const el = hostRef.current;
    if (!el || typeof window === "undefined") return;

    const L = require("leaflet") as typeof import("leaflet");

    if (!mapRef.current) {
      const map = L.map(el, {
        zoomControl: false,
        attributionControl: false,
        dragging: full,
        scrollWheelZoom: full,
        doubleClickZoom: full,
        touchZoom: full,
      });

      // Official USGS National Map Topo tiles (real contour lines & trails)
      L.tileLayer(
        "https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}",
        { maxZoom: 16 },
      ).addTo(map);

      mapRef.current = map;
    }

    const map = mapRef.current;
    const pts = gpsRoute(trail);
    const latLngs = pts.map(toLatLng);

    baseLineRef.current?.remove();
    glowLineRef.current?.remove();
    goldLineRef.current?.remove();
    startDotRef.current?.remove();
    endDotRef.current?.remove();
    hikerHaloRef.current?.remove();
    hikerDotRef.current?.remove();

    baseLineRef.current = L.polyline(latLngs, {
      color: pine,
      weight: full ? 3.5 : 2.5,
      dashArray: "6 6",
      opacity: 0.78,
    }).addTo(map);

    const paintedPts =
      native && track.length > 1 ? track : segment(pts, fraction ?? 1);
    const paintedLatLngs = paintedPts.map(toLatLng);

    glowLineRef.current = L.polyline(paintedLatLngs, {
      color: gold,
      weight: full ? 10 : 6,
      opacity: 0.32,
    }).addTo(map);

    goldLineRef.current = L.polyline(paintedLatLngs, {
      color: gold,
      weight: full ? 4.5 : 3,
      opacity: 1,
    }).addTo(map);

    if (latLngs.length) {
      startDotRef.current = L.circleMarker(latLngs[0], {
        radius: 5,
        color: "#ffffff",
        weight: 2,
        fillColor: pine,
        fillOpacity: 1,
      }).addTo(map);

      const endPt = latLngs[latLngs.length - 1];
      endDotRef.current = L.circleMarker(endPt, {
        radius: 7,
        color: "#F5F0E6",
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
        .addTo(map);
    }

    const activePt = paintedLatLngs[paintedLatLngs.length - 1];
    if (
      activePt &&
      fraction !== undefined &&
      (!full || fraction < 1 || native)
    ) {
      hikerHaloRef.current = L.circleMarker(activePt, {
        radius: 16,
        stroke: false,
        fillColor: "#2973bf",
        fillOpacity: 0.25,
      }).addTo(map);

      hikerDotRef.current = L.circleMarker(activePt, {
        radius: 7,
        color: "#ffffff",
        weight: 3,
        fillColor: "#2973bf",
        fillOpacity: 1,
      }).addTo(map);
    }

    const fit = () => {
      map.invalidateSize({ animate: false });
      if (latLngs.length) {
        map.fitBounds(L.latLngBounds(latLngs), {
          padding: full ? [64, 64] : [20, 20],
          maxZoom: 15,
          animate: false,
        });
      }
    };

    fit();
    const timer = window.setTimeout(fit, 150);
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => fit())
        : null;
    observer?.observe(el);

    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [trail.id, full]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pts = gpsRoute(trail);
    const paintedPts =
      native && track.length > 1 ? track : segment(pts, fraction ?? 1);
    const paintedLatLngs = paintedPts.map(toLatLng);
    glowLineRef.current?.setLatLngs(paintedLatLngs);
    goldLineRef.current?.setLatLngs(paintedLatLngs);

    const activePt = paintedLatLngs[paintedLatLngs.length - 1];
    if (activePt && hikerHaloRef.current && hikerDotRef.current) {
      hikerHaloRef.current.setLatLng(activePt);
      hikerDotRef.current.setLatLng(activePt);
    }
  }, [fraction, track, native, trail]);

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
        backgroundColor: "#dce2d5",
        overflow: "hidden",
      }}
    >
      <div ref={hostRef} style={{ position: "absolute", inset: 0 }} />
      <div
        style={{
          position: "absolute",
          right: 6,
          bottom: 4,
          zIndex: 450,
          pointerEvents: "none",
          background: "rgba(245, 240, 230, 0.78)",
          color: "#1A3326",
          fontSize: 9,
          padding: "2px 6px",
          borderRadius: 6,
          fontFamily: "monospace",
        }}
      >
        USGS Topo · © OpenStreetMap contributors · USFS
      </div>
    </div>
  );
}

export function Profile({ trail }: { trail: Trail }) {
  const p = route(trail).map(([x, y], i, points) => [
    (300 * i) / (points.length - 1),
    trail.is_summit
      ? y * 0.56 + Math.sin(i * 2) * 5
      : 36 + Math.sin(x) * 12 + Math.cos(y) * 9,
  ]);
  const data = p.map((a) => a.join(",")).join(" ");
  return (
    <Svg
      width="100%"
      height={62}
      viewBox="0 0 300 64"
      preserveAspectRatio="none"
    >
      <Polygon points={"0,64 " + data + " 300,64"} fill="#d4a02444" />
      <SvgPolyline points={data} stroke={sienna} fill="none" strokeWidth={2} />
    </Svg>
  );
}
