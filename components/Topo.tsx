import { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Polyline, Polygon } from "react-native-svg";
import {
  Map,
  Camera,
  GeoJSONSource,
  Layer,
  NativeUserLocation,
  type LngLatBounds,
} from "@maplibre/maplibre-react-native";
import { pine, gold, mono, sienna } from "../theme/tokens";
import { Point, gpsRoute, route, segment } from "../data/hikes";
import type { Trail } from "../types/schema";
import { USGS_TOPO_STYLE } from "../services/offline/mapStyle";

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
  const padLng = Math.max(0.002, (east - west) * 0.15);
  const padLat = Math.max(0.002, (north - south) * 0.15);
  return [west - padLng, south - padLat, east + padLng, north + padLat];
}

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
  const trailPts = useMemo(() => gpsRoute(trail), [trail]);
  const bounds = useMemo(() => boundsFor(trailPts), [trailPts]);

  const paintedPts = useMemo(() => {
    if (native) return track.length > 1 ? track : [];
    return segment(trailPts, fraction ?? 1);
  }, [native, track, trailPts, fraction]);

  const baseGeoJson = useMemo(
    () => ({
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "LineString" as const,
        coordinates: trailPts,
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
            : trailPts.slice(0, Math.min(2, trailPts.length)),
      },
    }),
    [paintedPts, trailPts],
  );

  const pinsGeoJson = useMemo(() => {
    const start = trailPts[0];
    const end = trailPts[trailPts.length - 1];
    return {
      type: "FeatureCollection" as const,
      features: [
        ...(start
          ? [
              {
                type: "Feature" as const,
                properties: { kind: "start" },
                geometry: { type: "Point" as const, coordinates: start },
              },
            ]
          : []),
        ...(end
          ? [
              {
                type: "Feature" as const,
                properties: { kind: trail.is_summit ? "summit" : "end" },
                geometry: { type: "Point" as const, coordinates: end },
              },
            ]
          : []),
      ],
    };
  }, [trailPts, trail.is_summit]);

  const hasGold = paintedPts.length > 1;

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: "#dce2d5", overflow: "hidden" },
      ]}
    >
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={USGS_TOPO_STYLE}
        dragPan={full}
        touchZoom={full}
        doubleTapZoom={full}
        touchRotate={false}
        touchPitch={false}
        logo={false}
        attribution={false}
        compass={full}
      >
        <Camera
          key={trail.id + (full ? "-full" : "-mini")}
          initialViewState={{
            bounds,
            padding: full
              ? { top: 96, right: 32, bottom: 240, left: 32 }
              : { top: 18, right: 18, bottom: 18, left: 18 },
          }}
          maxZoom={16}
        />

        <GeoJSONSource id="trail-base" data={baseGeoJson}>
          <Layer
            id="trail-base-line"
            type="line"
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{
              "line-color": pine,
              "line-width": full ? 3.5 : 2.5,
              "line-dasharray": [2, 2],
              "line-opacity": 0.8,
            }}
          />
        </GeoJSONSource>

        {hasGold && (
          <GeoJSONSource id="trail-gold" data={goldGeoJson}>
            <Layer
              id="trail-gold-glow"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": gold,
                "line-width": full ? 10 : 6,
                "line-opacity": 0.34,
              }}
            />
            <Layer
              id="trail-gold-core"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": gold,
                "line-width": full ? 4.5 : 3,
                "line-opacity": 1,
              }}
            />
          </GeoJSONSource>
        )}

        <GeoJSONSource id="trail-pins" data={pinsGeoJson}>
          <Layer
            id="trail-pin-dots"
            type="circle"
            paint={{
              "circle-radius": full ? 6.5 : 4.5,
              "circle-color": [
                "match",
                ["get", "kind"],
                "summit",
                gold,
                pine,
              ],
              "circle-stroke-color": "#F5F0E6",
              "circle-stroke-width": 2,
            }}
          />
        </GeoJSONSource>

        {full && native && <NativeUserLocation />}
      </Map>

      <Text
        style={{
          position: "absolute",
          right: 6,
          bottom: 4,
          fontFamily: mono,
          fontSize: 9,
          color: pine,
          backgroundColor: "#f5f0e6cc",
          paddingHorizontal: 6,
          paddingVertical: 2,
          borderRadius: 6,
        }}
      >
        USGS Topo · © OpenStreetMap contributors · USFS
      </Text>
    </View>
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
      <Polyline points={data} stroke={sienna} fill="none" strokeWidth={2} />
    </Svg>
  );
}
