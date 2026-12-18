import { View, Image, Text, StyleSheet } from "react-native";
import { useState } from "react";
import Svg, { Polyline, Circle, Path, Polygon } from "react-native-svg";
import { cream, pine, gold, mono, sienna } from "../theme/tokens";
import { Point, route, segment, project } from "../data/hikes";
import type { Trail } from "../types/schema";
import { s } from "./Field";
export function Topo({
  trail,
  fraction,
  track = [],
  native = false,
  normalized = false,
  full = false,
}: {
  trail: Trail;
  fraction?: number;
  track?: Point[];
  native?: boolean;
  normalized?: boolean;
  full?: boolean;
}) {
  const [{ width: w, height: h }, layout] = useState({ width: 0, height: 0 });
  const points = route(trail);
  const path = (p: Point[]) =>
    p.map(([x, y]) => [(x * w) / 100, (y * h) / 100].join(",")).join(" ");
  const painted = native
    ? track.length
      ? normalized
        ? track
        : project(track)
      : []
    : segment(points, fraction ?? 1);
  const last = painted[painted.length - 1],
    end = points[points.length - 1];
  const weight = full ? 5 : 3;
  return (
    <View
      onLayout={(e) => layout(e.nativeEvent.layout)}
      style={[
        StyleSheet.absoluteFill,
        { overflow: "hidden", backgroundColor: "#ddd4b8" },
      ]}
    >
      <Image source={require("../assets/terrain.jpg")} style={s.photo} />
      {w > 0 && h > 0 && (
        <>
          <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
            <Path
              d={`M0 ${h * 0.13} Q${w * 0.35} ${h * 0.23} ${w * 0.24} ${h * 0.37} T${w * 0.38} ${h * 0.7} T${w * 0.63} ${h}`}
              stroke="#639da9"
              strokeWidth={full ? 2 : 1}
              fill="none"
            />
            <Path
              d={`M0 ${h * 0.66} Q${w * 0.64} ${h * 0.86} ${w * 0.75} ${h * 0.57} T${w} ${h * 0.44}`}
              stroke="#846954"
              strokeDasharray="3 4"
              fill="none"
            />
            {!native && (
              <>
                <Polyline
                  points={path(points)}
                  stroke={cream}
                  strokeWidth={weight + 3}
                  strokeLinejoin="round"
                  fill="none"
                />
                <Polyline
                  points={path(points)}
                  stroke={pine}
                  strokeWidth={weight - 1}
                  strokeDasharray="6 6"
                  fill="none"
                />
                <Circle
                  cx={(end[0] * w) / 100}
                  cy={(end[1] * h) / 100}
                  r={7}
                  stroke={cream}
                  strokeWidth={2}
                  fill={pine}
                />
              </>
            )}
            {painted.length > 1 && (
              <>
                <Polyline
                  points={path(painted)}
                  stroke="#85621a"
                  strokeWidth={weight + 1.5}
                  strokeLinejoin="round"
                  fill="none"
                />
                <Polyline
                  points={path(painted)}
                  stroke={gold}
                  strokeWidth={weight}
                  strokeLinejoin="round"
                  fill="none"
                />
              </>
            )}
            {painted.length > 0 && (
              <Circle
                cx={(painted[0][0] * w) / 100}
                cy={(painted[0][1] * h) / 100}
                r={5}
                stroke="white"
                strokeWidth={2}
                fill={pine}
              />
            )}
            {last &&
              fraction !== undefined &&
              (!full || fraction < 1 || native) && (
                <>
                  <Circle
                    cx={(last[0] * w) / 100}
                    cy={(last[1] * h) / 100}
                    r={19}
                    fill="#3877b847"
                  />
                  <Circle
                    cx={(last[0] * w) / 100}
                    cy={(last[1] * h) / 100}
                    r={8}
                    stroke="white"
                    strokeWidth={3}
                    fill="#2973bf"
                  />
                </>
              )}
          </Svg>
          <Text
            style={{
              position: "absolute",
              top: 6,
              left: 8,
              fontFamily: mono,
              fontSize: 10,
              color: pine,
            }}
          >
            ▲ N
          </Text>
          <Text
            style={{
              position: "absolute",
              right: 8,
              bottom: 6,
              fontFamily: mono,
              fontSize: 9,
              color: pine,
              backgroundColor: "#f5f0e6bd",
              padding: 3,
            }}
          >
            ILLUSTRATIVE
          </Text>
          {full && !native && (
            <>
              <View
                style={{
                  position: "absolute",
                  left: Math.min(w - 148, Math.max(12, (end[0] * w) / 100 - 20)),
                  top: Math.max(76, (end[1] * h) / 100 - 28),
                  backgroundColor: "#f5f0e6eb",
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 10,
                }}
              >
                <Text style={[s.small, { color: pine, fontSize: 11 }]}>
                  {trail.is_summit
                    ? `Summit (+${trail.elevation_gain_ft.toLocaleString()} ft)`
                    : "Turnaround"}
                </Text>
              </View>
              <Text
                style={[
                  s.small,
                  {
                    position: "absolute",
                    top: "29%",
                    left: "7%",
                    color: "#394830",
                    letterSpacing: 1,
                  },
                ]}
              >
                {trail.park_id === "angeles" ? "SAN GABRIEL" : "CUYAHOGA"}
              </Text>
            </>
          )}
        </>
      )}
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
