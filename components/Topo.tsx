import { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Polyline, Polygon, Circle } from "react-native-svg";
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
import type { ParkCluster, Trail } from "../types/schema";
import {
  USGS_SATELLITE_STYLE,
  USGS_TOPO_STYLE,
  type MapLayerKind,
} from "../services/offline/mapStyle";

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
    const dLat = flyTarget.zoom <= 10 ? 0.16 : 0.05;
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
    parkClusters?.length && !trail && zoomLevel < 9.6 && !territoryTracks,
  );

  const clustersGeoJson = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: (parkClusters ?? []).map((p) => ({
        type: "Feature" as const,
        id: p.park_id,
        properties: {
          park_id: p.park_id,
          label: `${p.name.split(" ")[0]} · ${p.trail_count}`,
          count: p.trail_count,
        },
        geometry: {
          type: "Point" as const,
          coordinates: [p.center_lng, p.center_lat],
        },
      })),
    }),
    [parkClusters],
  );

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

  const summitPinGeoJson = useMemo(() => {
    const end = trailPts[trailPts.length - 1];
    return {
      type: "FeatureCollection" as const,
      features: end
        ? [
            {
              type: "Feature" as const,
              properties: { summit: trail?.is_summit ? 1 : 0 },
              geometry: { type: "Point" as const, coordinates: end },
            },
          ]
        : [],
    };
  }, [trailPts, trail?.is_summit]);

  const hasGold = paintedPts.length > 1;
  const activeStyle = layer === "satellite" ? USGS_SATELLITE_STYLE : USGS_TOPO_STYLE;
  const isSelectedClaimed = Boolean(trail && claimedIds.includes(trail.id));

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
              : { top: 20, right: 20, bottom: 20, left: 20 },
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
                "line-width": 10,
                "line-opacity": 0.35,
              }}
            />
            <Layer
              id="territory-core"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": gold,
                "line-width": 4,
                "line-opacity": 1,
              }}
            />
          </GeoJSONSource>
        )}

        {/* Zoomed-out Park Cluster Bubbles */}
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
              id="park-cluster-circles"
              type="circle"
              paint={{
                "circle-radius": 18,
                "circle-color": pine,
                "circle-stroke-color": gold,
                "circle-stroke-width": 2.5,
              }}
            />
          </GeoJSONSource>
        )}

        {/* Selected Trail Route */}
        {trailPts.length >= 2 && (
          <GeoJSONSource id="trail-base" data={baseGeoJson}>
            <Layer
              id="trail-base-casing"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": cream,
                "line-width": 6,
                "line-opacity": 0.78,
              }}
            />
            <Layer
              id="trail-base-line"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": isSelectedClaimed ? gold : pine,
                "line-width": 3.6,
                "line-dasharray": isSelectedClaimed ? [1, 0] : [2, 2],
                "line-opacity": 0.94,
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
                "line-width": 11,
                "line-opacity": 0.36,
              }}
            />
            <Layer
              id="trail-gold-core"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": gold,
                "line-width": 4.5,
                "line-opacity": 1,
              }}
            />
          </GeoJSONSource>
        )}

        {/* Clickable Trailhead Pins (clean minimal dots, zero spaghetti) */}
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
                  9,
                  ["==", ["get", "sig"], 1],
                  7.2,
                  5.8,
                ],
                "circle-color": [
                  "case",
                  ["==", ["get", "selected"], 1],
                  sienna,
                  ["==", ["get", "claimed"], 1],
                  gold,
                  pine,
                ],
                "circle-stroke-color": cream,
                "circle-stroke-width": 2.4,
              }}
            />
          </GeoJSONSource>
        )}

        {summitPinGeoJson.features.length > 0 && (
          <GeoJSONSource id="summit-pin" data={summitPinGeoJson}>
            <Layer
              id="summit-pin-dot"
              type="circle"
              paint={{
                "circle-radius": 6.5,
                "circle-color": [
                  "case",
                  ["==", ["get", "summit"], 1],
                  gold,
                  pine,
                ],
                "circle-stroke-color": cream,
                "circle-stroke-width": 2,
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
          bottom: full ? Math.max(8, bottomInset - 16) : 6,
          fontFamily: mono,
          fontSize: 8.5,
          color: pine,
          backgroundColor: "#f5f0e6cc",
          paddingHorizontal: 6,
          paddingVertical: 2,
          borderRadius: 6,
        }}
      >
        USGS {layer === "satellite" ? "Imagery" : "Topo"} · © OSM · USFS
      </Text>
    </View>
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
        54 - ((e - minE) / span) * 44,
      ]);
    }
    return route(trail).map(([x, y], i, points) => [
      (300 * i) / Math.max(1, points.length - 1),
      trail.is_summit
        ? y * 0.56 + Math.sin(i * 2) * 5
        : 36 + Math.sin(x) * 12 + Math.cos(y) * 9,
    ]);
  }, [realElev, trail]);

  const data = pts.map((a) => a.join(",")).join(" ");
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
    <View style={{ gap: 4 }}>
      <Svg
        width="100%"
        height={64}
        viewBox="0 0 300 64"
        preserveAspectRatio="none"
      >
        <Polygon points={"0,64 " + data + " 300,64"} fill="#d4a02440" />
        <Polyline points={data} stroke={gold} fill="none" strokeWidth={2.4} />
        {dot && (
          <>
            <Circle cx={dot[0]} cy={dot[1]} r={6.5} fill="#d4a02455" />
            <Circle
              cx={dot[0]}
              cy={dot[1]}
              r={3.5}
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
