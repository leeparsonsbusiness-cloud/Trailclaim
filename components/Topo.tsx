import { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, {
  Defs,
  LinearGradient as SvgGradient,
  Stop,
  Path,
  Line,
  Circle,
} from "react-native-svg";
import {
  Map,
  Camera,
  GeoJSONSource,
  Layer,
  NativeUserLocation,
  type CameraRef,
  type LngLatBounds,
  type ViewStateChangeEvent,
} from "@maplibre/maplibre-react-native";
import { pine, gold, mono, sienna, cream, ui } from "../theme/tokens";
import { Point, gpsRoute, route, segment } from "../data/hikes";
import { shortParkName } from "./Field";
import type { ParkCluster, Trail } from "../types/schema";
import {
  getMapAttribution,
  getMapStyle,
  type MapLayerKind,
} from "../services/offline/mapStyle";

const EASY_COLOR = "#2e6f40";
const MOD_COLOR = "#1A3326";
const HARD_COLOR = "#C85A2B";

function boundsFor(points: Point[]): LngLatBounds {
  let west = Infinity,
    south = Infinity,
    east = -Infinity,
    north = -Infinity;
  for (const [lng, lat] of points) {
    if (lng < west) west = lng;
    if (lng > east) east = lng;
    if (lat < south) south = lat;
    if (lat > north) north = lat;
  }
  const padLng = Math.max(0.0025, (east - west) * 0.18);
  const padLat = Math.max(0.0025, (north - south) * 0.18);
  return [west - padLng, south - padLat, east + padLng, north + padLat];
}

function userBounds([lng, lat]: Point): LngLatBounds {
  const cosLat = Math.max(0.25, Math.cos((lat * Math.PI) / 180));
  const dLat = 0.0065;
  const dLng = dLat / cosLat;
  return [lng - dLng, lat - dLat, lng + dLng, lat + dLat];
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
  showUserLocation = true,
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
  const cameraRef = useRef<CameraRef>(null);
  const [mapReady, setMapReady] = useState(false);
  const [hasLayout, setHasLayout] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(11.5);
  const lastRecenterRef = useRef(0);
  const lastFitRef = useRef(0);
  const lastFlyRef = useRef(0);
  const regionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const trailPts = useMemo(() => (trail ? gpsRoute(trail) : []), [trail]);

  const focusPts = useMemo(() => {
    if (territoryTracks?.length) {
      return territoryTracks.flatMap((t) => t.coords);
    }
    const list = focusTrails?.length ? focusTrails : allTrails ?? [];
    return list.flatMap((t) =>
      t.head_lng != null && t.head_lat != null
        ? ([[t.head_lng, t.head_lat]] as Point[])
        : gpsRoute(t).slice(0, 1),
    );
  }, [territoryTracks, focusTrails, allTrails]);

  const initialBounds = useMemo(() => {
    if (trailPts.length) return boundsFor(trailPts);
    if (track.length > 1) return boundsFor(track);
    if (territoryTracks?.length && focusPts.length) return boundsFor(focusPts);
    if (userCoord) return userBounds(userCoord);
    if (focusPts.length) return boundsFor(focusPts);
    return [-118.35, 34.08, -117.7, 34.42] as LngLatBounds;
  }, [trailPts, track, territoryTracks, userCoord, focusPts]);

  // Center blue dot cleanly above bottom sheet
  useEffect(() => {
    if (!mapReady || !hasLayout || !userCoord) return;
    if (recenterNonce <= lastRecenterRef.current) return;
    const targetNonce = recenterNonce;
    const timer = setTimeout(() => {
      lastRecenterRef.current = targetNonce;
      cameraRef.current?.fitBounds(userBounds(userCoord), {
        padding: { top: 82, right: 24, bottom: bottomInset, left: 24 },
        duration: 460,
      });
    }, 60);
    return () => clearTimeout(timer);
  }, [mapReady, hasLayout, recenterNonce, userCoord, bottomInset]);

  // Fit selected trail or focused park
  useEffect(() => {
    if (!mapReady || !hasLayout) return;
    if (fitNonce <= lastFitRef.current) return;
    const target = trailPts.length ? trailPts : focusPts;
    if (!target.length) return;
    const targetNonce = fitNonce;
    const timer = setTimeout(() => {
      lastFitRef.current = targetNonce;
      cameraRef.current?.fitBounds(boundsFor(target), {
        padding: { top: 90, right: 28, bottom: bottomInset, left: 28 },
        duration: 460,
      });
    }, 60);
    return () => clearTimeout(timer);
  }, [mapReady, hasLayout, fitNonce, trailPts, focusPts, bottomInset]);

  // Fly to a tapped park cluster or searched city
  useEffect(() => {
    if (!mapReady || !hasLayout || !flyTarget) return;
    if (flyTarget.nonce <= lastFlyRef.current) return;
    lastFlyRef.current = flyTarget.nonce;
    const dLat = flyTarget.zoom <= 8 ? 2.4 : flyTarget.zoom <= 10 ? 0.16 : 0.05;
    const dLng = dLat / Math.max(0.25, Math.cos((flyTarget.lat * Math.PI) / 180));
    cameraRef.current?.fitBounds(
      [
        flyTarget.lng - dLng,
        flyTarget.lat - dLat,
        flyTarget.lng + dLng,
        flyTarget.lat + dLat,
      ],
      {
        padding: { top: 84, right: 24, bottom: bottomInset, left: 24 },
        duration: 500,
      },
    );
  }, [mapReady, hasLayout, flyTarget, bottomInset]);

  useEffect(() => {
    return () => {
      if (regionTimerRef.current) clearTimeout(regionTimerRef.current);
    };
  }, []);

  const showClusters = Boolean(
    parkClusters?.length && !trail && zoomLevel < 9.5 && !territoryTracks,
  );

  const clustersGeoJson = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: (parkClusters ?? []).map((p) => ({
        type: "Feature" as const,
        id: p.park_id,
        properties: {
          park_id: p.park_id,
          label: `${shortParkName(p.name)}\n${p.trail_count} trails`,
          count: String(p.trail_count),
        },
        geometry: {
          type: "Point" as const,
          coordinates: [p.center_lng, p.center_lat],
        },
      })),
    }),
    [parkClusters],
  );

  // Real clickable trail network paths while browsing a park (AllTrails-grade clarity!)
  const networkLinesGeoJson = useMemo(() => {
    if (showClusters || territoryTracks || !allTrails?.length) {
      return { type: "FeatureCollection" as const, features: [] };
    }
    return {
      type: "FeatureCollection" as const,
      features: allTrails
        .filter((t) => t.id !== trail?.id && (t.route_coords?.length ?? 0) >= 2)
        .slice(0, 45)
        .map((t) => ({
          type: "Feature" as const,
          id: t.id,
          properties: {
            id: t.id,
            claimed: claimedIds.includes(t.id) ? 1 : 0,
            diff: t.difficulty ?? "moderate",
          },
          geometry: {
            type: "LineString" as const,
            coordinates: t.route_coords!,
          },
        })),
    };
  }, [showClusters, territoryTracks, allTrails, trail?.id, claimedIds]);

  const trailheadPinsGeoJson = useMemo(() => {
    if (showClusters || territoryTracks) {
      return { type: "FeatureCollection" as const, features: [] };
    }
    const list = allTrails ?? (trail ? [trail] : []);
    return {
      type: "FeatureCollection" as const,
      features: list.map((t) => {
        const pt: Point =
          t.head_lng != null && t.head_lat != null
            ? [t.head_lng, t.head_lat]
            : gpsRoute(t)[0];
        return {
          type: "Feature" as const,
          id: t.id,
          properties: {
            id: t.id,
            selected: t.id === trail?.id ? 1 : 0,
            claimed: claimedIds.includes(t.id) ? 1 : 0,
            sig: t.is_signature_10 ? 1 : 0,
            diff: t.difficulty ?? "moderate",
          },
          geometry: { type: "Point" as const, coordinates: pt },
        };
      }),
    };
  }, [showClusters, territoryTracks, allTrails, trail, claimedIds]);

  const territoryGeoJson = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: (territoryTracks ?? [])
        .filter((t) => t.coords.length >= 2)
        .map((t) => ({
          type: "Feature" as const,
          id: t.id,
          properties: { verified: t.verified ? 1 : 0 },
          geometry: { type: "LineString" as const, coordinates: t.coords },
        })),
    }),
    [territoryTracks],
  );

  const paintedPts = useMemo(() => {
    if (native) return track.length > 1 ? track : [];
    if (!trailPts.length) return [];
    return segment(trailPts, fraction ?? 0);
  }, [native, track, trailPts, fraction]);

  const baseGeoJson = useMemo(
    () => ({
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "LineString" as const,
        coordinates:
          trailPts.length >= 2
            ? trailPts
            : [
                [-118.12, 34.2],
                [-118.12, 34.2],
              ],
      },
    }),
    [trailPts],
  );

  const goldGeoJson = useMemo(
    () => ({
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "LineString" as const,
        coordinates:
          paintedPts.length > 1
            ? paintedPts
            : [
                [-118.12, 34.2],
                [-118.12, 34.2],
              ],
      },
    }),
    [paintedPts],
  );

  const startEndGeoJson = useMemo(() => {
    const start = trailPts[0];
    const end = trailPts[trailPts.length - 1];
    const features: Array<{
      type: "Feature";
      properties: { kind: string; summit: number };
      geometry: { type: "Point"; coordinates: Point };
    }> = [];
    if (start) {
      features.push({
        type: "Feature",
        properties: { kind: "start", summit: 0 },
        geometry: { type: "Point", coordinates: start },
      });
    }
    if (end && trailPts.length > 1) {
      features.push({
        type: "Feature",
        properties: { kind: "end", summit: trail?.is_summit ? 1 : 0 },
        geometry: { type: "Point", coordinates: end },
      });
    }
    return { type: "FeatureCollection" as const, features };
  }, [trailPts, trail?.is_summit]);

  const hasGold = paintedPts.length > 1;
  const activeStyle = getMapStyle(layer);
  const isSelectedClaimed = Boolean(trail && claimedIds.includes(trail.id));
  const selectedCoreColor = isSelectedClaimed
    ? gold
    : trail?.difficulty === "hard"
      ? HARD_COLOR
      : trail?.difficulty === "easy"
        ? EASY_COLOR
        : sienna;

  function handleRegionDidChange(e: { nativeEvent: ViewStateChangeEvent }) {
    const { bounds, zoom } = e.nativeEvent;
    setZoomLevel(zoom);
    if (!onRegionChange || !bounds) return;
    if (regionTimerRef.current) clearTimeout(regionTimerRef.current);
    regionTimerRef.current = setTimeout(() => {
      onRegionChange([bounds[0], bounds[1], bounds[2], bounds[3]], zoom);
    }, 320);
  }

  return (
    <View
      onLayout={() => setHasLayout(true)}
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: "#dce2d5", overflow: "hidden", zIndex: 0 },
      ]}
    >
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={activeStyle}
        dragPan={interactive}
        touchZoom={interactive}
        doubleTapZoom={interactive}
        touchRotate={false}
        touchPitch={false}
        logo={false}
        attribution={false}
        compass={full}
        onDidFinishLoadingMap={() => setMapReady(true)}
        onDidFinishLoadingStyle={() => setMapReady(true)}
        onRegionDidChange={handleRegionDidChange}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            bounds: initialBounds,
            padding: full
              ? { top: 84, right: 24, bottom: bottomInset, left: 24 }
              : { top: 16, right: 20, bottom: 44, left: 20 },
          }}
          maxZoom={16}
        />

        {/* Real Golden Territory Multi-Track Layer (Profile -> My Territory) */}
        {territoryGeoJson.features.length > 0 && (
          <GeoJSONSource id="territory-tracks" data={territoryGeoJson}>
            <Layer
              id="territory-glow"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": gold,
                "line-width": 11,
                "line-opacity": 0.36,
              }}
            />
            <Layer
              id="territory-core"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": gold,
                "line-width": 4.2,
                "line-opacity": 1,
              }}
            />
          </GeoJSONSource>
        )}

        {/* Real Clickable Trail Network Lines Across the Active Park */}
        {networkLinesGeoJson.features.length > 0 && (
          <GeoJSONSource
            id="trail-network"
            data={networkLinesGeoJson}
            onPress={(e) => {
              const id = e.nativeEvent.features?.[0]?.properties?.id;
              if (typeof id === "string") onSelectTrail?.(id);
            }}
          >
            <Layer
              id="trail-network-casing"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": cream,
                "line-width": 4.6,
                "line-opacity": layer === "hybrid" ? 0.65 : 0.78,
              }}
            />
            <Layer
              id="trail-network-core"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": [
                  "case",
                  ["==", ["get", "claimed"], 1],
                  gold,
                  ["==", ["get", "diff"], "easy"],
                  EASY_COLOR,
                  ["==", ["get", "diff"], "hard"],
                  HARD_COLOR,
                  MOD_COLOR,
                ],
                "line-width": 2.4,
                "line-opacity": trail ? 0.45 : 0.86,
              }}
            />
          </GeoJSONSource>
        )}

        {/* Zoomed-out Labeled Park Cluster Bubbles */}
        {showClusters && clustersGeoJson.features.length > 0 && (
          <GeoJSONSource
            id="park-clusters"
            data={clustersGeoJson}
            onPress={(e) => {
              const pid = e.nativeEvent.features?.[0]?.properties?.park_id;
              const found = parkClusters?.find((p) => p.park_id === pid);
              if (found) onSelectPark?.(found);
            }}
          >
            <Layer
              id="park-cluster-halo"
              type="circle"
              paint={{
                "circle-radius": 27,
                "circle-color": gold,
                "circle-opacity": 0.22,
              }}
            />
            <Layer
              id="park-cluster-circles"
              type="circle"
              paint={{
                "circle-radius": 21,
                "circle-color": pine,
                "circle-stroke-color": gold,
                "circle-stroke-width": 2.4,
              }}
            />
            <Layer
              id="park-cluster-count"
              type="symbol"
              layout={{
                "text-field": ["get", "count"],
                "text-size": 12.5,
                "text-allow-overlap": true,
              }}
              paint={{
                "text-color": gold,
              }}
            />
            <Layer
              id="park-cluster-names"
              type="symbol"
              layout={{
                "text-field": ["get", "label"],
                "text-size": 10.5,
                "text-offset": [0, 2.45],
                "text-anchor": "top",
                "text-allow-overlap": false,
              }}
              paint={{
                "text-color": pine,
                "text-halo-color": cream,
                "text-halo-width": 2.2,
              }}
            />
          </GeoJSONSource>
        )}

        {/* Selected Trail Route — High-Contrast Crisp Casing + Solid Brand Core */}
        {trailPts.length >= 2 && (
          <GeoJSONSource id="trail-base" data={baseGeoJson}>
            <Layer
              id="trail-base-shadow"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": "#091811",
                "line-width": 10,
                "line-opacity": 0.22,
              }}
            />
            <Layer
              id="trail-base-casing"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": cream,
                "line-width": 7.4,
                "line-opacity": 0.95,
              }}
            />
            <Layer
              id="trail-base-line"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": selectedCoreColor,
                "line-width": 4.4,
                "line-opacity": 1,
              }}
            />
          </GeoJSONSource>
        )}

        {/* Live Claim Gold Painted Track */}
        {hasGold && (
          <GeoJSONSource id="trail-gold" data={goldGeoJson}>
            <Layer
              id="trail-gold-glow"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": gold,
                "line-width": 12,
                "line-opacity": 0.42,
              }}
            />
            <Layer
              id="trail-gold-core"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": gold,
                "line-width": 4.8,
                "line-opacity": 1,
              }}
            />
          </GeoJSONSource>
        )}

        {/* Difficulty-Coded & Crown-Badged Clickable Trailhead Pins */}
        {trailheadPinsGeoJson.features.length > 0 && (
          <GeoJSONSource
            id="trailhead-pins"
            data={trailheadPinsGeoJson}
            onPress={(e) => {
              const id = e.nativeEvent.features?.[0]?.properties?.id;
              if (typeof id === "string") onSelectTrail?.(id);
            }}
          >
            <Layer
              id="trailhead-pin-dots"
              type="circle"
              paint={{
                "circle-radius": [
                  "case",
                  ["==", ["get", "selected"], 1],
                  0,
                  ["==", ["get", "sig"], 1],
                  7.4,
                  5.8,
                ],
                "circle-color": [
                  "case",
                  ["==", ["get", "claimed"], 1],
                  gold,
                  ["==", ["get", "diff"], "easy"],
                  EASY_COLOR,
                  ["==", ["get", "diff"], "hard"],
                  HARD_COLOR,
                  MOD_COLOR,
                ],
                "circle-stroke-color": [
                  "case",
                  ["==", ["get", "sig"], 1],
                  gold,
                  cream,
                ],
                "circle-stroke-width": [
                  "case",
                  ["==", ["get", "sig"], 1],
                  2.4,
                  2,
                ],
              }}
            />
          </GeoJSONSource>
        )}

        {/* Crisp Trailhead Start & Summit Beacon Pins on Selected Route */}
        {startEndGeoJson.features.length > 0 && (
          <GeoJSONSource id="start-end-pins" data={startEndGeoJson}>
            <Layer
              id="start-end-halo"
              type="circle"
              paint={{
                "circle-radius": 14,
                "circle-color": [
                  "case",
                  ["==", ["get", "kind"], "start"],
                  sienna,
                  gold,
                ],
                "circle-opacity": 0.24,
              }}
            />
            <Layer
              id="start-end-dot"
              type="circle"
              paint={{
                "circle-radius": [
                  "case",
                  ["==", ["get", "kind"], "start"],
                  8,
                  7,
                ],
                "circle-color": [
                  "case",
                  ["==", ["get", "kind"], "start"],
                  sienna,
                  ["==", ["get", "summit"], 1],
                  gold,
                  pine,
                ],
                "circle-stroke-color": cream,
                "circle-stroke-width": 2.6,
              }}
            />
          </GeoJSONSource>
        )}

        {showUserLocation && <NativeUserLocation mode="heading" />}
      </Map>

      <Text
        style={{
          position: "absolute",
          left: 10,
          bottom: full ? Math.max(8, bottomInset + 6) : 6,
          fontFamily: mono,
          fontSize: 8.5,
          color: pine,
          backgroundColor: "#f5f0e6d9",
          paddingHorizontal: 7,
          paddingVertical: 2.5,
          borderRadius: 7,
          borderWidth: 1,
          borderColor: "#1a332618",
        }}
      >
        {getMapAttribution(layer)}
      </Text>
    </View>
  );
}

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
          <SvgGradient id="elevFillNative" x1="0" y1="0" x2="0" y2="1">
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
        {!!fillD && <Path d={fillD} fill="url(#elevFillNative)" />}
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
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
          }}
        >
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
