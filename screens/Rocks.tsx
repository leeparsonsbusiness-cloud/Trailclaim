import { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  TextInput,
  ScrollView,
  Platform,
} from "react-native";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import Camera from "lucide-react-native/icons/camera";
import Check from "lucide-react-native/icons/check";
import Compass from "lucide-react-native/icons/compass";
import ImageIcon from "lucide-react-native/icons/image";
import Lock from "lucide-react-native/icons/lock";
import List from "lucide-react-native/icons/list";
import MapIcon from "lucide-react-native/icons/map";
import MapPin from "lucide-react-native/icons/map-pin";
import Scan from "lucide-react-native/icons/scan-line";
import Share2 from "lucide-react-native/icons/share-2";
import Sparkles from "lucide-react-native/icons/sparkles";
import Send from "lucide-react-native/icons/send";
import Trash2 from "lucide-react-native/icons/trash-2";
import WifiOff from "lucide-react-native/icons/wifi-off";

import { Hub, Props, stamp } from "../components/Hub";
import { Brand } from "../components/Brand";
import { s, Button, Mineral, shortParkName } from "../components/Field";
import { Topo } from "../components/Topo";
import { exportCard } from "../components/exportCard";
import { pine, gold, cream, sienna, serif, ui, mono } from "../theme/tokens";
import { useTrailclaimStore } from "../data/Journal";
import { randomUUID } from "expo-crypto";
import { RewardCard } from "../stronghold/Castle";
import { useAuth } from "../services/supabase/AuthContext";
import {
  catalogForPark,
  matchesFieldSpecimen,
  parkGeologyCatalogs,
} from "../data/minerals";
import {
  deleteRockSpecimen,
  enqueueOfflineRockScan,
  identifyRockWithAi,
  listOfflineRockQueue,
  removeOfflineRockScan,
  saveRockSpecimen,
  sendDirectMessage,
  updateRockNotes,
  upsertPublicShare,
  type RockIdentifyResponse,
} from "../services/supabase/dataService";
import {
  buildPublicShareUrl,
  shareOrCopyLink,
} from "../services/share/publicLinks";
import type {
  OfflineRockQueueItem,
  RockMapPin,
  RockSpecimen,
} from "../types/schema";
import { playSfx } from "../services/audio/soundscape";

export const lock = "Your personal field collection — saved forever.";

export function Sample({
  item,
  onPress,
}: {
  item: RockSpecimen;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[
        s.box,
        {
          flex: 1,
          minWidth: 145,
          borderColor: item.rarity === "Rare" || item.rarity === "Super Rare" ? gold : "#20351a18",
          borderWidth: item.rarity === "Rare" || item.rarity === "Super Rare" ? 1.5 : 1,
          gap: 6,
        },
      ]}
    >
      <View style={s.between}>
        <Mineral
          name={item.rock_name}
          size={48}
          photoUri={item.photo_path ?? undefined}
        />
        <Text
          style={[
            s.kicker,
            {
              color:
                item.rarity === "Rare" || item.rarity === "Super Rare"
                  ? sienna
                  : pine,
            },
          ]}
        >
          {(item.rarity || "Common").toUpperCase()}
        </Text>
      </View>
      <Text style={s.label} numberOfLines={1}>
        {item.rock_name}
      </Text>
      <Text style={s.small} numberOfLines={1}>
        {item.geology_unit || item.fuzzed_zone || "Field discovery"}
      </Text>
      <Text style={[s.small, { fontSize: 10.5 }]}>
        {new Date(item.observed_at).toLocaleDateString()}
        {item.confidence != null ? ` · ${Math.round(item.confidence)}%` : ""}
      </Text>
    </Pressable>
  );
}

export function RocksScreen(p: Props) {
  const { user, profile, syncNow, syncing, lastSyncNote, refreshQueue } =
    useAuth();
  const { rocks, friendships, activePark, livingBiome, refreshAll } =
    useTrailclaimStore();
  const [tab, setTab] = useState(0);
  const [guideParkId, setGuideParkId] = useState<string>(activePark.park_id);

  // Scanner & Field Card Reveal state
  const [busy, setBusy] = useState(false);
  const capture = useRef({ captureId: "", capturedAt: 0 });
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string>("image/jpeg");
  const [secondPhotoUri, setSecondPhotoUri] = useState<string | null>(null);
  const [secondPhotoBase64, setSecondPhotoBase64] = useState<string | null>(null);
  const [secondPhotoMime, setSecondPhotoMime] = useState<string>("image/jpeg");
  const [fieldClues, setFieldClues] = useState<string[]>([]);
  const [gpsCoord, setGpsCoord] = useState<[number, number] | null>(null);
  const [reveal, setReveal] = useState<RockIdentifyResponse | null>(null);
  const [scanMsg, setScanMsg] = useState("");
  const [scanHint, setScanHint] = useState<string | null>(null);
  const [offlineQueue, setOfflineQueue] = useState<OfflineRockQueueItem[]>([]);

  // Rock Detail, Trophy Map & 4:5 Shareable Discovery Card state
  const [trophyView, setTrophyView] = useState<"list" | "map">("list");
  const [selectedMapRockId, setSelectedMapRockId] = useState<string | null>(
    null,
  );
  const [inspectRock, setInspectRock] = useState<RockSpecimen | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const [publicLinkBusy, setPublicLinkBusy] = useState(false);
  const [sharingCardRock, setSharingCardRock] = useState<RockSpecimen | null>(
    null,
  );
  const [cardStatus, setCardStatus] = useState("");
  const rockCardRef = useRef<React.ComponentRef<typeof View>>(null);

  const acceptedFriends = friendships.filter((f) => f.status === "accepted");
  const activeCatalog = useMemo(
    () => catalogForPark(activePark.park_id),
    [activePark.park_id],
  );
  const guideCatalog = useMemo(() => catalogForPark(guideParkId), [guideParkId]);

  const activeDiscoveredCount = useMemo(
    () =>
      activeCatalog.specimens.filter((spec) =>
        rocks.some((r) => matchesFieldSpecimen(r.rock_name, spec)),
      ).length,
    [activeCatalog, rocks],
  );

  const guideDiscoveredCount = useMemo(
    () =>
      guideCatalog.specimens.filter((spec) =>
        rocks.some((r) => matchesFieldSpecimen(r.rock_name, spec)),
      ).length,
    [guideCatalog, rocks],
  );

  const pinnedRocks = useMemo<RockMapPin[]>(
    () =>
      rocks
        .filter(
          (r): r is RockSpecimen & { exact_lat: number; exact_lng: number } =>
            r.exact_lat != null && r.exact_lng != null,
        )
        .map((r) => ({
          id: r.id,
          name: r.rock_name,
          rarity: r.rarity || "Common",
          lng: r.exact_lng,
          lat: r.exact_lat,
          photoUri: r.photo_path,
          observedAt: r.observed_at,
        })),
    [rocks],
  );

  const selectedMapRock = useMemo(() => {
    if (!pinnedRocks.length) return null;
    const id = selectedMapRockId ?? pinnedRocks[0].id;
    return rocks.find((r) => r.id === id) ?? null;
  }, [pinnedRocks, selectedMapRockId, rocks]);

  async function reloadQueue() {
    setOfflineQueue(await listOfflineRockQueue(user?.id));
  }

  useEffect(() => {
    void reloadQueue();
  }, [rocks.length, user?.id, syncing]);

  useEffect(() => {
    setGuideParkId(activePark.park_id);
  }, [activePark.park_id]);

  async function getGps(): Promise<[number, number] | null> {
    try {
      if (Platform.OS === "web") return null;
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return null;
      const loc =
        (await Location.getLastKnownPositionAsync()) ??
        (await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }));
      return loc ? [loc.coords.longitude, loc.coords.latitude] : null;
    } catch {
      return null;
    }
  }

  async function scanPhoto(source: "camera" | "library") {
    setScanMsg("");
    setReveal(null);
    const perm =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setScanMsg("Permission needed to access camera or photos.");
      return;
    }
    const picked =
      source === "camera"
        ? await ImagePicker.launchCameraAsync({ quality: 0.4, base64: true })
        : await ImagePicker.launchImageLibraryAsync({
            quality: 0.4,
            base64: true,
          });
    if (picked.canceled || !picked.assets?.[0]) return;

    const asset = picked.assets[0];
    if (!user) return;
    capture.current = { captureId: randomUUID(), capturedAt: Date.now() };
    setPhotoUri(asset.uri);
    setPhotoBase64(asset.base64 ?? null);
    setPhotoMime(asset.mimeType ?? "image/jpeg");
    setSecondPhotoUri(null);
    setSecondPhotoBase64(null);
    setFieldClues([]);
    setBusy(true);
    try {
      const coord = await getGps();
      setGpsCoord(coord);

      const aiRes = asset.base64
        ? await identifyRockWithAi({
            ...capture.current,
            userId: user.id,
            live: false,
            photoBase64: asset.base64,
            mimeType: asset.mimeType ?? "image/jpeg",
            lat: coord ? coord[1] : null,
            lng: coord ? coord[0] : null,
            expectedRocks: activeCatalog.specimens.map((x) => x.name),
          })
        : { error: "Could not read photo data." };

      if (aiRes.isOffline) {
        await enqueueOfflineRockScan({
          localId: capture.current.captureId,
          userId: user.id,
          live: false,
          mime: asset.mimeType ?? "image/jpeg",
          parkId: activePark.park_id,
          publicHighlights: profile?.public_highlights ?? false,
          photoUri: asset.uri,
          photoBase64: asset.base64 ?? undefined,
          lat: coord ? coord[1] : null,
          lng: coord ? coord[0] : null,
          trailId: null,
          expectedRocks: activeCatalog.specimens.map((x) => x.name),
          capturedAt: capture.current.capturedAt,
        });
        await Promise.all([reloadQueue(), refreshQueue()]);
        setScanMsg(
          "Saved to your Offline Queue — it will identify automatically as soon as you're back in service.",
        );
        return;
      }

      if (aiRes.error || !aiRes.rock_name) {
        setScanMsg(
          aiRes.error
            ? `Scanner error: ${aiRes.error}`
            : "Could not identify that photo. Try a closer shot in bright daylight.",
        );
        return;
      }

      if (aiRes.is_rock === false) {
        setScanMsg(
          "That doesn't look like a rock or mineral. Get closer in good light and try again.",
        );
        return;
      }

      playSfx("rock");
      setReveal(aiRes);
    } finally {
      setBusy(false);
    }
  }

  async function recheckRock(opts?: {
    extraBase64?: string | null;
    extraMime?: string;
    clues?: string[];
  }) {
    if (!user || !photoBase64 || busy) return;
    setBusy(true);
    setScanMsg("");
    try {
      const nextSecondB64 =
        opts && "extraBase64" in opts ? opts.extraBase64 : secondPhotoBase64;
      const nextSecondMime = opts?.extraMime ?? secondPhotoMime;
      const nextClues = opts?.clues ?? fieldClues;
      const aiRes = await identifyRockWithAi({
        ...capture.current,
        userId: user.id,
        live: false,
        photoBase64,
        mimeType: photoMime,
        secondaryPhotoBase64: nextSecondB64,
        secondaryMimeType: nextSecondMime,
        lat: gpsCoord ? gpsCoord[1] : null,
        lng: gpsCoord ? gpsCoord[0] : null,
        expectedRocks: activeCatalog.specimens.map((x) => x.name),
        fieldClues: nextClues,
      });
      if (aiRes.error || !aiRes.rock_name) {
        setScanMsg(
          aiRes.error
            ? `Re-check error: ${aiRes.error}`
            : "Could not refine identification. Try brighter light.",
        );
        return;
      }
      playSfx("rock");
      setReveal(aiRes);
    } finally {
      setBusy(false);
    }
  }

  async function addSecondAngle(source: "camera" | "library") {
    if (!user || !photoBase64 || busy) return;
    const perm =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setScanMsg("Permission needed to add a second close-up photo.");
      return;
    }
    const picked =
      source === "camera"
        ? await ImagePicker.launchCameraAsync({ quality: 0.4, base64: true })
        : await ImagePicker.launchImageLibraryAsync({
            quality: 0.4,
            base64: true,
          });
    if (picked.canceled || !picked.assets?.[0]?.base64) return;
    const a2 = picked.assets[0];
    setSecondPhotoUri(a2.uri);
    setSecondPhotoBase64(a2.base64 ?? null);
    setSecondPhotoMime(a2.mimeType ?? "image/jpeg");
    await recheckRock({
      extraBase64: a2.base64 ?? null,
      extraMime: a2.mimeType ?? "image/jpeg",
    });
  }

  async function confirmSaveRock(chosenName?: string) {
    if (!user || !reveal || busy || reveal.is_rock === false) return;
    setBusy(true);
    try {
      const finalName = chosenName || reveal.rock_name || "Unknown Rock";
      const saved = await saveRockSpecimen({
        ...capture.current,
        userId: user.id,
        trailId: null,
        parkId: activePark.park_id,
        publicHighlights: profile?.public_highlights ?? true,
        rockName: finalName,
        category: reveal.category,
        rarity: reveal.rarity ?? "Common",
        confidence: reveal.confidence ?? null,
        geologyUnit: reveal.geology_unit,
        geologyAge: reveal.geology_age,
        geologyNote: reveal.geology_note,
        photoUri,
        lat: gpsCoord ? gpsCoord[1] : null,
        lng: gpsCoord ? gpsCoord[0] : null,
        matchedHunt: Boolean(reveal.matched_hunt_name),
      });
      if (saved) {
        playSfx("claim");
        setReveal(null);
        setPhotoUri(null);
        setScanHint(null);
        setScanMsg(`Added ${finalName} to your Trophy Case!`);
        await refreshAll();
        setInspectRock(saved);
        setTab(1);
      } else if (photoUri && photoBase64) {
        await enqueueOfflineRockScan({
          localId: capture.current.captureId,
          userId: user.id,
          live: false,
          capturedAt: capture.current.capturedAt,
          photoBase64,
          photoUri,
          mime: photoMime,
          chosenName: finalName,
          lat: gpsCoord?.[1] ?? null,
          lng: gpsCoord?.[0] ?? null,
          trailId: null,
          parkId: activePark.park_id,
          publicHighlights: profile?.public_highlights ?? false,
          expectedRocks: activeCatalog.specimens.map((x) => x.name),
        });
        await Promise.all([refreshQueue(), reloadQueue()]);
        setScanMsg("Save pending. Your photo is in the offline queue.");
      } else setScanMsg("Could not save. Please try again.");
    } catch {
      setScanMsg("Could not save yet. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleShareRockDm(friendId: string, friendName: string) {
    if (!inspectRock || !profile) return;
    setShareNote(`Sending to ${friendName}...`);
    const res = await sendDirectMessage({
      myProfile: profile,
      recipientId: friendId,
      body: `Found ${inspectRock.rock_name} (${inspectRock.rarity})${inspectRock.geology_unit ? ` · ${inspectRock.geology_unit}` : ""}`,
      attachmentType: "rock",
      attachmentId: inspectRock.id,
      attachmentMeta: {
        rock_name: inspectRock.rock_name,
        rarity: inspectRock.rarity,
        geology_unit: inspectRock.geology_unit,
        geology_age: inspectRock.geology_age,
        photo_path: inspectRock.photo_path,
      },
    });
    if (res.error) setShareNote(res.error);
    else {
      playSfx("message");
      setShareNote(`Sent to ${friendName}!`);
      setTimeout(() => {
        setShareOpen(false);
        setShareNote("");
      }, 900);
    }
  }

  async function handleSharePublicRockLink(rock: RockSpecimen) {
    if (!user) return;
    playSfx("tap");
    setPublicLinkBusy(true);
    setShareNote("");
    const slug = `rock-${rock.id.slice(0, 8).toLowerCase()}`;
    const saved = await upsertPublicShare({
      slug,
      kind: "rock",
      ownerId: user.id,
      payload: {
        rock_name: rock.rock_name,
        rarity: rock.rarity || "Common",
        category: rock.category || null,
        confidence: rock.confidence ?? null,
        geology_unit: rock.geology_unit || null,
        geology_age: rock.geology_age || null,
        geology_note: rock.geology_note || null,
        fuzzed_zone: rock.fuzzed_zone || shortParkName(activePark.name),
        photo_path: rock.photo_path || null,
        observed_at: rock.observed_at,
        finder_name: profile?.display_name || "Trailclaim Hiker",
        finder_handle: profile?.handle || null,
      },
    });
    setPublicLinkBusy(false);
    if (saved.error) {
      setShareNote(saved.error);
      return;
    }
    const url = buildPublicShareUrl(slug);
    const out = await shareOrCopyLink({
      title: `${rock.rock_name} — Trailclaim Discovery`,
      message: `Found ${rock.rock_name} (${rock.rarity || "Field Find"}) on Trailclaim`,
      url,
    });
    setShareNote(
      out.status === "copied"
        ? "Public rock card link copied! (Exact GPS stays private)"
        : out.status === "shared"
          ? "Public rock link shared!"
          : `Public link: ${out.url}`,
    );
  }

  async function handleExportRockCard(rock: RockSpecimen) {
    if (!rockCardRef.current) return;
    setCardStatus("");
    try {
      await exportCard(rockCardRef.current, {
        image: rock.photo_path || livingBiome.image,
        name: rock.rock_name,
        park: rock.geology_unit || shortParkName(activePark.name),
        stats: [
          (rock.rarity || "Common").toUpperCase(),
          rock.geology_age || rock.category || "FIELD FIND",
          rock.confidence != null ? `${Math.round(rock.confidence)}% AI MATCH` : "",
        ]
          .filter(Boolean)
          .join("  |  "),
        badge: "ROCK DISCOVERY CARD",
        parkSummary:
          rock.fuzzed_zone ||
          `LOGGED IN ${shortParkName(activePark.name).toUpperCase()}`,
        watermark: profile?.handle
          ? `trailclaim.app/@${profile.handle}`
          : "trailclaim.app",
        filename: `Trailclaim-${rock.rock_name.replace(/[^a-z0-9]+/gi, "-")}.png`,
        isRockCard: true,
      });
      setCardStatus(
        Platform.OS === "web" ? "4:5 PNG downloaded!" : "Share sheet opened!",
      );
    } catch {
      setCardStatus("Screenshot your 4:5 card to share.");
    }
  }

  // === 4:5 SHAREABLE ROCK DISCOVERY CARD PREVIEW ===
  if (sharingCardRock) {
    const r = sharingCardRock;
    return (
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 18,
          gap: 14,
          backgroundColor: cream,
        }}
      >
        <View
          ref={rockCardRef}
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
            <View style={[s.between, { paddingHorizontal: 14, paddingTop: 12 }]}>
              <Text
                style={{
                  fontFamily: ui,
                  color: gold,
                  fontSize: 10.5,
                  letterSpacing: 1.5,
                }}
              >
                ROCK DISCOVERY CARD
              </Text>
              <Text
                style={{
                  fontFamily: mono,
                  color: cream,
                  fontSize: 10,
                }}
              >
                {(r.rarity || "Common").toUpperCase()}
              </Text>
            </View>

            <View
              style={{
                height: "48%",
                width: "100%",
                overflow: "hidden",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#14281e",
              }}
            >
              {r.photo_path ? (
                <Image
                  source={{ uri: r.photo_path }}
                  resizeMode="cover"
                  style={{ width: "100%", height: "100%" }}
                />
              ) : (
                <Mineral name={r.rock_name} size={136} />
              )}
            </View>

            <View style={{ paddingHorizontal: 16, gap: 9 }}>
              <Text
                numberOfLines={2}
                style={{
                  fontFamily: serif,
                  fontSize: 22,
                  lineHeight: 26,
                  color: cream,
                  textAlign: "center",
                }}
              >
                {r.rock_name.toUpperCase()}
              </Text>
              <View style={{ height: 1, backgroundColor: gold }} />
              <View style={s.between}>
                <View style={{ alignItems: "center", flex: 1 }}>
                  <Text style={{ fontFamily: mono, fontSize: 13, color: cream }}>
                    {r.geology_age || r.category || "BEDROCK"}
                  </Text>
                  <Text style={[s.small, { color: "#b6c2b8", fontSize: 9 }]}>
                    ERA / TYPE
                  </Text>
                </View>
                <View style={{ alignItems: "center", flex: 1 }}>
                  <Text style={{ fontFamily: mono, fontSize: 13, color: cream }}>
                    {r.confidence != null ? `${Math.round(r.confidence)}%` : "FIELD"}
                  </Text>
                  <Text style={[s.small, { color: "#b6c2b8", fontSize: 9 }]}>
                    AI MATCH
                  </Text>
                </View>
                <View style={{ alignItems: "center", flex: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={{ fontFamily: mono, fontSize: 12, color: cream }}
                  >
                    {new Date(r.observed_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </Text>
                  <Text style={[s.small, { color: "#b6c2b8", fontSize: 9 }]}>
                    DISCOVERED
                  </Text>
                </View>
              </View>
              <View style={{ height: 1, backgroundColor: gold }} />
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: mono,
                  fontSize: 10.5,
                  color: "#e8e3d6",
                  textAlign: "center",
                }}
              >
                {(r.geology_unit || shortParkName(activePark.name)).toUpperCase()}
              </Text>
            </View>

            <View style={[s.between, { paddingHorizontal: 14 }]}>
              <Text style={{ fontFamily: ui, fontSize: 10, color: gold }}>
                {profile?.handle
                  ? `trailclaim.app/@${profile.handle}`
                  : "trailclaim.app"}
              </Text>
              <Brand small />
            </View>
          </View>
        </View>

        <Button
          name={Platform.OS === "web" ? "Download 4:5 PNG" : "Share Rock Card"}
          icon={<Share2 size={17} color={pine} />}
          color={gold}
          on={() => void handleExportRockCard(r)}
        />
        {!!cardStatus && <Text style={[s.small, { textAlign: "center" }]}>{cardStatus}</Text>}
        <Button
          name="Back to Specimen"
          color={cream}
          style={{ borderWidth: 1, borderColor: "#1a33262e" }}
          on={() => {
            setSharingCardRock(null);
            setCardStatus("");
          }}
        />
      </ScrollView>
    );
  }

  return (
    <Hub
      {...p}
      kind="Rocks"
      tabs={["Scanner", `Trophy Case (${rocks.length})`, "Field Guide"]}
      index={tab}
      change={(i) => {
        playSfx("tap");
        setInspectRock(null);
        setTab(i);
      }}
    >
      {/* TAB 0: FRAMED VIEWFINDER HERO AI SCANNER */}
      {tab === 0 && (
        <>
          <View
            style={{
              backgroundColor: pine,
              borderRadius: 22,
              padding: 18,
              gap: 14,
              borderWidth: 1.5,
              borderColor: "#d4a02455",
            }}
          >
            <View style={s.between}>
              <View style={[s.row, { gap: 6 }]}>
                <Scan size={16} color={gold} />
                <Text style={[s.kicker, { color: gold }]}>
                  LIVE GEOLOGY SCANNER
                </Text>
              </View>
              <View
                style={{
                  backgroundColor: "#254534",
                  borderRadius: 12,
                  paddingHorizontal: 9,
                  paddingVertical: 3,
                }}
              >
                <Text style={{ fontFamily: mono, fontSize: 10, color: cream }}>
                  {offlineQueue.length > 0
                    ? `${offlineQueue.length} QUEUED`
                    : "OFFLINE READY"}
                </Text>
              </View>
            </View>

            {/* Viewfinder Frame with Reticle Brackets */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Camera Scan"
              disabled={busy}
              onPress={() => void scanPhoto("camera")}
              style={({ pressed }) => ({
                position: "relative",
                borderRadius: 16,
                borderWidth: 1,
                borderColor: "#d4a02444",
                backgroundColor: "#11241a",
                paddingVertical: 22,
                paddingHorizontal: 18,
                alignItems: "center",
                gap: 8,
                opacity: pressed || busy ? 0.78 : 1,
              })}
            >
              {/* Gold Corner Reticle Brackets */}
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: 10,
                  left: 10,
                  width: 18,
                  height: 18,
                  borderTopWidth: 2.5,
                  borderLeftWidth: 2.5,
                  borderColor: gold,
                  borderTopLeftRadius: 5,
                }}
              />
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: 10,
                  right: 10,
                  width: 18,
                  height: 18,
                  borderTopWidth: 2.5,
                  borderRightWidth: 2.5,
                  borderColor: gold,
                  borderTopRightRadius: 5,
                }}
              />
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  bottom: 10,
                  left: 10,
                  width: 18,
                  height: 18,
                  borderBottomWidth: 2.5,
                  borderLeftWidth: 2.5,
                  borderColor: gold,
                  borderBottomLeftRadius: 5,
                }}
              />
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  bottom: 10,
                  right: 10,
                  width: 18,
                  height: 18,
                  borderBottomWidth: 2.5,
                  borderRightWidth: 2.5,
                  borderColor: gold,
                  borderBottomRightRadius: 5,
                }}
              />

              <View
                style={{
                  backgroundColor: "#1d382a",
                  borderRadius: 999,
                  paddingHorizontal: 10,
                  paddingVertical: 3,
                  borderWidth: 1,
                  borderColor: "#d4a02455",
                }}
              >
                <Text
                  style={{
                    fontFamily: mono,
                    fontSize: 9.5,
                    letterSpacing: 0.7,
                    color: gold,
                  }}
                >
                  6–12 INCHES CLOSE · FILL 70% WITH TEXTURE
                </Text>
              </View>

              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  backgroundColor: "#244232",
                  borderWidth: 1.5,
                  borderColor: gold,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Camera size={26} color={gold} />
              </View>
              <Text
                style={{
                  fontFamily: serif,
                  fontSize: 21,
                  color: cream,
                  textAlign: "center",
                }}
              >
                {busy
                  ? "Analyzing rock & bedrock..."
                  : scanHint
                    ? `Scan for ${scanHint}`
                    : "Tap to Snap Any Rock"}
              </Text>
              <Text
                style={{
                  fontFamily: ui,
                  fontSize: 12,
                  color: "#c8d4ca",
                  textAlign: "center",
                  lineHeight: 17,
                }}
              >
                Step 6–12 inches close in daylight so crystal & grain texture
                fills the frame. Add a 2nd angle or physical clues if close.
              </Text>
            </Pressable>

            <View style={s.row}>
              <Button
                name={busy ? "Analyzing..." : "Camera Scan"}
                icon={<Camera size={17} color={pine} />}
                color={gold}
                disabled={busy}
                style={{ flex: 1 }}
                on={() => void scanPhoto("camera")}
              />
              <Button
                name="Photo Library"
                icon={<ImageIcon size={17} color={cream} />}
                color="#264736"
                disabled={busy}
                style={{
                  flex: 1,
                  borderWidth: 1,
                  borderColor: "#ffffff28",
                }}
                on={() => void scanPhoto("library")}
              />
            </View>
          </View>

          {/* 3-Step Visual Pipeline Strip */}
          <View style={[s.box, { flexDirection: "row", gap: 8, paddingVertical: 12 }]}>
            {[
              { step: "1", title: "Snap Close", desc: "Fill frame in daylight" },
              { step: "2", title: "Local Match", desc: shortParkName(activePark.name) },
              { step: "3", title: "Offline Safe", desc: "Auto-scans on signal" },
            ].map((item) => (
              <View key={item.step} style={{ flex: 1, alignItems: "center", gap: 3 }}>
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    backgroundColor: "#efe7d6",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ fontFamily: mono, fontSize: 11, color: pine }}>
                    {item.step}
                  </Text>
                </View>
                <Text style={[s.label, { fontSize: 12, textAlign: "center" }]}>
                  {item.title}
                </Text>
                <Text
                  style={[s.small, { fontSize: 10.5, textAlign: "center" }]}
                  numberOfLines={1}
                >
                  {item.desc}
                </Text>
              </View>
            ))}
          </View>

          {!!scanMsg && (
            <View
              style={[
                s.box,
                { backgroundColor: "#fff8e8", borderColor: gold },
              ]}
            >
              <Text style={s.small}>{scanMsg}</Text>
            </View>
          )}

          {/* MUSEUM FIELD CARD REVEAL */}
          {reveal && (
            <View
              style={[
                s.box,
                {
                  borderColor: gold,
                  borderWidth: 2,
                  backgroundColor: "#fffdf8",
                  gap: 11,
                },
              ]}
            >
              <View style={s.between}>
                <View style={[s.row, { gap: 5 }]}>
                  <Sparkles size={15} color={gold} />
                  <Text style={s.kicker}>FIELD CARD REVEAL</Text>
                </View>
                <Text style={[s.kicker, { color: pine }]}>
                  {(reveal.rarity || "Common").toUpperCase()} ·{" "}
                  {reveal.confidence ?? 0}%
                </Text>
              </View>

              {photoUri && (
                <View style={[s.row, { gap: 8 }]}>
                  <Image
                    source={{ uri: photoUri }}
                    style={{
                      flex: 1,
                      height: secondPhotoUri ? 150 : 190,
                      borderRadius: 14,
                    }}
                  />
                  {secondPhotoUri && (
                    <Image
                      source={{ uri: secondPhotoUri }}
                      style={{ flex: 1, height: 150, borderRadius: 14 }}
                    />
                  )}
                </View>
              )}

              <View>
                <Text style={s.title}>{reveal.rock_name}</Text>
                <Text style={s.small}>
                  {[reveal.category, reveal.geology_unit, reveal.geology_age]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </View>

              {!!reveal.geology_note && (
                <Text style={s.small}>{reveal.geology_note}</Text>
              )}

              {/* Accuracy Boosters: 2nd Close-Up Angle + 1-Tap Physical Field Clues */}
              {photoBase64 && (
                <View
                  style={[
                    s.box,
                    { backgroundColor: "#f7f3ea", borderColor: "#1a332620", gap: 9 },
                  ]}
                >
                  <View style={s.between}>
                    <Text style={[s.kicker, { color: pine, fontSize: 9.5 }]}>
                      REFINE ACCURACY (OPTIONAL)
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      onPress={() => void addSecondAngle("camera")}
                      style={{
                        backgroundColor: "#e8e3d6",
                        borderRadius: 14,
                        paddingHorizontal: 10,
                        minHeight: 30,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      <Camera size={12} color={pine} />
                      <Text style={{ fontFamily: ui, fontSize: 11, color: pine }}>
                        {secondPhotoUri ? "Retake 2nd Angle" : "+ 2nd Angle"}
                      </Text>
                    </Pressable>
                  </View>
                  <Text style={[s.small, { fontSize: 11 }]}>
                    Tap any physical cues you feel in hand, then re-check:
                  </Text>
                  <View style={[s.row, { flexWrap: "wrap", gap: 6 }]}>
                    {[
                      "Scratches glass (hard)",
                      "Feels unusually heavy",
                      "Metallic / sparkles",
                      "Flaky or layered",
                      "Glassy smooth",
                      "Chalky / soft",
                    ].map((clue) => {
                      const on = fieldClues.includes(clue);
                      return (
                        <Pressable
                          key={clue}
                          accessibilityRole="button"
                          onPress={() => {
                            playSfx("tap");
                            setFieldClues((cur) =>
                              cur.includes(clue)
                                ? cur.filter((x) => x !== clue)
                                : [...cur, clue],
                            );
                          }}
                          style={{
                            backgroundColor: on ? pine : "#ebe6da",
                            borderRadius: 14,
                            paddingHorizontal: 10,
                            minHeight: 30,
                            justifyContent: "center",
                            borderWidth: 1,
                            borderColor: on ? gold : "#1a33261a",
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: ui,
                              fontSize: 11,
                              color: on ? cream : pine,
                            }}
                          >
                            {on ? `✓ ${clue}` : clue}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {fieldClues.length > 0 && (
                    <Button
                      name={busy ? "Re-checking..." : "Re-Check with Field Clues"}
                      color={pine}
                      disabled={busy}
                      on={() => void recheckRock()}
                    />
                  )}
                </View>
              )}

              {(reveal.confidence ?? 100) < 88 && reveal.second_guess && (
                <View
                  style={[
                    s.box,
                    { backgroundColor: "#f7efe3", borderColor: sienna },
                  ]}
                >
                  <Text style={[s.label, { color: sienna }]}>
                    Close Call — Pick What Matches In Your Hand
                  </Text>
                  {!!reveal.tie_breaker_tip && (
                    <Text style={s.small}>{reveal.tie_breaker_tip}</Text>
                  )}
                  <View style={s.row}>
                    <Button
                      name={reveal.rock_name || "Option 1"}
                      color={gold}
                      style={{ flex: 1 }}
                      on={() => void confirmSaveRock(reveal.rock_name)}
                    />
                    <Button
                      name={reveal.second_guess}
                      color={pine}
                      style={{ flex: 1 }}
                      on={() => void confirmSaveRock(reveal.second_guess ?? undefined)}
                    />
                  </View>
                </View>
              )}

              <Button
                name={busy ? "Saving..." : `Save ${reveal.rock_name} to Trophy Case`}
                color={gold}
                disabled={busy}
                on={() => void confirmSaveRock()}
              />
            </View>
          )}

          {/* OFFLINE QUEUE: WAITING FOR SIGNAL */}
          {offlineQueue.length > 0 && (
            <View style={s.box}>
              <View style={s.between}>
                <View style={[s.row, { gap: 6 }]}>
                  <WifiOff size={15} color={sienna} />
                  <Text style={s.label}>
                    Waiting for Signal ({offlineQueue.length})
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={syncing}
                  onPress={() =>
                    void syncNow().then(() =>
                      Promise.all([reloadQueue(), refreshAll()]),
                    )
                  }
                  style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 8 }}
                >
                  <Text style={[s.small, { color: sienna }]}>
                    {syncing ? "Syncing..." : "Retry Sync"}
                  </Text>
                </Pressable>
              </View>
              {!!lastSyncNote && (
                <Text style={[s.small, { color: sienna }]}>{lastSyncNote}</Text>
              )}
              {offlineQueue.map((q) => (
                <View key={q.localId} style={[s.row, { gap: 10 }]}>
                  <Image
                    source={{ uri: q.photoUri }}
                    style={{ width: 46, height: 46, borderRadius: 10 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>
                      {q.trailName || "Trail Rock Photo"}
                    </Text>
                    <Text style={s.small}>{stamp(q.capturedAt)}</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove queued rock"
                    onPress={() =>
                      void removeOfflineRockScan(q.userId, q.localId).then(() =>
                        Promise.all([reloadQueue(), refreshQueue()]),
                      )
                    }
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 17,
                      backgroundColor: "#f3e3db",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Trash2 size={15} color={sienna} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          {/* Quick Preview of Local Rocks to Spot in Your Active Park */}
          <View style={s.box}>
            <View style={s.between}>
              <Text style={s.label}>
                Top Finds in {activeCatalog.label}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setTab(2)}
                style={{ minHeight: 34, justifyContent: "center" }}
              >
                <Text style={[s.small, { color: sienna }]}>Full Guide →</Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10 }}
            >
              {activeCatalog.specimens.map((spec) => {
                const found = rocks.some((r) =>
                  matchesFieldSpecimen(r.rock_name, spec),
                );
                return (
                  <Pressable
                    key={spec.name}
                    onPress={() => {
                      playSfx("tap");
                      setScanHint(spec.name);
                    }}
                    style={{
                      width: 106,
                      backgroundColor: found ? "#fff8e8" : "#f5f0e6",
                      borderRadius: 14,
                      padding: 10,
                      alignItems: "center",
                      gap: 5,
                      borderWidth: 1,
                      borderColor: found ? gold : "#1a332616",
                    }}
                  >
                    <Mineral name={spec.name} size={46} />
                    <Text
                      style={[s.label, { fontSize: 11.5, textAlign: "center" }]}
                      numberOfLines={1}
                    >
                      {spec.name}
                    </Text>
                    <Text
                      style={[
                        s.kicker,
                        { fontSize: 8.5, color: found ? pine : sienna },
                      ]}
                    >
                      {found ? "FOUND ✓" : spec.rarity.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <Text style={[s.small, { fontSize: 11, textAlign: "center" }]}>
            Leave No Trace: Collect photos and geology memories—leave rocks
            where you find them. Crafting never spends a discovery.
          </Text>
        </>
      )}

      {/* TAB 1: REGIONAL TROPHY CASE + SILHOUETTES + SPECIMEN DETAIL */}
      {tab === 1 &&
        (inspectRock ? (
          <>
            <Pressable
              accessibilityRole="button"
              onPress={() => setInspectRock(null)}
              style={{ minHeight: 38, justifyContent: "center" }}
            >
              <Text style={[s.label, { color: sienna }]}>
                ← Back to Trophy Case
              </Text>
            </Pressable>
            {inspectRock.photo_path ? (
              <Image
                source={{ uri: inspectRock.photo_path }}
                style={{ width: "100%", height: 220, borderRadius: 16 }}
              />
            ) : (
              <View
                style={[
                  s.box,
                  { alignItems: "center", paddingVertical: 22 },
                ]}
              >
                <Mineral name={inspectRock.rock_name} size={96} />
              </View>
            )}
            <View style={s.between}>
              <Text style={s.title}>{inspectRock.rock_name}</Text>
              <Text style={[s.kicker, { color: sienna }]}>
                {inspectRock.rarity.toUpperCase()}
              </Text>
            </View>
            <Text style={s.small}>
              {[
                inspectRock.category,
                inspectRock.geology_unit,
                inspectRock.geology_age,
                inspectRock.fuzzed_zone,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
            <RewardCard
              key={inspectRock.id}
              id={inspectRock.id}
              visit={() => p.navigate?.("Castle")}
            />
            {!!inspectRock.geology_note && (
              <Text style={s.small}>{inspectRock.geology_note}</Text>
            )}

            <Button
              name="Share 4:5 Rock Card"
              icon={<Share2 size={17} color={pine} />}
              color={gold}
              on={() => setSharingCardRock(inspectRock)}
            />

            <View style={s.box}>
              <Text style={s.label}>Field Notes</Text>
              <TextInput
                value={editNotes}
                onChangeText={setEditNotes}
                placeholder="Add notes on where you spotted it..."
                placeholderTextColor="#616d64"
                multiline
                style={[s.label, { minHeight: 54 }]}
              />
              <Button
                name="Save Notes"
                color={pine}
                on={() => {
                  void updateRockNotes(inspectRock.id, editNotes).then(() =>
                    refreshAll(),
                  );
                }}
              />
            </View>

            <View style={s.row}>
              <Button
                name="Send in Campfire"
                icon={<Send size={16} color={pine} />}
                color={cream}
                style={{
                  flex: 1,
                  borderWidth: 1,
                  borderColor: "#1a33262e",
                }}
                on={() => setShareOpen((v) => !v)}
              />
              <Button
                name="Delete"
                icon={<Trash2 size={16} color={cream} />}
                color={sienna}
                on={() => {
                  void deleteRockSpecimen(inspectRock.id).then(() => {
                    setInspectRock(null);
                    void refreshAll();
                  });
                }}
              />
            </View>

            {shareOpen && (
              <View style={[s.box, { gap: 9 }]}>
                <Text style={s.label}>Share Specimen Card</Text>
                <Button
                  name={
                    publicLinkBusy
                      ? "Creating Public Link..."
                      : "Copy / Share Public Web Link"
                  }
                  icon={<Share2 size={15} color={pine} />}
                  color={gold}
                  disabled={publicLinkBusy}
                  on={() => void handleSharePublicRockLink(inspectRock)}
                />
                <Text style={[s.small, { fontSize: 11 }]}>
                  Shows your specimen photo & geology notes — exact GPS spot
                  stays 100% private.
                </Text>
                <View style={s.line} />
                <Text style={s.kicker}>OR SEND IN CAMPFIRE CHAT</Text>
                {!acceptedFriends.length ? (
                  <View style={{ gap: 8 }}>
                    <Text style={s.small}>
                      Connect with a hiking buddy in Campfire to send specimen
                      cards directly in chat.
                    </Text>
                    <Button
                      name="Open Campfire Friends"
                      color={pine}
                      on={() => p.navigate?.("Campfire")}
                    />
                  </View>
                ) : (
                  acceptedFriends.map((f) => (
                    <Button
                      key={f.id}
                      name={`Send to ${f.other_profile.display_name}`}
                      color={pine}
                      on={() =>
                        void handleShareRockDm(
                          f.other_profile.id,
                          f.other_profile.display_name,
                        )
                      }
                    />
                  ))
                )}
                {!!shareNote && (
                  <Text style={[s.small, { color: pine }]}>{shareNote}</Text>
                )}
              </View>
            )}
          </>
        ) : (
          <>
            <View style={s.between}>
              <View>
                <Text style={s.kicker}>
                  {activeCatalog.label.toUpperCase()} ATLAS
                </Text>
                <Text style={s.title}>Trophy Case</Text>
              </View>
              <View
                style={{
                  backgroundColor: pine,
                  borderRadius: 16,
                  paddingHorizontal: 11,
                  paddingVertical: 6,
                }}
              >
                <Text style={{ fontFamily: mono, fontSize: 11.5, color: gold }}>
                  {activeDiscoveredCount}/{activeCatalog.specimens.length} FOUND
                </Text>
              </View>
            </View>

            {/* List | My Finds Map Segmented Toggle (4a) */}
            <View
              style={{
                flexDirection: "row",
                backgroundColor: "#e8e3d6",
                borderRadius: 16,
                padding: 4,
                gap: 4,
              }}
            >
              {(
                [
                  ["list", "Specimen List", List],
                  ["map", `My Finds Map (${pinnedRocks.length})`, MapIcon],
                ] as const
              ).map(([key, lbl, Icon]) => {
                const on = trophyView === key;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={lbl}
                    onPress={() => {
                      playSfx("tap");
                      setTrophyView(key);
                    }}
                    style={{
                      flex: 1,
                      minHeight: 38,
                      borderRadius: 13,
                      backgroundColor: on ? pine : "transparent",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                    }}
                  >
                    <Icon size={14} color={on ? gold : pine} />
                    <Text
                      style={{
                        fontFamily: ui,
                        fontSize: 12.5,
                        color: on ? cream : pine,
                      }}
                    >
                      {lbl}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {trophyView === "map" ? (
              <View style={{ gap: 12 }}>
                <View
                  style={{
                    height: 320,
                    borderRadius: 18,
                    overflow: "hidden",
                    borderWidth: 1.5,
                    borderColor: "#1a332626",
                  }}
                >
                  <Topo
                    rockPins={pinnedRocks}
                    onSelectRockPin={(id) => {
                      playSfx("tap");
                      setSelectedMapRockId(id);
                    }}
                    interactive
                    full={false}
                    showUserLocation={false}
                  />
                  <View
                    style={{
                      position: "absolute",
                      top: 10,
                      left: 10,
                      backgroundColor: "#142a1fe8",
                      borderRadius: 14,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <MapPin size={12} color={gold} />
                    <Text style={{ fontFamily: ui, fontSize: 10.5, color: cream }}>
                      Private Discovery Map · Visible Only to You
                    </Text>
                  </View>
                </View>

                {selectedMapRock ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      playSfx("tap");
                      setInspectRock(selectedMapRock);
                      setEditNotes(selectedMapRock.notes ?? "");
                      setShareOpen(false);
                    }}
                    style={[
                      s.box,
                      s.row,
                      {
                        borderColor: gold,
                        borderWidth: 1.5,
                        gap: 12,
                      },
                    ]}
                  >
                    <Mineral
                      name={selectedMapRock.rock_name}
                      size={56}
                      photoUri={selectedMapRock.photo_path ?? undefined}
                    />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={[s.kicker, { fontSize: 9.5 }]}>
                        {(selectedMapRock.rarity || "COMMON").toUpperCase()} ·
                        EXACT PIN SAVED
                      </Text>
                      <Text style={s.label}>{selectedMapRock.rock_name}</Text>
                      <Text style={s.small} numberOfLines={1}>
                        {selectedMapRock.geology_unit ||
                          selectedMapRock.fuzzed_zone ||
                          "Field discovery"}{" "}
                        ·{" "}
                        {new Date(
                          selectedMapRock.observed_at,
                        ).toLocaleDateString()}
                      </Text>
                      <Text
                        style={[s.small, { color: sienna, fontSize: 11.5 }]}
                      >
                        Tap to inspect & share →
                      </Text>
                    </View>
                  </Pressable>
                ) : (
                  <View style={s.box}>
                    <Text style={s.label}>No Geotagged Finds Yet</Text>
                    <Text style={s.small}>
                      Scan any rock on the trail with iPhone GPS enabled to pin
                      its exact location privately on your personal Topo map.
                      Friends and public links never see your secret spots.
                    </Text>
                    <Button
                      name="Open Rock Scanner"
                      icon={<Camera size={16} color={pine} />}
                      color={gold}
                      on={() => setTab(0)}
                    />
                  </View>
                )}
              </View>
            ) : (
              <>
                <Text style={s.small}>
                  Unlock every local specimen in {activeCatalog.label} by
                  scanning rocks on the trail.
                </Text>

                {/* Regional Locked Silhouette -> Unlocked Gold Card Grid */}
                <View
                  style={[s.row, { flexWrap: "wrap", alignItems: "stretch" }]}
                >
                  {activeCatalog.specimens.map((spec) => {
                    const matched = rocks.find((r) =>
                      matchesFieldSpecimen(r.rock_name, spec),
                    );
                    return (
                      <Pressable
                        key={spec.name}
                        accessibilityRole="button"
                        onPress={() => {
                          playSfx("tap");
                          if (matched) {
                            setInspectRock(matched);
                            setEditNotes(matched.notes ?? "");
                            setShareOpen(false);
                          } else {
                            setScanHint(spec.name);
                            setTab(0);
                          }
                        }}
                        style={[
                          s.box,
                          {
                            flexBasis: "47%",
                            flexGrow: 1,
                            maxWidth: "48.6%",
                            backgroundColor: matched ? "#fffdf6" : "#f2ede2",
                            borderColor: matched ? gold : "#1a33261a",
                            borderWidth: matched ? 2 : 1,
                            gap: 6,
                          },
                        ]}
                      >
                        <View style={s.between}>
                          <View style={{ opacity: matched ? 1 : 0.34 }}>
                            <Mineral
                              name={spec.name}
                              size={46}
                              photoUri={matched?.photo_path ?? undefined}
                            />
                          </View>
                          {matched ? (
                            <View
                              style={{
                                width: 24,
                                height: 24,
                                borderRadius: 12,
                                backgroundColor: gold,
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <Check size={14} color={pine} strokeWidth={3} />
                            </View>
                          ) : (
                            <Lock size={15} color="#7c877c" />
                          )}
                        </View>
                        <Text
                          style={[
                            s.label,
                            { color: matched ? pine : "#5a665a", fontSize: 13 },
                          ]}
                          numberOfLines={1}
                        >
                          {spec.name}
                        </Text>
                        <Text
                          style={[s.small, { fontSize: 10.5 }]}
                          numberOfLines={1}
                        >
                          {matched
                            ? "Tap to inspect & share"
                            : `Scan to unlock · ${spec.rarity}`}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={s.line} />
                <Text style={s.sub}>Your Logged Finds ({rocks.length})</Text>
                {!rocks.length ? (
                  <View style={s.box}>
                    <Text style={s.label}>Start Your Collection Today</Text>
                    <Text style={s.small}>
                      Scan any rock on your next walk—or test the scanner right
                      now on a pebble outside—to earn your first 4:5 Rock
                      Discovery Card.
                    </Text>
                    <View style={s.row}>
                      <Button
                        name="Open Scanner"
                        icon={<Camera size={16} color={pine} />}
                        color={gold}
                        style={{ flex: 1 }}
                        on={() => setTab(0)}
                      />
                      <Button
                        name="Find a Trail"
                        icon={<Compass size={16} color={cream} />}
                        style={{ flex: 1 }}
                        on={() => p.navigate?.("Trailhead")}
                      />
                    </View>
                  </View>
                ) : (
                  <View
                    style={[s.row, { flexWrap: "wrap", alignItems: "stretch" }]}
                  >
                    {rocks.map((item) => (
                      <Sample
                        key={item.id}
                        item={item}
                        onPress={() => {
                          playSfx("tap");
                          setInspectRock(item);
                          setEditNotes(item.notes ?? "");
                          setShareOpen(false);
                        }}
                      />
                    ))}
                  </View>
                )}
              </>
            )}
          </>
        ))}

      {/* TAB 2: ALL REAL PARKS FIELD GUIDE WITH COLLECTED BADGES & 1-TAP SCAN */}
      {tab === 2 && (
        <>
          <Text style={s.kicker}>
            {parkGeologyCatalogs.length}-PARK GEOLOGY ATLAS
          </Text>
          <Text style={s.title}>Regional Field Guide</Text>
          <Text style={s.small}>
            Real rocks and minerals found across Trailclaim's California and
            Ohio parks.
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 7, paddingVertical: 2 }}
          >
            {parkGeologyCatalogs.map((cat) => {
              const on = cat.parkId === guideParkId;
              return (
                <Pressable
                  key={cat.parkId}
                  accessibilityRole="button"
                  onPress={() => {
                    playSfx("tap");
                    setGuideParkId(cat.parkId);
                  }}
                  style={{
                    backgroundColor: on ? pine : "#e8e3d6",
                    borderRadius: 20,
                    paddingHorizontal: 13,
                    minHeight: 38,
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: on ? gold : "#1a33261a",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: ui,
                      fontSize: 12,
                      color: on ? cream : pine,
                    }}
                  >
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Per-Park Rock Collection Mastery Bar (4a) */}
          {(() => {
            const totalSpecs = Math.max(1, guideCatalog.specimens.length);
            const pct = Math.round((guideDiscoveredCount / totalSpecs) * 100);
            const mastered = guideDiscoveredCount >= totalSpecs;
            return (
              <View
                style={[
                  s.box,
                  {
                    backgroundColor: mastered ? "#142a1f" : "#fffcf5",
                    borderColor: mastered ? gold : "#1a332620",
                    gap: 8,
                  },
                ]}
              >
                <View style={s.between}>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        s.kicker,
                        { color: mastered ? gold : sienna, fontSize: 9.5 },
                      ]}
                    >
                      PARK ROCK MASTERY
                    </Text>
                    <Text
                      style={[
                        s.label,
                        { color: mastered ? cream : pine, fontSize: 14 },
                      ]}
                    >
                      {guideDiscoveredCount} / {totalSpecs} specimens found in{" "}
                      {guideCatalog.label}
                    </Text>
                  </View>
                  <View
                    style={{
                      backgroundColor: mastered ? gold : pine,
                      borderRadius: 12,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: mono,
                        fontSize: 11.5,
                        color: mastered ? pine : gold,
                      }}
                    >
                      {mastered ? "MASTER ★" : `${pct}%`}
                    </Text>
                  </View>
                </View>
                <View
                  style={{
                    height: 7,
                    borderRadius: 6,
                    backgroundColor: mastered ? "#ffffff24" : "#e8e3d6",
                    overflow: "hidden",
                  }}
                >
                  <View
                    style={{
                      height: "100%",
                      width: `${Math.min(100, pct)}%`,
                      backgroundColor: gold,
                      borderRadius: 6,
                    }}
                  />
                </View>
                <Text
                  style={[
                    s.small,
                    { color: mastered ? "#d5e4d6" : pine, fontSize: 11.5 },
                  ]}
                >
                  Formation: {guideCatalog.formation}
                </Text>
              </View>
            );
          })()}

          {guideCatalog.specimens.map((m) => {
            const matched = rocks.find((r) =>
              matchesFieldSpecimen(r.rock_name, m),
            );
            return (
              <View
                key={m.name}
                style={[
                  s.box,
                  {
                    borderColor: matched ? gold : "#20351a15",
                    borderWidth: matched ? 1.5 : 1,
                    gap: 10,
                  },
                ]}
              >
                <View style={[s.row, { alignItems: "flex-start" }]}>
                  <Mineral
                    name={m.name}
                    size={54}
                    photoUri={matched?.photo_path ?? undefined}
                  />
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={s.between}>
                      <Text style={[s.label, { flex: 1 }]}>{m.name}</Text>
                      <Text
                        style={[
                          s.kicker,
                          {
                            color: matched
                              ? pine
                              : m.rarity === "Rare" || m.rarity === "Super Rare"
                                ? sienna
                                : pine,
                          },
                        ]}
                      >
                        {matched ? "COLLECTED ✓" : m.rarity.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={s.small}>
                      {m.habit} · Hardness {m.hardness} · {m.age}
                    </Text>
                    <Text style={[s.small, { fontSize: 11.5, color: pine }]}>
                      Spot it: {m.where}
                    </Text>
                  </View>
                </View>

                <View style={s.between}>
                  <Text style={[s.small, { fontSize: 11 }]}>
                    Luster: {m.luster}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      playSfx("tap");
                      if (matched) {
                        setInspectRock(matched);
                        setEditNotes(matched.notes ?? "");
                        setTab(1);
                      } else {
                        setScanHint(m.name);
                        setTab(0);
                      }
                    }}
                    style={{
                      backgroundColor: matched ? "#f0e7d4" : gold,
                      borderRadius: 16,
                      paddingHorizontal: 13,
                      minHeight: 36,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <Camera size={13} color={pine} />
                    <Text style={[s.label, { fontSize: 12 }]}>
                      {matched ? "View Find" : "Scan This"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </>
      )}
    </Hub>
  );
}
