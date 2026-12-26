import { useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  TextInput,
  Platform,
} from "react-native";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import Camera from "lucide-react-native/icons/camera";
import ImageIcon from "lucide-react-native/icons/image";
import Sparkles from "lucide-react-native/icons/sparkles";
import Send from "lucide-react-native/icons/send";
import Trash2 from "lucide-react-native/icons/trash-2";
import WifiOff from "lucide-react-native/icons/wifi-off";

import { Hub, Props, Segments, stamp } from "../components/Hub";
import { s, Button, Mineral } from "../components/Field";
import { pine, gold, cream, sienna } from "../theme/tokens";
import { useTrailclaimStore } from "../data/Journal";
import { useAuth } from "../services/supabase/AuthContext";
import { regional } from "../data/minerals";

const GUIDE_REGIONS = ["San Gabriel Alpine", "LA Foothills", "Cuyahoga Valley"] as const;
import {
  deleteRockSpecimen,
  enqueueOfflineRockScan,
  identifyRockWithAi,
  listOfflineRockQueue,
  saveRockSpecimen,
  sendDirectMessage,
  updateRockNotes,
  type RockIdentifyResponse,
} from "../services/supabase/dataService";
import type { OfflineRockQueueItem, RockSpecimen } from "../types/schema";
import { playSfx } from "../services/audio/soundscape";

export const lock =
  "Real Rock Collection · Kept Forever · Strictly Separate from Castle Game Inventory";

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
          borderColor: item.rarity === "Rare" ? gold : "#20351a18",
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
            { color: item.rarity === "Rare" ? sienna : pine },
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
  const { user, profile, syncNow, syncing, refreshQueue } = useAuth();
  const { rocks, friendships, refreshAll } = useTrailclaimStore();
  const [tab, setTab] = useState(0);
  const [guideRegion, setGuideRegion] = useState(0);

  // Scanner & Field Card Reveal state
  const [busy, setBusy] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [gpsCoord, setGpsCoord] = useState<[number, number] | null>(null);
  const [reveal, setReveal] = useState<RockIdentifyResponse | null>(null);
  const [scanMsg, setScanMsg] = useState("");
  const [offlineQueue, setOfflineQueue] = useState<OfflineRockQueueItem[]>([]);

  // Rock Detail modal / drawer state
  const [inspectRock, setInspectRock] = useState<RockSpecimen | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [shareNote, setShareNote] = useState("");

  const acceptedFriends = friendships.filter((f) => f.status === "accepted");

  async function reloadQueue() {
    setOfflineQueue(await listOfflineRockQueue());
  }

  useEffect(() => {
    void reloadQueue();
  }, [rocks.length]);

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
        ? await ImagePicker.launchCameraAsync({ quality: 0.65, base64: true })
        : await ImagePicker.launchImageLibraryAsync({
            quality: 0.65,
            base64: true,
          });
    if (picked.canceled || !picked.assets?.[0]) return;

    const asset = picked.assets[0];
    setPhotoUri(asset.uri);
    setBusy(true);
    try {
      const coord = await getGps();
      setGpsCoord(coord);

      const aiRes = asset.base64
        ? await identifyRockWithAi({
            photoBase64: asset.base64,
            lat: coord ? coord[1] : null,
            lng: coord ? coord[0] : null,
          })
        : { error: "Could not read photo data." };

      if (aiRes.error || !aiRes.rock_name) {
        await enqueueOfflineRockScan({
          localId: `rock-${Date.now()}`,
          photoUri: asset.uri,
          photoBase64: asset.base64 ?? undefined,
          lat: coord ? coord[1] : null,
          lng: coord ? coord[0] : null,
          trailId: null,
          expectedRocks: [],
          capturedAt: Date.now(),
        });
        await Promise.all([reloadQueue(), refreshQueue()]);
        setScanMsg(
          aiRes.error === "GEMINI_API_KEY_NOT_SET"
            ? "Photo saved to your queue! Add GEMINI_API_KEY to Supabase Edge Function secrets and tap Retry Sync to auto-identify."
            : "Offline — photo saved safely and will auto-identify once back in service.",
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

  async function confirmSaveRock(chosenName?: string) {
    if (!user || !reveal) return;
    setBusy(true);
    try {
      const finalName = chosenName || reveal.rock_name || "Unknown Rock";
      const saved = await saveRockSpecimen({
        userId: user.id,
        trailId: null,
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
        setScanMsg(`Saved ${finalName} to your Real Rock Collection!`);
        await refreshAll();
        setTab(1);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleShareRock(friendId: string, friendName: string) {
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

  return (
    <Hub
      {...p}
      kind="Rocks"
      tabs={["Scanner", `Collection (${rocks.length})`, "Field Guide"]}
      index={tab}
      change={(i) => {
        playSfx("tap");
        setInspectRock(null);
        setTab(i);
      }}
    >
      {tab === 0 && (
        <>
          <Text style={s.kicker}>GEOLOGY-GROUNDED AI SCANNER</Text>
          <Text style={s.title}>Identify Trail Rocks</Text>
          <Text style={s.small}>
            Snap a close-up photo in good light. We combine your photo with real
            USGS Macrostrat bedrock data under your boots—or queue offline with
            zero signal.
          </Text>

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
              icon={<ImageIcon size={17} color={pine} />}
              color={cream}
              disabled={busy}
              style={{ flex: 1, borderWidth: 1, borderColor: "#1a33262e" }}
              on={() => void scanPhoto("library")}
            />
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
                <Image
                  source={{ uri: photoUri }}
                  style={{ width: "100%", height: 190, borderRadius: 14 }}
                />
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

              {/* Honest <80% confidence tie-breaker */}
              {(reveal.confidence ?? 100) < 80 && reveal.second_guess && (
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
                name={busy ? "Saving..." : `Save ${reveal.rock_name} to Collection`}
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
                  disabled={syncing}
                  onPress={() =>
                    void syncNow().then(() => Promise.all([reloadQueue(), refreshAll()]))
                  }
                >
                  <Text style={[s.small, { color: sienna }]}>
                    {syncing ? "Syncing..." : "Retry Sync"}
                  </Text>
                </Pressable>
              </View>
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
                </View>
              ))}
            </View>
          )}

          <Text style={s.small}>
            Leave No Trace: Collect photos and geology memories—leave rocks
            where you find them.
          </Text>
          <Text style={[s.small, { color: pine }]}>{lock}</Text>
        </>
      )}

      {tab === 1 &&
        (inspectRock ? (
          /* ROCK DETAIL VIEW */
          <>
            <Pressable onPress={() => setInspectRock(null)}>
              <Text style={[s.label, { color: sienna }]}>
                ← Back to Collection
              </Text>
            </Pressable>
            {inspectRock.photo_path && (
              <Image
                source={{ uri: inspectRock.photo_path }}
                style={{ width: "100%", height: 220, borderRadius: 16 }}
              />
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
            {!!inspectRock.geology_note && (
              <Text style={s.small}>{inspectRock.geology_note}</Text>
            )}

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
                color={gold}
                on={() => {
                  void updateRockNotes(inspectRock.id, editNotes).then(() =>
                    refreshAll(),
                  );
                }}
              />
            </View>

            <View style={s.row}>
              <Button
                name="Send to Friend"
                icon={<Send size={16} color={cream} />}
                style={{ flex: 1 }}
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
              <View style={s.box}>
                <Text style={s.label}>Share Specimen Card in Chat</Text>
                {!acceptedFriends.length ? (
                  <Text style={s.small}>
                    Add friends in Campfire first to share rock finds directly!
                  </Text>
                ) : (
                  acceptedFriends.map((f) => (
                    <Button
                      key={f.id}
                      name={`Send to ${f.other_profile.display_name}`}
                      color={gold}
                      on={() =>
                        void handleShareRock(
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
          /* REAL ROCK TROPHY CASE */
          <>
            <Text style={s.title}>Real Rock Collection</Text>
            <Text style={s.small}>{lock}</Text>
            {!rocks.length ? (
              <View style={s.box}>
                <Text style={s.label}>Your Trophy Case is Empty</Text>
                <Text style={s.small}>
                  Use the Scanner tab or tap Scan Rock during any hike to start
                  building your permanent geology collection.
                </Text>
                <Button
                  name="Open Rock Scanner"
                  color={gold}
                  on={() => setTab(0)}
                />
              </View>
            ) : (
              <View style={[s.row, { flexWrap: "wrap", alignItems: "stretch" }]}>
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
        ))}

      {tab === 2 && (
        /* REGIONAL FIELD GUIDE (EDUCATIONAL REFERENCE — ZERO FAKE SIGHTINGS) */
        <>
          <Text style={s.title}>Regional Field Guide</Text>
          <Text style={s.small}>
            Common rocks and minerals found across Trailclaim's pilot bedrock
            formations.
          </Text>
          <Segments
            labels={GUIDE_REGIONS}
            selected={guideRegion}
            on={setGuideRegion}
          />
          {regional(guideRegion).map((m) => (
            <View key={m.name} style={[s.box, s.row]}>
              <Mineral name={m.name} size={52} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={s.between}>
                  <Text style={s.label}>{m.name}</Text>
                  <Text style={[s.kicker, { color: pine }]}>
                    {m.rarity.toUpperCase()}
                  </Text>
                </View>
                <Text style={s.small}>
                  {m.habit} · {m.where}
                </Text>
              </View>
            </View>
          ))}
        </>
      )}
    </Hub>
  );
}
