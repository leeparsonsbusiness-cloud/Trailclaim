import { useRef, useEffect, useState } from "react";
import {
  ScrollView,
  View,
  Text,
  Image,
  Animated,
  Platform,
} from "react-native";
import Share2 from "lucide-react-native/icons/share-2";
import { LinearGradient } from "expo-linear-gradient";
import { cream, pine, gold, sienna, serif, mono, ui } from "../theme/tokens";
import { elapsed, title, type Point } from "../data/hikes";
import type { Trail } from "../types/schema";
import { useTrailclaimStore } from "../data/Journal";
import { useAuth } from "../services/supabase/AuthContext";
import { s, Rocks, Stats, Button } from "../components/Field";
import { NpsSummitIcon, NpsTrailheadIcon } from "../components/NpsSymbols";
import { Topo } from "../components/Topo";
import { Brand } from "../components/Brand";
import { exportCard } from "../components/exportCard";
import { playSfx } from "../services/audio/soundscape";
import {
  buildTrailShareUrl,
  shareOrCopyLink,
} from "../services/share/publicLinks";

export interface CompletedOuting {
  trail: Trail;
  customName?: string;
  isCustom: boolean;
  date: number;
  miles: number;
  gain: number;
  seconds: number;
  rocks: string[];
  rockPhotos: Record<string, string>;
  gpsTrack: Point[];
  isWebPreview: boolean;
  verification?: {
    synced: boolean;
    gpsVerified: boolean;
    routeCoveragePct: number;
    summitReached: boolean;
    status: "verified" | "partial" | "personal";
  };
}

export function Completion({
  entry: e,
  back,
}: {
  entry: CompletedOuting;
  back: () => void;
}) {
  const { parkClaimPercent, livingBiome } = useTrailclaimStore();
  const { profile, syncNow, syncing } = useAuth();
  const { trail: t } = e;
  const card = useRef<React.ComponentRef<typeof View>>(null);
  const [sharing, share] = useState(false);
  const [message, set] = useState("");
  const [linkStatus, setLinkStatus] = useState("");
  const after = parkClaimPercent(t.park_id);
  const fill = useRef(new Animated.Value(Math.max(0, after - 10))).current;

  useEffect(() => {
    playSfx("claim");
    Animated.timing(fill, {
      toValue: after,
      duration: 900,
      useNativeDriver: false,
    }).start();
  }, [fill, after]);

  const displayName = e.isCustom
    ? e.customName || t.name || "Personal Trail"
    : title(t);
  const parkName = t.park_name || t.area_name || "Trailclaim Territory";
  const v = e.verification;
  const badge = e.isCustom
    ? "PERSONAL WALK SAVED"
    : v?.gpsVerified
      ? t.is_summit
        ? "SUMMIT CLAIMED"
        : "TRAIL CLAIMED"
      : "HIKE LOGGED";

  const tag = e.isWebPreview
    ? "WEB PREVIEW"
    : e.isCustom
      ? v?.synced
        ? "SAVED TO YOUR ACCOUNT · PRIVATE"
        : "SAVED OFFLINE · PENDING SYNC"
      : v?.synced && v.gpsVerified
        ? `GPS VERIFIED · ${Math.round(v.routeCoveragePct)}% MATCH`
        : v?.synced
          ? `PARTIAL HIKE · ${Math.round(v.routeCoveragePct)}% MATCH`
          : "SAVED OFFLINE · PENDING SYNC";

  const items: [string, string][] = [
    ["Distance", e.miles.toFixed(2) + " mi"],
    ["Elevation", "+" + Math.round(e.gain).toLocaleString() + " ft"],
    ["Time", elapsed(e.seconds)],
  ];
  const rockLabel = e.rocks.length === 1 ? "ROCK" : "ROCKS";
  const parkSummary = e.isCustom
    ? `PERSONAL GOLD ROUTE · ${e.rocks.length} ${rockLabel} LOGGED`
    : `${after}% PARK CROWN · ${e.rocks.length} ${rockLabel} LOGGED`;

  async function send() {
    if (!card.current) return;
    set("");
    try {
      await exportCard(card.current, {
        image: livingBiome.image,
        name: displayName,
        park: parkName,
        stats:
          e.miles.toFixed(2) +
          " MI  |  +" +
          Math.round(e.gain).toLocaleString() +
          " FT  |  " +
          elapsed(e.seconds),
        badge: badge + " · " + tag,
        parkSummary,
        watermark: profile?.handle
          ? `trailclaim.com/@${profile.handle}`
          : "trailclaim.com",
      });
      set(Platform.OS === "web" ? "PNG downloaded." : "Share sheet opened.");
    } catch {
      set("Sharing unavailable. Take a screenshot of your card.");
    }
  }

  if (sharing) {
    return (
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 18,
          gap: 16,
          backgroundColor: cream,
        }}
      >
        <View
          ref={card}
          collapsable={false}
          style={{
            aspectRatio: 4 / 5,
            width: "100%",
            backgroundColor: pine,
            padding: 12,
          }}
        >
          <View
            style={{
              flex: 1,
              borderWidth: 1.5,
              borderColor: gold,
              justifyContent: "space-between",
              paddingBottom: 14,
            }}
          >
            <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
              <Text
                style={{
                  fontFamily: ui,
                  color: cream,
                  fontSize: 11,
                  letterSpacing: 1.5,
                }}
              >
                {badge}
              </Text>
            </View>
            <View style={{ height: "48%", width: "100%", overflow: "hidden" }}>
              {e.gpsTrack.length >= 2 ? (
                <Topo
                  interactive={false}
                  showUserLocation={false}
                  trail={e.isCustom ? null : t}
                  track={e.gpsTrack}
                  native
                />
              ) : (
                <Image
                  source={livingBiome.image}
                  style={{ width: "100%", height: "100%" }}
                />
              )}
              <LinearGradient
                colors={["transparent", "#081c1544"]}
                style={s.photo}
              />
            </View>
            <View style={{ paddingHorizontal: 16, gap: 10 }}>
              <Text
                numberOfLines={2}
                style={{
                  fontFamily: serif,
                  fontSize: 19,
                  lineHeight: 24,
                  color: cream,
                  textAlign: "center",
                }}
              >
                {displayName.toUpperCase()}
              </Text>
              <View style={{ height: 1, backgroundColor: gold }} />
              <View style={s.between}>
                <View style={{ alignItems: "center", flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: mono,
                      fontVariant: ["tabular-nums"],
                      fontSize: 16,
                      color: cream,
                    }}
                  >
                    {e.miles.toFixed(2)} MI
                  </Text>
                  <Text style={[s.small, { color: "#b6c2b8", fontSize: 9 }]}>
                    DISTANCE
                  </Text>
                </View>
                <View style={{ alignItems: "center", flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: mono,
                      fontVariant: ["tabular-nums"],
                      fontSize: 16,
                      color: cream,
                    }}
                  >
                    +{Math.round(e.gain).toLocaleString()} FT
                  </Text>
                  <Text style={[s.small, { color: "#b6c2b8", fontSize: 9 }]}>
                    ELEVATION GAIN
                  </Text>
                </View>
                <View style={{ alignItems: "center", flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: mono,
                      fontVariant: ["tabular-nums"],
                      fontSize: 16,
                      color: cream,
                    }}
                  >
                    {elapsed(e.seconds)}
                  </Text>
                  <Text style={[s.small, { color: "#b6c2b8", fontSize: 9 }]}>
                    TIME
                  </Text>
                </View>
              </View>
              <View style={{ height: 1, backgroundColor: gold }} />
              <Text
                style={{
                  fontFamily: mono,
                  fontSize: 11,
                  color: cream,
                  textAlign: "center",
                }}
              >
                {parkSummary}
              </Text>
            </View>
            <View style={[s.between, { paddingHorizontal: 14 }]}>
              <View>
                <Text style={{ fontFamily: mono, fontSize: 9.5, color: "#b6c2b8" }}>
                  {tag}
                </Text>
                <Text style={{ fontFamily: ui, fontSize: 10, color: gold }}>
                  {profile?.handle
                    ? `trailclaim.com/@${profile.handle}`
                    : "trailclaim.com"}
                </Text>
              </View>
              <Brand small />
            </View>
          </View>
        </View>
        <Button
          name={Platform.OS === "web" ? "Download 4:5 PNG" : "Share Claim Card"}
          color={gold}
          on={send}
        />
        {!!message && <Text style={s.small}>{message}</Text>}
        <Button name="Back to results" color={cream} on={() => share(false)} />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={s.body} contentContainerStyle={{ paddingBottom: 24 }}>
      <View style={{ height: 267 }}>
        <Topo
          interactive={false}
          showUserLocation={false}
          trail={e.isCustom && e.gpsTrack.length >= 2 ? null : t}
          fraction={e.isWebPreview ? 0 : 1}
          track={e.gpsTrack}
          native={e.gpsTrack.length >= 2}
        />
        <View
          style={[
            s.pill,
            {
              margin: 16,
              backgroundColor: v?.gpsVerified ? gold : pine,
              zIndex: 10,
            },
          ]}
        >
          <Text style={[s.label, { color: v?.gpsVerified ? pine : cream }]}>
            ✓ {tag}
          </Text>
        </View>
      </View>

      <View style={[s.sheet, { marginTop: -22 }]}>
        <View style={[s.row, { gap: 6 }]}>
          {t.is_summit ? (
            <NpsSummitIcon size={16} color={sienna} />
          ) : (
            <NpsTrailheadIcon size={16} color={sienna} />
          )}
          <Text style={s.kicker}>{badge}</Text>
        </View>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>{displayName}</Text>
            <Text style={s.small}>
              {e.isCustom ? "Private Personal Route · Lights Up Gold in Your Territory" : parkName}
            </Text>
          </View>
          <Image
            source={livingBiome.image}
            style={{ width: 64, height: 64, borderRadius: 14 }}
          />
        </View>

        {!e.isCustom && (
          <View style={{ gap: 8 }}>
            <View style={s.between}>
              <Text style={s.label}>
                {parkName} Crown: {after}%
              </Text>
              <Text style={[s.small, { color: v?.gpsVerified ? pine : sienna }]}>
                {v?.gpsVerified ? "Signature Verified ✓" : "Needs 75% route match to claim"}
              </Text>
            </View>
            <View
              style={{
                height: 7,
                borderRadius: 6,
                overflow: "hidden",
                backgroundColor: "#ddd6c5",
              }}
            >
              <Animated.View
                style={{
                  height: 7,
                  width: fill.interpolate({
                    inputRange: [0, 100],
                    outputRange: ["0%", "100%"],
                  }),
                  backgroundColor: gold,
                }}
              />
            </View>
          </View>
        )}

        <Stats items={items} />
        <View style={s.line} />

        <Text style={s.sub}>
          {e.rocks.length ? "Rocks Logged on This Hike" : "Trail Geology"}
        </Text>
        {e.rocks.length ? (
          <Rocks names={e.rocks} photos={e.rockPhotos} />
        ) : (
          <Text style={s.small}>
            No rocks scanned on this outing. Tap Scan Rock on your next hike to
            build your Real Rock Collection (kept forever, separate from Castle).
          </Text>
        )}

        {!e.isWebPreview && !v?.synced && (
          <Button
            name={syncing ? "Syncing..." : "Retry Cloud Sync"}
            color={cream}
            style={{ borderWidth: 1, borderColor: "#1a33262e" }}
            disabled={syncing}
            on={() => void syncNow()}
          />
        )}

        <Button
          name="Share 4:5 Claim Card"
          on={() => share(true)}
          color={gold}
        />
        {!e.isCustom && (
          <Button
            name="Share Public Trail Link"
            icon={<Share2 size={16} color={pine} />}
            color={cream}
            style={{ borderWidth: 1, borderColor: "#1a33262e" }}
            on={() => {
              playSfx("tap");
              void shareOrCopyLink({
                title: `${displayName} — Trailclaim`,
                message: `Just hiked ${displayName} (${e.miles.toFixed(2)} mi · +${Math.round(e.gain).toLocaleString()} ft) on Trailclaim!`,
                url: buildTrailShareUrl(t.id),
              }).then((out) =>
                setLinkStatus(
                  out.status === "copied"
                    ? "Public trail link copied!"
                    : out.status === "shared"
                      ? "Trail link shared!"
                      : `Link: ${out.url}`,
                ),
              );
            }}
          />
        )}
        {!!linkStatus && (
          <Text style={[s.small, { color: pine, textAlign: "center" }]}>
            {linkStatus}
          </Text>
        )}
        <Button name="Return to Territory" on={back} />
      </View>
    </ScrollView>
  );
}
