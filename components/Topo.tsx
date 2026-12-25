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
} from "@maplibre/maplibre-react-native";
import { pine, gold, mono, sienna, cream } from "../theme/tokens";
import { Point, gpsRoute, route, segment } from "../data/hikes";
import type { Trail } from "../types/schema";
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
  showUserLocation = true,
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
  const cameraRef = useRef<CameraRef>(null);
  const [mapReady, setMapReady] = useState(false);
  const [hasLayout, setHasLayout] = useState(false);
  const lastRecenterRef = useRef(0);
  const lastFitRef = useRef(0);

  const trailPts = useMemo(
    () => (trail ? gpsRoute(trail) : []),
    [trail],
  );

  const focusPts = useMemo(() => {
    const list = focusTrails?.length ? focusTrails : allTrails ?? [];
    return list.flatMap((t) => gpsRoute(t));
  }, [focusTrails, allTrails]);

  const initialBounds = useMemo(() => {
    if (trailPts.length) return boundsFor(trailPts);
    if (track.length > 1) return boundsFor(track);
    if (userCoord) return userBounds(userCoord);
    if (focusPts.length) return boundsFor(focusPts);
    return [-118.25, 34.12, -117.7, 34.42] as LngLatBounds;
  }, [trailPts, track, userCoord, focusPts]);

  // Smoothly center the user's live GPS blue dot dead-center in the VISIBLE map area above the sheet
  useEffect(() => {
    if (!mapReady || !hasLayout || !userCoord) return;
    if (recenterNonce <= lastRecenterRef.current) return;
    const targetNonce = recenterNonce;
    const timer = setTimeout(() => {
      lastRecenterRef.current = targetNonce;
      cameraRef.current?.fitBounds(userBounds(userCoord), {
        padding: { top: 82, right: 24, bottom: bottomInset, left: 24 },
        duration: 480,
      });
    }, 60);
    return () => clearTimeout(timer);
  }, [mapReady, hasLayout, recenterNonce, userCoord, bottomInset]);

  // Smoothly frame selected trail (or focused park trails) whenever fitNonce increments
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
        duration: 480,
      });
    }, 60);
    return () => clearTimeout(timer);
  }, [mapReady, hasLayout, fitNonce, trailPts, focusPts, bottomInset]);

  const otherTrailsGeoJson = useMemo(() => {
    const others = (allTrails ?? []).filter((t) => t.id !== trail?.id);
    return {
      type: "FeatureCollection" as const,
      features: others.map((t) => ({
        type: "Feature" as const,
        id: t.id,
        properties: {
          id: t.id,
          claimed: claimedIds.includes(t.id) ? 1 : 0,
        },
        geometry: {
          type: "LineString" as const,
          coordinates: gpsRoute(t),
        },
      })),
    };
  }, [allTrails, trail?.id, claimedIds]);

  const trailheadPinsGeoJson = useMemo(() => {
    const list = allTrails ?? (trail ? [trail] : []);
    return {
      type: "FeatureCollection" as const,
      features: list.map((t) => {
        const pts = gpsRoute(t);
        return {
          type: "Feature" as const,
          id: t.id,
          properties: {
            id: t.id,
            selected: t.id === trail?.id ? 1 : 0,
            claimed: claimedIds.includes(t.id) ? 1 : 0,
          },
          geometry: {
            type: "Point" as const,
            coordinates: pts[0],
          },
        };
      }),
    };
  }, [allTrails, trail, claimedIds]);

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
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            bounds: initialBounds,
            padding: full
              ? { top: 84, right: 24, bottom: bottomInset, left: 24 }
              : { top: 24, right: 24, bottom: 24, left: 24 },
          }}
          maxZoom={16}
        />

        {otherTrailsGeoJson.features.length > 0 && (
          <GeoJSONSource
            id="other-trails"
            data={otherTrailsGeoJson}
            onPress={(e) => {
              const id = e.nativeEvent.features?.[0]?.properties?.id;
              if (typeof id === "string") onSelectTrail?.(id);
            }}
          >
            <Layer
              id="other-trails-line"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": [
                  "case",
                  ["==", ["get", "claimed"], 1],
                  gold,
                  pine,
                ],
                "line-width": 2.6,
                "line-opacity": 0.65,
              }}
            />
          </GeoJSONSource>
        )}

        {trailPts.length >= 2 && (
          <GeoJSONSource id="trail-base" data={baseGeoJson}>
            <Layer
              id="trail-base-casing"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": cream,
                "line-width": 6,
                "line-opacity": 0.72,
              }}
            />
            <Layer
              id="trail-base-line"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": isSelectedClaimed ? gold : pine,
                "line-width": 3.5,
                "line-dasharray": isSelectedClaimed ? [1, 0] : [2, 2],
                "line-opacity": 0.92,
              }}
            />
          </GeoJSONSource>
        )}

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
                  8.5,
                  6.5,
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
                "circle-stroke-width": 2.5,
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
      <Polyline points={data} stroke={sienna} fill="none" strokeWidth={2} />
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
