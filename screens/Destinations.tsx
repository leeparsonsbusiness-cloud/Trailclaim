import { useEffect, useMemo, useState } from "react";
import { View, Text, Pressable, TextInput } from "react-native";
import * as ImagePicker from "expo-image-picker";
import Signpost from "lucide-react-native/icons/signpost";
import Flame from "lucide-react-native/icons/flame";
import Gem from "lucide-react-native/icons/gem";
import Flag from "lucide-react-native/icons/flag";
import Castle from "lucide-react-native/icons/castle";
import UserRound from "lucide-react-native/icons/user-round";
import Settings from "lucide-react-native/icons/settings";
import Share2 from "lucide-react-native/icons/share-2";
import Crown from "lucide-react-native/icons/crown";
import Volume2 from "lucide-react-native/icons/volume-2";
import VolumeX from "lucide-react-native/icons/volume-x";
import Trash2 from "lucide-react-native/icons/trash-2";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import Check from "lucide-react-native/icons/check";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import X from "lucide-react-native/icons/x";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { Castle as KingdomScreen } from "../stronghold/Castle";
import { castleEnabled } from "../stronghold/api";
import { RocksScreen, Sample, lock } from "./Rocks";
import { CampfireHubScreen } from "./Campfire";
import { Hub, Meter, Avatar, Props, Seal, HeaderImage, stamp } from "../components/Hub";
import { s, Stats, Back, Button, formatDifficulty } from "../components/Field";
import { Topo, type TerritoryTrackItem } from "../components/Topo";
import { TrailheadKioskScreen } from "./Trailhead";
import { LegalModal } from "./LegalModal";
import { useTrailclaimStore } from "../data/Journal";
import { useAuth } from "../services/supabase/AuthContext";
import {
  deleteHike,
  fetchFriendsLeaderboard,
  renameHike,
  upsertPublicShare,
} from "../services/supabase/dataService";
import {
  buildProfileShareSlug,
  buildPublicShareUrl,
  shareOrCopyLink,
} from "../services/share/publicLinks";
import { elapsed } from "../data/hikes";
import { pine, gold, cream, sienna } from "../theme/tokens";
import type { HikeRecord, LeaderboardEntry } from "../types/schema";
import { playSfx } from "../services/audio/soundscape";

function GoldenTerritory() {
  const { parks, activePark, chooseActivePark, parkClaimPercent, hikes } =
    useTrailclaimStore();

  const territoryTracks = useMemo<TerritoryTrackItem[]>(
    () =>
      hikes
        .filter((h) => h.track_coords.length >= 2)
        .map((h) => ({
          id: h.id,
          coords: h.track_coords,
          verified: h.gps_verified,
        })),
    [hikes],
  );

  return (
    <>
      <View style={s.between}>
        <Text style={s.sub}>Golden Territory Map</Text>
        <Text style={s.small}>{territoryTracks.length} gold routes</Text>
      </View>

      <View
        style={{
          height: 200,
          borderRadius: 18,
          overflow: "hidden",
          borderWidth: 1,
          borderColor: "#1a332620",
        }}
      >
        <Topo
          interactive={false}
          showUserLocation={false}
          territoryTracks={territoryTracks}
        />
        {!territoryTracks.length && (
          <View
            style={{
              position: "absolute",
              bottom: 10,
              left: 10,
              right: 10,
              backgroundColor: "#f5f0e6eb",
              borderRadius: 12,
              padding: 8,
            }}
          >
            <Text style={[s.small, { color: pine }]}>
              Your real hikes & personal walks will glow Claim Gold right here.
            </Text>
          </View>
        )}
      </View>

      {parks.map((a) => {
        const pct = parkClaimPercent(a.park_id);
        return (
          <Pressable
            key={a.park_id}
            accessibilityRole="button"
            onPress={() => {
              playSfx("tap");
              chooseActivePark(a.park_id);
            }}
            style={{ gap: 6, paddingVertical: 4 }}
          >
            <View style={s.between}>
              <Text style={[s.label, { flex: 1 }]}>
                {a.park_id === activePark.park_id ? "● " : ""}
                {a.name}
              </Text>
              <Text style={s.stat}>{pct}%</Text>
            </View>
            <Meter value={pct} />
          </Pressable>
        );
      })}
      <Text style={s.small}>
        Tap a park to pin it on Home. Park Crown % tracks each park's Signature
        10 trails (+10% per verified claim).
      </Text>
    </>
  );
}

function ProfileScreen(p: Props) {
  const {
    user,
    profile,
    updateProfile,
    uploadAvatar,
    deleteAccount,
    signOut,
    pendingHikes,
    pendingRocks,
    syncing,
    lastSyncNote,
    syncNow,
  } = useAuth();
  const {
    hikes,
    rocks,
    savedTrailIds,
    friendships,
    activePark,
    parkClaimPercent,
    claimedTrailIds,
    livingBiome,
    refreshAll,
  } = useTrailclaimStore();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [shareProfileBusy, setShareProfileBusy] = useState(false);
  const [shareProfileNote, setShareProfileNote] = useState("");
  const [checklistDismissed, setChecklistDismissed] = useState(false);

  useEffect(() => {
    void AsyncStorage.getItem("trailclaim:starter_dismissed:v1")
      .then((v) => {
        if (v === "1") setChecklistDismissed(true);
      })
      .catch(() => {});
  }, []);
  const [editName, setEditName] = useState(profile?.display_name ?? "");
  const [editHandle, setEditHandle] = useState(profile?.handle ?? "");
  const [savingProf, setSavingProf] = useState(false);
  const [profMsg, setProfMsg] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Hike Detail Modal / Inline Drawer
  const [inspectHike, setInspectHike] = useState<HikeRecord | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  useEffect(() => {
    if (profile) {
      setEditName(profile.display_name);
      setEditHandle(profile.handle ?? "");
    }
  }, [profile]);

  const totalMiles = useMemo(
    () => hikes.reduce((sum, h) => sum + h.distance_mi, 0),
    [hikes],
  );

  const totalGainFt = useMemo(
    () => hikes.reduce((sum, h) => sum + (h.elevation_gain_ft || 0), 0),
    [hikes],
  );

  async function handleSharePublicProfile() {
    if (!user || shareProfileBusy) return;
    playSfx("tap");
    setShareProfileBusy(true);
    setShareProfileNote("");
    const slug = buildProfileShareSlug(profile?.handle, user.id);
    const saved = await upsertPublicShare({
      slug,
      kind: "profile",
      ownerId: user.id,
      payload: {
        display_name:
          profile?.display_name ||
          (user.user_metadata?.display_name as string | undefined) ||
          "Trailclaim Hiker",
        handle: profile?.handle || null,
        avatar_url: profile?.avatar_url || null,
        home_biome: livingBiome.name,
        active_park: activePark.name,
        claimed_trails: claimedTrailIds.length,
        total_hikes: hikes.length,
        total_miles: Number(totalMiles.toFixed(1)),
        total_gain_ft: Math.round(totalGainFt),
        rock_count: rocks.length,
        top_rocks: rocks.slice(0, 4).map((r) => ({
          rock_name: r.rock_name,
          rarity: r.rarity || "Common",
          geology_unit: r.geology_unit || null,
          photo_path: r.photo_path || null,
        })),
      },
    });
    setShareProfileBusy(false);
    if (saved.error) {
      setShareProfileNote(saved.error);
      return;
    }
    const url = buildPublicShareUrl(slug);
    const out = await shareOrCopyLink({
      title: `${profile?.display_name || "Trailclaim Hiker"} on Trailclaim`,
      message: `Check out my Trailclaim hiking territory & rock collection`,
      url,
    });
    setShareProfileNote(
      out.status === "copied"
        ? "Public profile link copied! Anyone can view without logging in."
        : out.status === "shared"
          ? "Public profile link shared!"
          : `Public profile link: ${out.url}`,
    );
  }

  async function pickAvatar() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const picked = await ImagePicker.launchImageLibraryAsync({ quality: 0.6 });
    if (picked.canceled || !picked.assets?.[0]) return;
    setProfMsg("Uploading photo...");
    const res = await uploadAvatar(picked.assets[0].uri);
    setProfMsg(res.error ? res.error : "Profile photo updated!");
  }

  async function saveProfileEdits() {
    setSavingProf(true);
    setProfMsg("");
    const res = await updateProfile({
      display_name: editName.trim() || "Trailclaim Hiker",
      handle: editHandle.trim(),
    });
    setSavingProf(false);
    setProfMsg(res.error ? res.error : "Saved!");
  }

  const notifPrefs = profile?.notif_prefs ?? {
    messages: true,
    friends: true,
    events: true,
  };
  const audioOn = profile?.audio_enabled ?? true;
  const pendingTotal = pendingHikes + pendingRocks;

  return (
    <Hub
      {...p}
      kind="Profile"
      action={
        <View style={[s.row, { gap: 8 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share Public Profile"
            disabled={shareProfileBusy}
            onPress={() => void handleSharePublicProfile()}
            style={{
              backgroundColor: gold,
              paddingHorizontal: 12,
              minHeight: 40,
              borderRadius: 22,
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              opacity: shareProfileBusy ? 0.6 : 1,
            }}
          >
            <Share2 color={pine} size={16} />
            <Text style={[s.label, { fontSize: 12 }]}>Share</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => {
              playSfx("tap");
              setSettingsOpen((v) => !v);
            }}
            style={{ backgroundColor: pine, padding: 10, borderRadius: 22 }}
          >
            <Settings color={cream} size={20} />
          </Pressable>
        </View>
      }
    >
      {!!shareProfileNote && (
        <View
          style={[
            s.box,
            {
              backgroundColor: "#fff8e8",
              borderColor: gold,
              paddingVertical: 10,
            },
          ]}
        >
          <Text style={[s.small, { color: pine }]}>{shareProfileNote}</Text>
        </View>
      )}
      <View style={[s.row, { gap: 14 }]}>
        <Pressable onPress={() => void pickAvatar()}>
          <Avatar
            name={profile?.display_name || "TC"}
            uri={profile?.avatar_url}
            size={58}
          />
        </Pressable>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.title}>
            {profile?.display_name || user?.user_metadata?.display_name || "Loading..."}
          </Text>
          <Text style={s.small}>
            {profile?.handle
              ? `@${profile.handle} · Tap photo to change`
              : "Syncing your profile..."}
          </Text>
        </View>
      </View>

      <View style={s.between}>
        <Seal text={user ? "Cloud Account Active" : "Offline"} />
        <Text style={s.small}>
          {pendingTotal > 0 ? `${pendingTotal} waiting to sync` : "Synced"}
        </Text>
      </View>

      {settingsOpen && (
        <View style={[s.box, { gap: 12 }]}>
          <Text style={s.sub}>Account & Preferences</Text>
          <TextInput
            value={editName}
            onChangeText={setEditName}
            placeholder="Display name"
            placeholderTextColor="#616d64"
            style={[s.box, s.label, { padding: 11 }]}
          />
          <TextInput
            value={editHandle}
            onChangeText={setEditHandle}
            placeholder="@handle"
            placeholderTextColor="#616d64"
            autoCapitalize="none"
            style={[s.box, s.label, { padding: 11 }]}
          />
          <Button
            name={savingProf ? "Saving..." : "Save Profile"}
            color={gold}
            disabled={savingProf}
            on={() => void saveProfileEdits()}
          />
          {!!profMsg && <Text style={[s.small, { color: pine }]}>{profMsg}</Text>}

          <View style={s.line} />

          {/* Audio & SFX Toggle */}
          <Pressable
            onPress={() => void updateProfile({ audio_enabled: !audioOn })}
            style={s.between}
          >
            <View style={s.row}>
              {audioOn ? (
                <Volume2 size={18} color={pine} />
              ) : (
                <VolumeX size={18} color={sienna} />
              )}
              <Text style={s.label}>Biome Soundscapes & SFX</Text>
            </View>
            <Text style={[s.kicker, { color: audioOn ? pine : sienna }]}>
              {audioOn ? "ON" : "MUTED"}
            </Text>
          </Pressable>

          {/* 3 Push Notification Toggles */}
          {(
            [
              ["messages", "Direct Message Alerts"],
              ["friends", "Friend Request Alerts"],
              ["events", "Campfire Events & Cheers"],
            ] as const
          ).map(([k, lbl]) => {
            const on = notifPrefs[k] !== false;
            return (
              <Pressable
                key={k}
                onPress={() =>
                  void updateProfile({
                    notif_prefs: { ...notifPrefs, [k]: !on },
                  })
                }
                style={s.between}
              >
                <Text style={s.label}>{lbl}</Text>
                <Text style={[s.kicker, { color: on ? pine : sienna }]}>
                  {on ? "ON" : "OFF"}
                </Text>
              </Pressable>
            );
          })}

          {/* Park Pulse Community Highlights Opt-In Toggle */}
          <Pressable
            accessibilityRole="switch"
            onPress={() =>
              void updateProfile({
                public_highlights: profile?.public_highlights === false,
              })
            }
            style={[s.between, { minHeight: 36 }]}
          >
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={s.label}>Park Pulse Public Highlights</Text>
              <Text style={[s.small, { fontSize: 11 }]}>
                Share curated claims & rare rocks in your park's public feed
              </Text>
            </View>
            <Text
              style={[
                s.kicker,
                {
                  color: profile?.public_highlights === false ? sienna : pine,
                },
              ]}
            >
              {profile?.public_highlights === false ? "PRIVATE" : "ON"}
            </Text>
          </Pressable>

          <View style={s.line} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Privacy Policy and Trail Safety"
            onPress={() => {
              playSfx("tap");
              setLegalOpen(true);
            }}
            style={[s.between, { minHeight: 38 }]}
          >
            <View style={s.row}>
              <ShieldCheck size={17} color={pine} />
              <Text style={s.label}>Privacy Policy & Trail Safety</Text>
            </View>
            <ChevronRight size={16} color={pine} />
          </Pressable>

          <View style={s.line} />
          <View style={s.row}>
            <Button
              name={syncing ? "Syncing..." : "Sync Now"}
              color={gold}
              disabled={syncing}
              style={{ flex: 1 }}
              on={() => void syncNow()}
            />
            <Button
              name="Sign Out"
              color={cream}
              style={{ flex: 1, borderWidth: 1, borderColor: "#1a33262e" }}
              on={() => void signOut()}
            />
          </View>
          {!!lastSyncNote && <Text style={s.small}>{lastSyncNote}</Text>}

          {/* Apple-Required In-App Account Deletion */}
          {!confirmDelete ? (
            <Pressable
              onPress={() => setConfirmDelete(true)}
              style={{ alignSelf: "center", paddingTop: 4 }}
            >
              <Text style={[s.small, { color: sienna }]}>
                Delete Account & All Data
              </Text>
            </Pressable>
          ) : (
            <View style={[s.box, { borderColor: sienna, backgroundColor: "#fdf2ee" }]}>
              <Text style={[s.label, { color: sienna }]}>
                Permanently delete your account, hikes, and rock photos?
              </Text>
              <View style={s.row}>
                <Button
                  name="Cancel"
                  color={cream}
                  style={{ flex: 1 }}
                  on={() => setConfirmDelete(false)}
                />
                <Button
                  name="Confirm Delete"
                  color={sienna}
                  style={{ flex: 1 }}
                  on={() => void deleteAccount()}
                />
              </View>
            </View>
          )}
        </View>
      )}

      <LegalModal visible={legalOpen} onClose={() => setLegalOpen(false)} />

      <Text style={s.small}>
        {activePark.name} · Living Biome: {livingBiome.name}
      </Text>

      {/* Dismissible First-Week Starter Checklist (1a) */}
      {(() => {
        const step1 = savedTrailIds.length > 0 || hikes.length > 0;
        const step2 = rocks.length > 0;
        const step3 = friendships.length > 0;
        const doneCount = [step1, step2, step3].filter(Boolean).length;
        if (checklistDismissed || doneCount === 3) return null;
        return (
          <View
            style={[
              s.box,
              {
                borderColor: gold,
                borderWidth: 1.5,
                backgroundColor: "#fffdf6",
                gap: 9,
              },
            ]}
          >
            <View style={s.between}>
              <View>
                <Text style={s.kicker}>FIRST-WEEK TRAIL CHECKLIST</Text>
                <Text style={s.label}>
                  {doneCount} of 3 complete — unlock your territory
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss checklist"
                onPress={() => {
                  setChecklistDismissed(true);
                  void AsyncStorage.setItem("trailclaim:starter_dismissed:v1", "1");
                }}
                style={{
                  width: 32,
                  height: 32,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={16} color="#6d786d" />
              </Pressable>
            </View>
            {[
              {
                done: step1,
                label: "Bookmark or preview a weekend trail",
                cta: "Trails",
                target: "Trailhead",
              },
              {
                done: step2,
                label: "Test AI Rock Scanner on any stone",
                cta: "Scan",
                target: "Rocks",
              },
              {
                done: step3,
                label: "Add or invite 1 hiking buddy",
                cta: "Campfire",
                target: "Campfire",
              },
            ].map((row) => (
              <Pressable
                key={row.label}
                accessibilityRole="button"
                onPress={() => {
                  playSfx("tap");
                  p.navigate?.(row.target);
                }}
                style={[
                  s.between,
                  {
                    paddingVertical: 6,
                    borderTopWidth: 1,
                    borderColor: "#1a332612",
                  },
                ]}
              >
                <View style={[s.row, { flex: 1 }]}>
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      backgroundColor: row.done ? gold : "#ece6d8",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {row.done && <Check size={13} color={pine} strokeWidth={3} />}
                  </View>
                  <Text
                    style={[
                      s.small,
                      {
                        color: row.done ? "#7d887d" : pine,
                        textDecorationLine: row.done ? "line-through" : "none",
                        flex: 1,
                      },
                    ]}
                  >
                    {row.label}
                  </Text>
                </View>
                {!row.done && (
                  <Text style={[s.small, { color: sienna }]}>{row.cta} →</Text>
                )}
              </Pressable>
            ))}
          </View>
        );
      })()}

      <Stats
        items={[
          ["Crown", parkClaimPercent(activePark.park_id) + "%"],
          ["Claimed", String(claimedTrailIds.length)],
          ["Miles", totalMiles.toFixed(1)],
          ["Rocks", String(rocks.length)],
        ]}
      />

      <GoldenTerritory />

      {castleEnabled && (
        <Button
          name="Visit Stronghold"
          color={gold}
          on={() => p.navigate?.("Castle")}
        />
      )}
      <Text style={s.sub}>Trophy Case Highlights</Text>
      {rocks.length ? (
        <View style={[s.row, { alignItems: "stretch" }]}>
          {rocks.slice(0, 2).map((r) => (
            <Sample key={r.id} item={r} />
          ))}
        </View>
      ) : (
        <Text style={s.small}>
          Scan a rock in Rocks or during a hike to pin specimens here.
        </Text>
      )}
      <Text style={s.small}>{lock}</Text>

      <Text style={s.sub}>Field Journal ({hikes.length})</Text>

      {/* HIKE DETAIL / RENAME / DELETE DRAWER */}
      {inspectHike && (
        <View style={[s.box, { borderColor: gold, borderWidth: 1.5 }]}>
          <View style={s.between}>
            <Text style={s.kicker}>HIKE DETAIL</Text>
            <Pressable onPress={() => setInspectHike(null)}>
              <Text style={[s.small, { color: sienna }]}>Close</Text>
            </Pressable>
          </View>
          {inspectHike.track_coords.length >= 2 && (
            <View style={{ height: 150, borderRadius: 12, overflow: "hidden" }}>
              <Topo
                interactive={false}
                showUserLocation={false}
                native
                track={inspectHike.track_coords}
              />
            </View>
          )}
          <Text style={s.sub}>{inspectHike.trail_name}</Text>
          <Stats
            items={[
              ["Miles", inspectHike.distance_mi.toFixed(2)],
              ["Gain", `+${inspectHike.elevation_gain_ft} ft`],
              ["Time", elapsed(inspectHike.duration_sec)],
            ]}
          />
          {inspectHike.is_custom && (
            <View style={s.row}>
              <TextInput
                value={renameDraft}
                onChangeText={setRenameDraft}
                placeholder="Rename personal walk"
                style={[s.box, s.label, { flex: 1, padding: 10 }]}
              />
              <Button
                name="Rename"
                color={gold}
                on={() => {
                  if (!renameDraft.trim()) return;
                  void renameHike(inspectHike.id, renameDraft).then(() => {
                    setInspectHike(null);
                    void refreshAll();
                  });
                }}
              />
            </View>
          )}
          <View style={s.row}>
            {inspectHike.trail_id && (
              <Button
                name="Open Trail"
                color={gold}
                style={{ flex: 1 }}
                on={() => p.openTrail(inspectHike.trail_id!)}
              />
            )}
            <Button
              name="Delete Hike"
              icon={<Trash2 size={15} color={cream} />}
              color={sienna}
              style={{ flex: 1 }}
              on={() => {
                void deleteHike(inspectHike.id).then(() => {
                  setInspectHike(null);
                  void refreshAll();
                });
              }}
            />
          </View>
        </View>
      )}

      {hikes.length === 0 ? (
        <View style={s.box}>
          <Text style={s.label}>No hikes logged yet</Text>
          <Text style={s.small}>
            Head to Trailhead to start a real GPS hike or record a personal walk.
          </Text>
        </View>
      ) : (
        hikes.map((e) => (
          <Pressable
            key={e.id}
            onPress={() => {
              playSfx("tap");
              setInspectHike(e);
              setRenameDraft(e.custom_name ?? e.trail_name);
            }}
            style={s.box}
          >
            <View style={s.between}>
              <Text style={[s.label, { flex: 1 }]}>{e.trail_name}</Text>
              <Text
                style={[
                  s.kicker,
                  { color: e.gps_verified ? pine : sienna },
                ]}
              >
                {e.is_custom
                  ? "PERSONAL · PRIVATE"
                  : e.gps_verified
                    ? "GPS VERIFIED ✓"
                    : `PARTIAL ${Math.round(e.route_coverage_pct)}%`}
              </Text>
            </View>
            <Text style={s.small}>
              {stamp(e.completed_at)} · {e.distance_mi.toFixed(2)} mi · +
              {e.elevation_gain_ft} ft
            </Text>
            {!!e.rocks_found.length && (
              <Text style={[s.small, { color: pine }]}>
                Rocks: {e.rocks_found.join(" · ")}
              </Text>
            )}
          </Pressable>
        ))
      )}
    </Hub>
  );
}

function TrailsScreen(p: Props) {
  const { activePark, signatureTrails, isClaimed, parkClaimPercent } =
    useTrailclaimStore();
  const [leaders, setLeaders] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    void fetchFriendsLeaderboard(90).then(setLeaders);
  }, []);

  const parkSigs = signatureTrails.filter(
    (t) => t.park_id === activePark.park_id && t.is_signature_10,
  );
  const claimedCount = parkSigs.filter((t) => isClaimed(t.id)).length;
  const pct = parkClaimPercent(activePark.park_id);

  return (
    <Hub {...p} kind="Trails">
      <Text style={s.kicker}>{activePark.name.toUpperCase()}</Text>
      <Text style={s.title}>Signature Park Crown</Text>
      <Text style={s.label}>
        {claimedCount} / {Math.max(1, parkSigs.length)} Signature Trails Claimed ({pct}%)
      </Text>
      <Meter value={pct} />

      {/* REAL FRIENDS 90-DAY CROWN LEADERBOARD */}
      <View style={s.box}>
        <View style={s.between}>
          <View style={[s.row, { gap: 6 }]}>
            <Crown size={17} color={gold} />
            <Text style={s.label}>90-Day Friends Crown</Text>
          </View>
          <Text style={s.small}>Live GPS Claims</Text>
        </View>
        {leaders.length <= 1 ? (
          <View style={{ gap: 9 }}>
            <Text style={s.small}>
              Add friends in Campfire to compete on the 90-Day Friends Crown!
            </Text>
            <Button
              name="Add Friends in Campfire"
              color={gold}
              on={() => p.navigate?.("Campfire")}
            />
          </View>
        ) : (
          leaders.map((row, idx) => (
            <View
              key={row.user_id}
              style={[
                s.between,
                {
                  paddingTop: 7,
                  borderTopWidth: idx > 0 ? 1 : 0,
                  borderColor: "#1a332614",
                },
              ]}
            >
              <View style={s.row}>
                <Text style={[s.stat, { width: 22 }]}>#{idx + 1}</Text>
                <Avatar
                  name={row.display_name}
                  uri={row.avatar_url}
                  size={30}
                />
                <View>
                  <Text style={s.label}>{row.display_name}</Text>
                  <Text style={s.small}>
                    {row.total_miles} mi · +{row.total_gain_ft.toLocaleString()} ft
                  </Text>
                </View>
              </View>
              <Text style={s.stat}>{row.claimed_trails} claimed</Text>
            </View>
          ))
        )}
      </View>

      {/* COMPACT SCANNABLE SIGNATURE-10 TRAIL ROWS */}
      <View style={[s.box, { paddingVertical: 6, gap: 0 }]}>
        {parkSigs.map((t, idx) => {
          const claimed = isClaimed(t.id);
          return (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={`Preview ${t.name}`}
              onPress={() => {
                playSfx("tap");
                p.openTrail(t.id);
              }}
              style={({ pressed }) => [
                s.between,
                {
                  paddingVertical: 12,
                  borderTopWidth: idx > 0 ? 1 : 0,
                  borderColor: "#1a332614",
                  opacity: pressed ? 0.65 : 1,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 3, paddingRight: 10 }}>
                <View style={[s.row, { gap: 7 }]}>
                  <Text
                    style={[s.label, { fontSize: 15, flexShrink: 1 }]}
                    numberOfLines={1}
                  >
                    {t.name.split(" via ")[0]}
                  </Text>
                  {claimed ? (
                    <View
                      style={{
                        backgroundColor: gold,
                        borderRadius: 8,
                        paddingHorizontal: 6,
                        paddingVertical: 1,
                      }}
                    >
                      <Text style={[s.kicker, { color: pine, fontSize: 8.5 }]}>
                        CLAIMED ✓
                      </Text>
                    </View>
                  ) : (
                    <Text style={[s.kicker, { fontSize: 8.5 }]}>UNCLAIMED</Text>
                  )}
                </View>
                <Text style={s.small}>
                  {t.distance_mi.toFixed(1)} mi · ↑{" "}
                  {t.elevation_gain_ft.toLocaleString()} ft ·{" "}
                  {formatDifficulty(t.difficulty)}
                </Text>
              </View>
              <ChevronRight size={18} color={pine} />
            </Pressable>
          );
        })}
      </View>
    </Hub>
  );
}

function CastlePreviewScreen(p: Props) {
  const { hikes, claimedTrailIds } = useTrailclaimStore();
  const totalMiles = hikes.reduce((sum, h) => sum + h.distance_mi, 0);
  const totalGain = hikes.reduce((sum, h) => sum + (h.elevation_gain_ft || 0), 0);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: pine,
        justifyContent: "space-between",
      }}
    >
      <HeaderImage kind="Castle" biome={p.biome} />
      <View
        style={[
          s.between,
          { paddingHorizontal: 18, paddingTop: 18, zIndex: 2 },
        ]}
      >
        <Back on={p.back} />
        <View
          style={[
            s.pill,
            {
              backgroundColor: "#1a3326e0",
              borderWidth: 1,
              borderColor: "#ffffff26",
            },
          ]}
        >
          <Text style={[s.kicker, { color: cream }]}>TRAILCLAIM • CASTLE</Text>
        </View>
        <View style={{ width: 42 }} />
      </View>
      <View
        style={{
          margin: 16,
          marginBottom: 26,
          padding: 20,
          borderRadius: 24,
          backgroundColor: "#142a1fe8",
          borderWidth: 1,
          borderColor: "#d4a02455",
          gap: 12,
        }}
      >
        <View
          style={[
            s.pill,
            {
              backgroundColor: "#d4a02424",
              borderWidth: 1,
              borderColor: gold,
            },
          ]}
        >
          <Text style={[s.kicker, { color: gold }]}>COMING SOON</Text>
        </View>
        <Text style={[s.title, { color: cream }]}>Your Stronghold Awaits</Text>
        <Text style={[s.small, { color: "#dce6dd", lineHeight: 19 }]}>
          Every real hike you claim today is automatically banked in your
          account for when Castle launches. Strictly separate from your Real
          Rock Collection.
        </Text>

        {/* Banked for Launch Milestone Seam (3a) */}
        <View
          style={{
            backgroundColor: "#0e1f17",
            borderRadius: 14,
            padding: 12,
            borderWidth: 1,
            borderColor: "#ffffff18",
            gap: 8,
          }}
        >
          <Text style={[s.kicker, { color: gold, fontSize: 9.5 }]}>
            BANKED IN YOUR ACCOUNT FOR LAUNCH
          </Text>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            {[
              ["CLAIMED TRAILS", String(claimedTrailIds.length)],
              ["MILES LOGGED", `${totalMiles.toFixed(1)} mi`],
              ["ELEVATION", `+${Math.round(totalGain).toLocaleString()} ft`],
            ].map(([k, v]) => (
              <View key={k} style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, color: cream, fontWeight: "700" }}>
                  {v}
                </Text>
                <Text style={{ fontSize: 9, color: "#9eb4a0", letterSpacing: 0.6 }}>
                  {k}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

export const destinations = [
  {
    name: "Trailhead",
    Icon: Signpost,
    Screen: TrailheadKioskScreen,
    x: 36,
    y: 82.5,
  },
  { name: "Campfire", Icon: Flame, Screen: CampfireHubScreen, x: 59, y: 69 },
  { name: "Rocks", Icon: Gem, Screen: RocksScreen, x: 74, y: 54.5 },
  { name: "Trails", Icon: Flag, Screen: TrailsScreen, x: 31, y: 21.5 },
  {
    name: "Castle",
    Icon: Castle,
    Screen: castleEnabled ? KingdomScreen : CastlePreviewScreen,
    x: 72,
    y: 32.5,
  },
  { name: "Profile", Icon: UserRound, Screen: ProfileScreen, x: 0, y: 0 },
] as const;

export type Route =
  (typeof destinations)[number]["name"] | "Biome Switcher" | "Home";
