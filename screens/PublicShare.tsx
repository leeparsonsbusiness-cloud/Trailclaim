import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Compass from "lucide-react-native/icons/compass";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Layers from "lucide-react-native/icons/layers";
import MapPin from "lucide-react-native/icons/map-pin";
import Search from "lucide-react-native/icons/search";
import Sparkles from "lucide-react-native/icons/sparkles";
import X from "lucide-react-native/icons/x";

import { Brand } from "../components/Brand";
import {
  Back,
  Button,
  Mineral,
  Stats,
  formatDifficulty,
  formatGain,
  s,
  shortParkName,
} from "../components/Field";
import { Avatar } from "../components/Hub";
import { Profile, Topo } from "../components/Topo";
import {
  fetchParkClusters,
  fetchPublicShare,
  fetchTrailDetail,
  fetchTrailsInViewport,
} from "../services/supabase/dataService";
import {
  MAP_LAYER_LABELS,
  MAP_LAYER_ORDER,
  type MapLayerKind,
} from "../services/offline/mapStyle";
import { title } from "../data/hikes";
import { cream, gold, mono, pine, serif, sienna, ui } from "../theme/tokens";
import type { ParkCluster, PublicShareRecord, Trail } from "../types/schema";

export type PublicShareTarget =
  | { kind: "trail"; trailId: string }
  | { kind: "share"; slug: string }
  | { kind: "browse" };

export function parsePublicUrl(rawUrl: string | null | undefined): PublicShareTarget | null {
  if (!rawUrl) return null;
  try {
    const queryIdx = rawUrl.indexOf("?");
    const search = queryIdx >= 0 ? rawUrl.slice(queryIdx) : rawUrl.startsWith("?") ? rawUrl : "";
    if (!search) return null;
    const params = new URLSearchParams(search);
    const trail = params.get("trail")?.trim();
    if (trail) return { kind: "trail", trailId: trail };
    const share = params.get("share")?.trim();
    if (share) return { kind: "share", slug: share.toLowerCase() };
    const u = params.get("u")?.trim();
    if (u) {
      const clean = u.toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_-]/g, "");
      if (clean) return { kind: "share", slug: `u-${clean}` };
    }
    if (params.get("browse") === "1") return { kind: "browse" };
    return null;
  } catch {
    return null;
  }
}

export function PublicShareScreen({
  target,
  isSignedIn,
  onSelectTarget,
  onOpenApp,
}: {
  target: PublicShareTarget;
  isSignedIn: boolean;
  onSelectTarget: (next: PublicShareTarget) => void;
  onOpenApp: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [trail, setTrail] = useState<Trail | null>(null);
  const [shareRecord, setShareRecord] = useState<PublicShareRecord | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [layer, setLayer] = useState<MapLayerKind>("topo");

  // Public Browse Peek Mode state
  const [parks, setParks] = useState<ParkCluster[]>([]);
  const [parkFilter, setParkFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [browseTrails, setBrowseTrails] = useState<Trail[]>([]);
  const [browseBusy, setBrowseBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setNotFound(false);
    setTrail(null);
    setShareRecord(null);

    if (target.kind === "trail") {
      void fetchTrailDetail(target.trailId).then((res) => {
        if (!alive) return;
        setTrail(res);
        setNotFound(!res);
        setLoading(false);
      });
    } else if (target.kind === "share") {
      void fetchPublicShare(target.slug).then((res) => {
        if (!alive) return;
        setShareRecord(res);
        setNotFound(!res);
        setLoading(false);
      });
    } else {
      void fetchParkClusters().then((rows) => {
        if (!alive) return;
        setParks(rows);
        setLoading(false);
      });
    }

    return () => {
      alive = false;
    };
  }, [target]);

  const loadBrowseTrails = useCallback(() => {
    if (target.kind !== "browse") return;
    setBrowseBusy(true);
    const q = query.trim();
    void fetchTrailsInViewport({
      search: q,
      parkId: q ? "" : parkFilter === "all" ? "" : parkFilter,
      limit: 40,
    }).then((rows) => {
      setBrowseTrails(rows);
      setBrowseBusy(false);
    });
  }, [target.kind, query, parkFilter]);

  useEffect(() => {
    if (target.kind !== "browse") return;
    const t = setTimeout(loadBrowseTrails, query.trim() ? 220 : 40);
    return () => clearTimeout(t);
  }, [target.kind, query, parkFilter, loadBrowseTrails]);

  const totalTrails = parks.reduce((sum, p) => sum + p.trail_count, 0) || 1100;

  return (
    <View style={{ flex: 1, backgroundColor: cream }}>
      {/* Editorial Top Brand Bar */}
      <View
        style={[
          s.between,
          {
            paddingHorizontal: 16,
            paddingVertical: 12,
            backgroundColor: pine,
            borderBottomWidth: 1,
            borderColor: "#d4a02440",
          },
        ]}
      >
        <View style={[s.row, { gap: 10 }]}>
          {target.kind === "browse" && <Back on={onOpenApp} />}
          <View style={{ gap: 2 }}>
            <Brand small />
            <Text style={{ fontFamily: ui, fontSize: 9.5, color: gold, letterSpacing: 1 }}>
              {target.kind === "browse"
                ? `EXPLORE ${totalTrails.toLocaleString()} REAL TRAILS`
                : "PUBLIC FIELD CARD · ZERO LOGIN"}
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={onOpenApp}
          style={{
            backgroundColor: gold,
            borderRadius: 18,
            paddingHorizontal: 12,
            minHeight: 36,
            justifyContent: "center",
          }}
        >
          <Text style={{ fontFamily: ui, fontSize: 12, color: pine }}>
            {isSignedIn ? "Open App" : "Sign In"}
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
          }}
        >
          <ActivityIndicator color={pine} size="large" />
          <Text style={s.small}>Loading Trailclaim field card...</Text>
        </View>
      ) : notFound ? (
        <View
          style={{
            flex: 1,
            padding: 24,
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
          }}
        >
          <Text style={s.title}>Card Not Found</Text>
          <Text style={[s.small, { textAlign: "center" }]}>
            This public share link may have been removed or is not published yet.
            You can still explore all 1,100 real California & Ohio trails free.
          </Text>
          <Button
            name="Browse 1,100 Trails"
            icon={<Compass size={17} color={pine} />}
            color={gold}
            style={{ width: "100%" }}
            on={() => onSelectTarget({ kind: "browse" })}
          />
          <Button
            name={isSignedIn ? "Return to Trailclaim" : "Get Trailclaim — Free"}
            color={pine}
            style={{ width: "100%" }}
            on={onOpenApp}
          />
        </View>
      ) : target.kind === "trail" && trail ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
        >
          {/* Interactive 2D Map Window */}
          <View
            style={{
              height: 250,
              borderRadius: 20,
              overflow: "hidden",
              borderWidth: 1.5,
              borderColor: "#1a332624",
            }}
          >
            <Topo
              trail={trail}
              interactive
              full={false}
              layer={layer}
              showUserLocation={false}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Switch map layer"
              onPress={() =>
                setLayer((cur) => {
                  const idx = MAP_LAYER_ORDER.indexOf(cur);
                  return MAP_LAYER_ORDER[(idx + 1) % MAP_LAYER_ORDER.length];
                })
              }
              style={{
                position: "absolute",
                top: 10,
                right: 10,
                backgroundColor: "#f5f0e6f0",
                borderRadius: 16,
                paddingHorizontal: 10,
                paddingVertical: 6,
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
              }}
            >
              <Layers size={14} color={pine} />
              <Text style={{ fontFamily: ui, fontSize: 11, color: pine }}>
                {MAP_LAYER_LABELS[layer]}
              </Text>
            </Pressable>
          </View>

          <View style={{ gap: 4 }}>
            <Text style={s.kicker}>
              {(trail.park_name || trail.area_name || "SURVEYED TRAIL").toUpperCase()}
            </Text>
            <Text style={s.title}>{title(trail)}</Text>
            {trail.geology_unit && (
              <Text style={s.small}>
                Bedrock: {trail.geology_unit}
                {trail.geology_age ? ` · ${trail.geology_age}` : ""}
              </Text>
            )}
          </View>

          <View style={s.box}>
            <Stats
              items={[
                ["Distance", `${trail.distance_mi.toFixed(1)} mi`],
                ["Elev Gain", formatGain(trail.elevation_gain_ft)],
                ["Difficulty", formatDifficulty(trail.difficulty)],
                ["Status", trail.is_summit ? "Summit" : "Trail"],
              ]}
            />
          </View>

          <View style={s.box}>
            <Text style={s.label}>Elevation Profile</Text>
            <Profile trail={trail} />
          </View>

          {(trail.rock_hunt?.length || trail.expected_rocks?.length) ? (
            <View style={s.box}>
              <Text style={s.sub}>Rocks Along This Trail</Text>
              <Text style={s.small}>
                Grounded in USGS Macrostrat bedrock geology.
              </Text>
              {(trail.rock_hunt?.length
                ? trail.rock_hunt
                : trail.expected_rocks.map((name) => ({
                    name,
                    rarity: "Common",
                    clue: "Spot along rocky outcrops.",
                  }))
              ).map((r) => (
                <View key={r.name} style={[s.row, { alignItems: "flex-start" }]}>
                  <Mineral name={r.name} size={38} />
                  <View style={{ flex: 1 }}>
                    <View style={s.between}>
                      <Text style={s.label}>{r.name}</Text>
                      <Text style={[s.kicker, { fontSize: 9 }]}>
                        {r.rarity.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={s.small}>{r.clue}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          <View style={{ gap: 9, paddingTop: 4 }}>
            <Button
              name={isSignedIn ? "Open in Trailclaim" : "Get Trailclaim — Free"}
              icon={<Sparkles size={17} color={pine} />}
              color={gold}
              on={onOpenApp}
            />
            <Button
              name="Browse 1,100 Trails"
              icon={<Compass size={17} color={cream} />}
              color={pine}
              on={() => onSelectTarget({ kind: "browse" })}
            />
          </View>
        </ScrollView>
      ) : target.kind === "share" && shareRecord?.kind === "rock" ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
        >
          {(() => {
            const p = shareRecord.payload;
            const rockName = String(p.rock_name || "Field Specimen");
            const rarity = String(p.rarity || "Common");
            const photo = typeof p.photo_path === "string" ? p.photo_path : null;
            const unit = typeof p.geology_unit === "string" ? p.geology_unit : null;
            const age = typeof p.geology_age === "string" ? p.geology_age : null;
            const note = typeof p.geology_note === "string" ? p.geology_note : null;
            const zone = typeof p.fuzzed_zone === "string" ? p.fuzzed_zone : null;
            const finder = String(p.finder_name || "Trailclaim Hiker");
            const observedAt =
              typeof p.observed_at === "string"
                ? new Date(p.observed_at).toLocaleDateString()
                : "";

            return (
              <>
                <View
                  style={{
                    backgroundColor: pine,
                    borderRadius: 22,
                    padding: 12,
                    borderWidth: 2,
                    borderColor: gold,
                    gap: 12,
                  }}
                >
                  <View style={s.between}>
                    <Text
                      style={{
                        fontFamily: ui,
                        color: gold,
                        fontSize: 10.5,
                        letterSpacing: 1.4,
                      }}
                    >
                      ROCK DISCOVERY CARD
                    </Text>
                    <Text style={{ fontFamily: mono, color: cream, fontSize: 10.5 }}>
                      {rarity.toUpperCase()}
                    </Text>
                  </View>

                  <View
                    style={{
                      height: 250,
                      borderRadius: 14,
                      overflow: "hidden",
                      backgroundColor: "#10231a",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {photo ? (
                      <Image
                        source={{ uri: photo }}
                        resizeMode="cover"
                        style={{ width: "100%", height: "100%" }}
                      />
                    ) : (
                      <Mineral name={rockName} size={136} />
                    )}
                  </View>

                  <View style={{ gap: 6, paddingHorizontal: 4 }}>
                    <Text
                      style={{
                        fontFamily: serif,
                        fontSize: 26,
                        color: cream,
                        textAlign: "center",
                      }}
                    >
                      {rockName}
                    </Text>
                    {(unit || age) && (
                      <Text
                        style={{
                          fontFamily: ui,
                          fontSize: 12,
                          color: "#cfe0d0",
                          textAlign: "center",
                        }}
                      >
                        {[unit, age].filter(Boolean).join(" · ")}
                      </Text>
                    )}
                    <View
                      style={{
                        height: 1,
                        backgroundColor: "#d4a02455",
                        marginVertical: 4,
                      }}
                    />
                    <View style={s.between}>
                      <Text style={{ fontFamily: ui, fontSize: 11.5, color: gold }}>
                        Found by {finder}
                      </Text>
                      <Text style={{ fontFamily: mono, fontSize: 11, color: cream }}>
                        {observedAt}
                      </Text>
                    </View>
                    {zone && (
                      <View style={[s.row, { gap: 4 }]}>
                        <MapPin size={12} color="#b5c9b8" />
                        <Text style={{ fontFamily: ui, fontSize: 11, color: "#b5c9b8" }}>
                          {zone} (exact location kept private)
                        </Text>
                      </View>
                    )}
                  </View>
                </View>

                {note && (
                  <View style={s.box}>
                    <Text style={s.kicker}>GEOLOGY FIELD NOTES</Text>
                    <Text style={s.small}>{note}</Text>
                  </View>
                )}

                <View style={{ gap: 9 }}>
                  <Button
                    name={isSignedIn ? "Open in Trailclaim" : "Get Trailclaim — Free"}
                    icon={<Sparkles size={17} color={pine} />}
                    color={gold}
                    on={onOpenApp}
                  />
                  <Button
                    name="Browse 1,100 Trails"
                    icon={<Compass size={17} color={cream} />}
                    color={pine}
                    on={() => onSelectTarget({ kind: "browse" })}
                  />
                </View>
              </>
            );
          })()}
        </ScrollView>
      ) : target.kind === "share" && shareRecord?.kind === "profile" ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
        >
          {(() => {
            const p = shareRecord.payload;
            const name = String(p.display_name || "Trailclaim Hiker");
            const handle = typeof p.handle === "string" ? p.handle : null;
            const avatar = typeof p.avatar_url === "string" ? p.avatar_url : null;
            const biomeName = typeof p.home_biome === "string" ? p.home_biome : "Living Territory";
            const parkName = typeof p.active_park === "string" ? p.active_park : "California & Ohio";
            const claimed = Number(p.claimed_trails || 0);
            const miles = Number(p.total_miles || 0);
            const gain = Number(p.total_gain_ft || 0);
            const rockCount = Number(p.rock_count || 0);
            const topRocks = Array.isArray(p.top_rocks)
              ? (p.top_rocks as {
                  rock_name?: string;
                  rarity?: string;
                  geology_unit?: string | null;
                  photo_path?: string | null;
                }[])
              : [];

            return (
              <>
                <View
                  style={{
                    backgroundColor: pine,
                    borderRadius: 22,
                    padding: 18,
                    borderWidth: 1.5,
                    borderColor: gold,
                    gap: 14,
                  }}
                >
                  <View style={[s.row, { gap: 14 }]}>
                    <Avatar name={name} uri={avatar} size={62} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ fontFamily: serif, fontSize: 24, color: cream }}>
                        {name}
                      </Text>
                      {handle && (
                        <Text style={{ fontFamily: mono, fontSize: 12, color: gold }}>
                          @{handle}
                        </Text>
                      )}
                      <Text style={{ fontFamily: ui, fontSize: 11.5, color: "#c2d4c4" }}>
                        {shortParkName(parkName)} · {biomeName}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      backgroundColor: "#0e1f17",
                      borderRadius: 14,
                      padding: 12,
                    }}
                  >
                    {[
                      ["CLAIMED", String(claimed)],
                      ["MILES", miles.toFixed(1)],
                      ["GAIN", `${Math.round(gain).toLocaleString()} ft`],
                      ["ROCKS", String(rockCount)],
                    ].map(([k, v]) => (
                      <View key={k} style={{ alignItems: "center", flex: 1 }}>
                        <Text style={{ fontFamily: mono, fontSize: 15, color: gold }}>
                          {v}
                        </Text>
                        <Text
                          style={{
                            fontFamily: ui,
                            fontSize: 9,
                            color: "#b3c5b5",
                            letterSpacing: 0.8,
                          }}
                        >
                          {k}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>

                {topRocks.length > 0 && (
                  <View style={s.box}>
                    <Text style={s.sub}>Featured Rock Discoveries</Text>
                    {topRocks.map((rk, idx) => (
                      <View key={`${rk.rock_name}-${idx}`} style={s.row}>
                        <Mineral
                          name={rk.rock_name || "Quartz"}
                          size={40}
                          photoUri={rk.photo_path ?? undefined}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={s.label}>{rk.rock_name || "Specimen"}</Text>
                          <Text style={s.small}>
                            {rk.rarity || "Common"}
                            {rk.geology_unit ? ` · ${rk.geology_unit}` : ""}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                <View style={{ gap: 9 }}>
                  <Button
                    name={isSignedIn ? "Open in Trailclaim" : "Get Trailclaim — Free"}
                    icon={<Sparkles size={17} color={pine} />}
                    color={gold}
                    on={onOpenApp}
                  />
                  <Button
                    name="Browse 1,100 Trails"
                    icon={<Compass size={17} color={cream} />}
                    color={pine}
                    on={() => onSelectTarget({ kind: "browse" })}
                  />
                </View>
              </>
            );
          })()}
        </ScrollView>
      ) : (
        /* PUBLIC TRAIL BROWSER PEEK MODE (ZERO LOGIN WALL) */
        <View style={{ flex: 1 }}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 112 }}
          >
            <View
              style={{
                height: 230,
                borderRadius: 18,
                overflow: "hidden",
                borderWidth: 1,
                borderColor: "#1a332624",
              }}
            >
              <Topo
                allTrails={browseTrails}
                parkClusters={parks}
                onSelectTrail={(id) => onSelectTarget({ kind: "trail", trailId: id })}
                onSelectPark={(p) => setParkFilter(p.park_id)}
                interactive
                full={false}
                showUserLocation={false}
              />
            </View>

            <View style={[s.box, s.row, { paddingVertical: 8, paddingHorizontal: 12 }]}>
              <Search size={17} color={pine} />
              <TextInput
                accessibilityLabel="Search all 1,100 trails"
                value={query}
                onChangeText={setQuery}
                placeholder={`Search ${totalTrails.toLocaleString()} trails (Yosemite, Angeles, Hocking Hills)...`}
                placeholderTextColor="#616d64"
                style={[
                  s.label,
                  { flex: 1, paddingVertical: 4 },
                  Platform.OS === "web"
                    ? ({ outlineStyle: "none" } as Record<string, string>)
                    : {},
                ]}
              />
              {query.length > 0 && (
                <Pressable onPress={() => setQuery("")}>
                  <X size={15} color={pine} />
                </Pressable>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 7 }}
            >
              {[
                { id: "all", label: `All ${parks.length || 12} Parks` },
                ...parks.map((p) => ({
                  id: p.park_id,
                  label: shortParkName(p.name),
                })),
              ].map((chip) => {
                const on = query.trim() ? chip.id === "all" : parkFilter === chip.id;
                return (
                  <Pressable
                    key={chip.id}
                    accessibilityRole="button"
                    onPress={() => {
                      setQuery("");
                      setParkFilter(chip.id);
                    }}
                    style={[
                      s.pill,
                      {
                        backgroundColor: on ? pine : "#e8e3d6",
                        paddingVertical: 7,
                        paddingHorizontal: 12,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        s.small,
                        { color: on ? cream : pine, fontSize: 12 },
                      ]}
                    >
                      {chip.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {browseBusy && <Text style={s.small}>Loading trails...</Text>}

            <View>
              {browseTrails.slice(0, 30).map((t) => (
                <Pressable
                  key={t.id}
                  accessibilityRole="button"
                  onPress={() => onSelectTarget({ kind: "trail", trailId: t.id })}
                  style={[
                    s.row,
                    {
                      paddingVertical: 11,
                      borderBottomWidth: 1,
                      borderColor: "#1a33261a",
                    },
                  ]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.label} numberOfLines={1}>
                      {title(t)}
                    </Text>
                    <Text style={s.small}>
                      {t.distance_mi.toFixed(1)} mi · ↑{" "}
                      {t.elevation_gain_ft.toLocaleString()} ft ·{" "}
                      {formatDifficulty(t.difficulty)}
                      {t.park_name ? ` · ${shortParkName(t.park_name)}` : ""}
                    </Text>
                  </View>
                  <ChevronRight size={17} color={pine} />
                </Pressable>
              ))}
            </View>
          </ScrollView>

          {/* Sticky Bottom Conversion CTA */}
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              padding: 12,
              backgroundColor: "#142a1ff2",
              borderTopWidth: 1,
              borderColor: "#d4a02448",
            }}
          >
            <Button
              name={
                isSignedIn
                  ? "Return to My Trailclaim"
                  : "Get Trailclaim — Free Account"
              }
              icon={<Sparkles size={17} color={pine} />}
              color={gold}
              on={onOpenApp}
            />
          </View>
        </View>
      )}
    </View>
  );
}
