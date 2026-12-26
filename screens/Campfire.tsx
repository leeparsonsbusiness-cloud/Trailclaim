import { useCallback, useEffect, useState } from "react";
import { View, Text, Pressable, TextInput, Image } from "react-native";
import UserPlus from "lucide-react-native/icons/user-plus";
import MessageCircle from "lucide-react-native/icons/message-circle";
import Check from "lucide-react-native/icons/check";
import X from "lucide-react-native/icons/x";
import Heart from "lucide-react-native/icons/heart";
import Calendar from "lucide-react-native/icons/calendar";
import Send from "lucide-react-native/icons/send";
import MapPin from "lucide-react-native/icons/map-pin";
import Trash2 from "lucide-react-native/icons/trash-2";

import { Hub, Avatar, Props, SearchBox, stamp } from "../components/Hub";
import { s, Button, Mineral } from "../components/Field";
import { pine, gold, cream, sienna } from "../theme/tokens";
import { useTrailclaimStore } from "../data/Journal";
import { useAuth } from "../services/supabase/AuthContext";
import { supabase } from "../services/supabase/client";
import {
  createCampfireEvent,
  deleteCampfireEvent,
  fetchActivityFeed,
  fetchCampfireEvents,
  fetchRockCollection,
  fetchThreadMessages,
  fetchTrailConditions,
  fetchUserHikes,
  markThreadRead,
  removeFriend,
  respondFriendRequest,
  searchHikerProfiles,
  sendDirectMessage,
  sendFriendRequest,
  toggleActivityCheer,
  toggleEventRsvp,
} from "../services/supabase/dataService";
import type {
  ActivityItem,
  CampfireEvent,
  DirectMessage,
  FriendshipRow,
  HikeRecord,
  RockSpecimen,
  TrailCondition,
  UserProfile,
} from "../types/schema";
import { findBiome } from "../data/biomes";
import { playSfx } from "../services/audio/soundscape";

export function CampfireHubScreen(p: Props) {
  const { user, profile } = useAuth();
  const {
    friendships,
    signatureTrails,
    refreshSocialBadges,
    unreadCount,
    pendingFriendCount,
  } = useTrailclaimStore();

  const [tab, setTab] = useState(p.initialTab ?? 0);

  // Friends, Search, Public Friend Profile, Live 1-on-1 Chat
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [socialNotice, setSocialNotice] = useState("");
  const [viewingFriend, setViewingFriend] = useState<UserProfile | null>(null);
  const [friendHikes, setFriendHikes] = useState<HikeRecord[]>([]);
  const [friendRocks, setFriendRocks] = useState<RockSpecimen[]>([]);
  const [chatFriend, setChatFriend] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  // Events & Conditions
  const [events, setEvents] = useState<CampfireEvent[]>([]);
  const [conditions, setConditions] = useState<TrailCondition[]>([]);
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [evTitle, setEvTitle] = useState("");
  const [evDateStr, setEvDateStr] = useState(() => {
    const d = new Date(Date.now() + 2 * 86400000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} 09:00`;
  });
  const [evNote, setEvNote] = useState("");
  const [evVisibility, setEvVisibility] = useState<"friends" | "public">("friends");
  const [evTrailId, setEvTrailId] = useState<string | null>(null);
  const [evErr, setEvErr] = useState("");

  // Real Friend Activity Feed
  const [feed, setFeed] = useState<ActivityItem[]>([]);

  const accepted = friendships.filter((f) => f.direction === "accepted");
  const incoming = friendships.filter((f) => f.direction === "incoming");
  const outgoing = friendships.filter((f) => f.direction === "outgoing");

  // Auto-open chat if launched from an iOS Push Notification tap
  useEffect(() => {
    if (!p.initialFriendId) return;
    const match = accepted.find((f) => f.other_profile.id === p.initialFriendId);
    if (match) {
      setTab(0);
      setChatFriend(match.other_profile);
    }
  }, [p.initialFriendId, accepted.length]);

  const loadTabData = useCallback(async () => {
    if (!user) return;
    if (tab === 1) {
      const [ev, cond] = await Promise.all([
        fetchCampfireEvents(user.id),
        fetchTrailConditions(),
      ]);
      setEvents(ev);
      setConditions(cond);
    } else if (tab === 2) {
      setFeed(await fetchActivityFeed(user.id));
    }
  }, [user, tab]);

  useEffect(() => {
    void loadTabData();
  }, [loadTabData]);

  // Search hikers by @handle or display name
  useEffect(() => {
    if (!user || !searchQ.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      void searchHikerProfiles(searchQ, user.id).then(setSearchResults);
    }, 240);
    return () => clearTimeout(timer);
  }, [searchQ, user]);

  // Load real friend public profile (ONLY curated trails + trophy case — NEVER private custom walks!)
  useEffect(() => {
    if (!viewingFriend) return;
    let alive = true;
    void Promise.all([
      fetchUserHikes(viewingFriend.id),
      fetchRockCollection(viewingFriend.id),
    ]).then(([h, r]) => {
      if (!alive) return;
      setFriendHikes(h.filter((x) => !x.is_custom));
      setFriendRocks(r);
    });
    return () => {
      alive = false;
    };
  }, [viewingFriend]);

  // Load & subscribe Realtime for active 1-on-1 DM thread
  useEffect(() => {
    if (!user || !chatFriend || !supabase) return;
    let alive = true;
    void fetchThreadMessages(user.id, chatFriend.id).then((rows) => {
      if (alive) setMessages(rows);
    });
    void markThreadRead(user.id, chatFriend.id).then(() => refreshSocialBadges());

    const ch = supabase
      .channel(`dm-${[user.id, chatFriend.id].sort().join("-")}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const msg = payload.new as DirectMessage;
          const isOurs =
            (msg.sender_id === user.id && msg.recipient_id === chatFriend.id) ||
            (msg.sender_id === chatFriend.id && msg.recipient_id === user.id);
          if (!isOurs) return;
          setMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
          );
          if (msg.sender_id === chatFriend.id) {
            playSfx("message");
            void markThreadRead(user.id, chatFriend.id).then(() =>
              refreshSocialBadges(),
            );
          }
        },
      )
      .subscribe();

    return () => {
      alive = false;
      void supabase?.removeChannel(ch);
    };
  }, [user, chatFriend, refreshSocialBadges]);

  async function handleAddFriend(target: UserProfile) {
    if (!profile) return;
    setSocialNotice("");
    const res = await sendFriendRequest(profile, target.id);
    if (res.error) setSocialNotice(res.error);
    else {
      playSfx("message");
      setSocialNotice(`Friend request sent to ${target.display_name}!`);
      setSearchQ("");
      setSearchResults([]);
      await refreshSocialBadges();
    }
  }

  async function handleRespond(row: FriendshipRow, accept: boolean) {
    if (!profile) return;
    await respondFriendRequest(profile, row, accept);
    if (accept) playSfx("claim");
    await refreshSocialBadges();
  }

  async function handleSendDm() {
    if (!profile || !chatFriend || !draft.trim() || sending) return;
    setSending(true);
    const body = draft.trim();
    setDraft("");
    const res = await sendDirectMessage({
      myProfile: profile,
      recipientId: chatFriend.id,
      body,
    });
    setSending(false);
    if (res.message) {
      playSfx("message");
      setMessages((prev) =>
        prev.some((m) => m.id === res.message!.id)
          ? prev
          : [...prev, res.message!],
      );
    }
  }

  async function handleCreateEvent() {
    if (!user || !evTitle.trim()) {
      setEvErr("Enter an event title.");
      return;
    }
    setEvErr("");
    const parsed = new Date(evDateStr.replace(" ", "T"));
    const iso = Number.isFinite(parsed.getTime())
      ? parsed.toISOString()
      : new Date(Date.now() + 86400000).toISOString();
    const trail = signatureTrails.find((t) => t.id === evTrailId);
    const res = await createCampfireEvent({
      hostId: user.id,
      title: evTitle,
      trailId: trail?.id ?? null,
      parkId: trail?.park_id ?? null,
      startsAtIso: iso,
      meetupNote: evNote,
      visibility: evVisibility,
    });
    if (res.error) setEvErr(res.error);
    else {
      playSfx("claim");
      setCreatingEvent(false);
      setEvTitle("");
      setEvNote("");
      setEvTrailId(null);
      await loadTabData();
    }
  }

  const chatBadge = unreadCount + pendingFriendCount;

  return (
    <Hub
      {...p}
      kind="Campfire"
      tabs={[
        chatBadge > 0 ? `Friends (${chatBadge})` : "Friends",
        "Events",
        "Feed",
      ]}
      index={tab}
      change={(i) => {
        playSfx("tap");
        setChatFriend(null);
        setViewingFriend(null);
        setTab(i);
      }}
    >
      {/* TAB 0: REAL FRIENDS, PUBLIC PROFILES & REAL-TIME 1-ON-1 CHAT */}
      {tab === 0 &&
        (chatFriend ? (
          /* LIVE REALTIME CHAT THREAD */
          <>
            <View style={s.between}>
              <Pressable onPress={() => setChatFriend(null)}>
                <Text style={[s.label, { color: sienna }]}>← Friends</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setViewingFriend(chatFriend);
                  setChatFriend(null);
                }}
                style={[s.row, { gap: 7 }]}
              >
                <Avatar
                  name={chatFriend.display_name}
                  uri={chatFriend.avatar_url}
                  size={30}
                />
                <Text style={s.label}>{chatFriend.display_name}</Text>
              </Pressable>
            </View>

            <View style={{ gap: 9, minHeight: 240 }}>
              {!messages.length && (
                <Text style={[s.small, { textAlign: "center", paddingVertical: 20 }]}>
                  Say hi to {chatFriend.display_name}! They'll get a real push
                  notification right on their iPhone.
                </Text>
              )}
              {messages.map((m) => {
                const mine = m.sender_id === user?.id;
                const meta = m.attachment_meta as Record<string, string | number> | null;
                return (
                  <View
                    key={m.id}
                    style={{
                      alignSelf: mine ? "flex-end" : "flex-start",
                      maxWidth: "84%",
                      backgroundColor: mine ? pine : "#fffcf5",
                      borderRadius: 18,
                      padding: 12,
                      gap: 6,
                      borderWidth: mine ? 0 : 1,
                      borderColor: "#1a33261a",
                    }}
                  >
                    {/* Rich shared Trail or Rock Card */}
                    {m.attachment_type === "trail" && m.attachment_id && (
                      <Pressable
                        onPress={() => p.openTrail(m.attachment_id!)}
                        style={{
                          backgroundColor: mine ? "#254534" : "#f4eee0",
                          borderRadius: 12,
                          padding: 9,
                          gap: 2,
                        }}
                      >
                        <Text style={[s.kicker, { color: gold }]}>
                          SHARED TRAIL · TAP TO OPEN
                        </Text>
                        <Text
                          style={[s.label, { color: mine ? cream : pine }]}
                        >
                          {String(meta?.name || "Open Trail")}
                        </Text>
                        <Text
                          style={[
                            s.small,
                            { color: mine ? "#cfd8cf" : "#515e50" },
                          ]}
                        >
                          {meta?.distance_mi ? `${meta.distance_mi} mi` : ""}{" "}
                          {meta?.park_name ? `· ${meta.park_name}` : ""}
                        </Text>
                      </Pressable>
                    )}

                    {m.attachment_type === "rock" && (
                      <View
                        style={[
                          s.row,
                          {
                            backgroundColor: mine ? "#254534" : "#f4eee0",
                            borderRadius: 12,
                            padding: 9,
                          },
                        ]}
                      >
                        {meta?.photo_path ? (
                          <Image
                            source={{ uri: String(meta.photo_path) }}
                            style={{ width: 44, height: 44, borderRadius: 10 }}
                          />
                        ) : (
                          <Mineral
                            name={String(meta?.rock_name || "Quartz")}
                            size={44}
                          />
                        )}
                        <View style={{ flex: 1 }}>
                          <Text style={[s.kicker, { color: gold }]}>
                            ROCK SPECIMEN
                          </Text>
                          <Text
                            style={[s.label, { color: mine ? cream : pine }]}
                          >
                            {String(meta?.rock_name || "Rock")}
                          </Text>
                        </View>
                      </View>
                    )}

                    <Text
                      style={[
                        s.label,
                        { color: mine ? cream : pine, lineHeight: 20 },
                      ]}
                    >
                      {m.body}
                    </Text>
                    <Text
                      style={[
                        s.small,
                        {
                          fontSize: 10,
                          color: mine ? "#b5c4b8" : "#6c786d",
                          alignSelf: "flex-end",
                        },
                      ]}
                    >
                      {stamp(m.created_at)}
                    </Text>
                  </View>
                );
              })}
            </View>

            <View style={s.row}>
              <TextInput
                accessibilityLabel="Message"
                value={draft}
                onChangeText={setDraft}
                placeholder={`Message ${chatFriend.display_name}...`}
                placeholderTextColor="#616d64"
                style={[s.box, s.label, { flex: 1, paddingVertical: 11 }]}
                onSubmitEditing={() => void handleSendDm()}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send message"
                disabled={sending || !draft.trim()}
                onPress={() => void handleSendDm()}
                style={{
                  backgroundColor: gold,
                  width: 46,
                  height: 46,
                  borderRadius: 23,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: sending || !draft.trim() ? 0.5 : 1,
                }}
              >
                <Send size={18} color={pine} />
              </Pressable>
            </View>
          </>
        ) : viewingFriend ? (
          /* PUBLIC FRIEND PROFILE VIEW */
          <>
            <Pressable onPress={() => setViewingFriend(null)}>
              <Text style={[s.label, { color: sienna }]}>← Back to Friends</Text>
            </Pressable>
            <View style={[s.box, s.row, { gap: 14 }]}>
              <Avatar
                name={viewingFriend.display_name}
                uri={viewingFriend.avatar_url}
                size={56}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.title}>{viewingFriend.display_name}</Text>
                <Text style={s.small}>
                  @{viewingFriend.handle ?? "hiker"} ·{" "}
                  {findBiome(viewingFriend.home_biome).name}
                </Text>
              </View>
            </View>

            <Button
              name={`Message ${viewingFriend.display_name}`}
              icon={<MessageCircle size={17} color={pine} />}
              color={gold}
              on={() => {
                setChatFriend(viewingFriend);
                setViewingFriend(null);
              }}
            />

            <Text style={s.sub}>
              Claimed Trails ({friendHikes.filter((h) => h.gps_verified).length})
            </Text>
            {!friendHikes.length ? (
              <Text style={s.small}>
                No public curated trail hikes logged yet.
              </Text>
            ) : (
              friendHikes.slice(0, 10).map((h) => (
                <Pressable
                  key={h.id}
                  onPress={() => h.trail_id && p.openTrail(h.trail_id)}
                  style={[s.box, s.between]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>{h.trail_name}</Text>
                    <Text style={s.small}>
                      {h.distance_mi.toFixed(1)} mi · +{h.elevation_gain_ft} ft
                      · {h.gps_verified ? "GPS Verified ✓" : "Partial"}
                    </Text>
                  </View>
                  <Text style={[s.small, { color: sienna }]}>Preview →</Text>
                </Pressable>
              ))
            )}

            <Text style={s.sub}>
              Trophy Case Rocks ({friendRocks.length})
            </Text>
            {!friendRocks.length ? (
              <Text style={s.small}>No rock specimens logged yet.</Text>
            ) : (
              friendRocks.slice(0, 8).map((r) => (
                <View key={r.id} style={[s.box, s.row]}>
                  <Mineral
                    name={r.rock_name}
                    size={44}
                    photoUri={r.photo_path ?? undefined}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>{r.rock_name}</Text>
                    <Text style={s.small}>
                      {r.rarity} · {r.geology_unit || r.fuzzed_zone || "Field find"}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </>
        ) : (
          /* FRIENDS LIST + ADD BY @HANDLE */
          <>
            <View style={s.between}>
              <Text style={s.title}>Friends & Chat</Text>
              <Text style={s.small}>@{profile?.handle ?? "you"}</Text>
            </View>
            <SearchBox
              hint="Find hikers by @handle or name (e.g. deborah)..."
              value={searchQ}
              on={setSearchQ}
            />
            {!!socialNotice && (
              <Text style={[s.small, { color: pine }]}>{socialNotice}</Text>
            )}

            {searchResults.length > 0 && (
              <View style={s.box}>
                <Text style={s.kicker}>SEARCH RESULTS</Text>
                {searchResults.map((u) => {
                  const already = friendships.some(
                    (f) => f.other_profile.id === u.id,
                  );
                  return (
                    <View key={u.id} style={[s.between, { paddingVertical: 5 }]}>
                      <View style={[s.row, { flex: 1 }]}>
                        <Avatar
                          name={u.display_name}
                          uri={u.avatar_url}
                          size={36}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={s.label}>{u.display_name}</Text>
                          <Text style={s.small}>@{u.handle ?? "hiker"}</Text>
                        </View>
                      </View>
                      <Button
                        name={already ? "Connected" : "Add"}
                        icon={already ? undefined : <UserPlus size={14} color={pine} />}
                        color={already ? "#e8e4d8" : gold}
                        disabled={already}
                        style={{ minHeight: 36, paddingHorizontal: 14 }}
                        on={() => void handleAddFriend(u)}
                      />
                    </View>
                  );
                })}
              </View>
            )}

            {incoming.length > 0 && (
              <View style={s.box}>
                <Text style={s.kicker}>
                  FRIEND REQUESTS ({incoming.length})
                </Text>
                {incoming.map((req) => (
                  <View key={req.id} style={[s.between, { paddingVertical: 5 }]}>
                    <View style={[s.row, { flex: 1 }]}>
                      <Avatar
                        name={req.other_profile.display_name}
                        uri={req.other_profile.avatar_url}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={s.label}>
                          {req.other_profile.display_name}
                        </Text>
                        <Text style={s.small}>
                          @{req.other_profile.handle ?? "hiker"}
                        </Text>
                      </View>
                    </View>
                    <View style={s.row}>
                      <Pressable
                        onPress={() => void handleRespond(req, true)}
                        style={{
                          backgroundColor: gold,
                          padding: 9,
                          borderRadius: 18,
                        }}
                      >
                        <Check size={16} color={pine} />
                      </Pressable>
                      <Pressable
                        onPress={() => void handleRespond(req, false)}
                        style={{
                          backgroundColor: "#efe5dc",
                          padding: 9,
                          borderRadius: 18,
                        }}
                      >
                        <X size={16} color={sienna} />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            )}

            <Text style={s.sub}>Your Crew ({accepted.length})</Text>
            {!accepted.length ? (
              <View style={s.box}>
                <Text style={s.label}>No friends added yet</Text>
                <Text style={s.small}>
                  Search for your mom's or friend's @handle above to connect,
                  see each other's trails & rocks, and send live messages with
                  push notifications.
                </Text>
              </View>
            ) : (
              accepted.map((f) => (
                <View key={f.id} style={[s.box, s.between]}>
                  <Pressable
                    onPress={() => {
                      playSfx("tap");
                      setViewingFriend(f.other_profile);
                    }}
                    style={[s.row, { flex: 1 }]}
                  >
                    <Avatar
                      name={f.other_profile.display_name}
                      uri={f.other_profile.avatar_url}
                      size={42}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={s.label}>
                        {f.other_profile.display_name}
                      </Text>
                      <Text style={s.small}>
                        @{f.other_profile.handle ?? "hiker"} · Tap for Profile
                      </Text>
                    </View>
                  </Pressable>
                  <View style={s.row}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Message ${f.other_profile.display_name}`}
                      onPress={() => {
                        playSfx("tap");
                        setChatFriend(f.other_profile);
                      }}
                      style={{
                        backgroundColor: gold,
                        paddingVertical: 8,
                        paddingHorizontal: 13,
                        borderRadius: 18,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      <MessageCircle size={15} color={pine} />
                      <Text style={[s.label, { fontSize: 12.5 }]}>Chat</Text>
                    </Pressable>
                    <Pressable
                      accessibilityLabel="Remove friend"
                      onPress={() =>
                        void removeFriend(f.id).then(() => refreshSocialBadges())
                      }
                      style={{ padding: 7 }}
                    >
                      <Trash2 size={15} color="#7b867b" />
                    </Pressable>
                  </View>
                </View>
              ))
            )}

            {outgoing.length > 0 && (
              <Text style={s.small}>
                Pending sent:{" "}
                {outgoing.map((o) => o.other_profile.display_name).join(", ")}
              </Text>
            )}
          </>
        ))}

      {/* TAB 1: REAL EVENTS + RSVPS + RECENT CONDITIONS */}
      {tab === 1 && (
        <>
          <View style={s.between}>
            <Text style={s.title}>Meetups & Events</Text>
            <Button
              name={creatingEvent ? "Cancel" : "+ Host"}
              color={creatingEvent ? cream : gold}
              style={{ minHeight: 38, paddingHorizontal: 14 }}
              on={() => setCreatingEvent((v) => !v)}
            />
          </View>

          {creatingEvent && (
            <View style={s.box}>
              <Text style={s.sub}>Host a Trail Meetup</Text>
              <TextInput
                value={evTitle}
                onChangeText={setEvTitle}
                placeholder="Event title (e.g. Saturday Ledges Rock Walk)"
                placeholderTextColor="#616d64"
                style={[s.box, s.label, { padding: 11 }]}
              />
              <TextInput
                value={evDateStr}
                onChangeText={setEvDateStr}
                placeholder="YYYY-MM-DD HH:MM"
                placeholderTextColor="#616d64"
                style={[s.box, s.label, { padding: 11 }]}
              />
              <TextInput
                value={evNote}
                onChangeText={setEvNote}
                placeholder="Meetup spot & notes (e.g. Ledges Shelter, bring water)"
                placeholderTextColor="#616d64"
                style={[s.box, s.label, { padding: 11 }]}
              />
              <View style={s.row}>
                {(["friends", "public"] as const).map((vis) => (
                  <Pressable
                    key={vis}
                    onPress={() => setEvVisibility(vis)}
                    style={[
                      s.pill,
                      {
                        backgroundColor:
                          evVisibility === vis ? pine : "#e8e3d6",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        s.small,
                        { color: evVisibility === vis ? cream : pine },
                      ]}
                    >
                      {vis === "friends" ? "Friends Only" : "Public Community"}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={s.kicker}>ATTACH TRAIL (OPTIONAL)</Text>
              <View style={[s.row, { flexWrap: "wrap" }]}>
                {signatureTrails.slice(0, 6).map((t) => (
                  <Pressable
                    key={t.id}
                    onPress={() =>
                      setEvTrailId((cur) => (cur === t.id ? null : t.id))
                    }
                    style={[
                      s.pill,
                      {
                        backgroundColor: evTrailId === t.id ? gold : "#efe9dc",
                      },
                    ]}
                  >
                    <Text style={[s.small, { color: pine, fontSize: 11 }]}>
                      {t.name.split(" via ")[0]}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {!!evErr && (
                <Text style={[s.small, { color: sienna }]}>{evErr}</Text>
              )}
              <Button
                name="Publish Event"
                color={gold}
                on={() => void handleCreateEvent()}
              />
            </View>
          )}

          {!events.length ? (
            <View style={s.box}>
              <Text style={s.label}>No upcoming events yet</Text>
              <Text style={s.small}>
                Tap + Host above to schedule a real hike or rock walk with your
                friends!
              </Text>
            </View>
          ) : (
            events.map((ev) => (
              <View key={ev.id} style={s.box}>
                <View style={s.between}>
                  <Text style={s.kicker}>
                    {ev.visibility === "friends" ? "FRIENDS EVENT" : "PUBLIC"} ·{" "}
                    {stamp(ev.starts_at)}
                  </Text>
                  {ev.host_id === user?.id && (
                    <Pressable
                      onPress={() =>
                        void deleteCampfireEvent(ev.id).then(() => loadTabData())
                      }
                    >
                      <Trash2 size={15} color={sienna} />
                    </Pressable>
                  )}
                </View>
                <Text style={s.sub}>{ev.title}</Text>
                <Text style={s.small}>
                  Hosted by {ev.host_name} · {ev.rsvp_count} going
                </Text>
                {!!ev.meetup_note && (
                  <Text style={s.small}>{ev.meetup_note}</Text>
                )}
                <View style={s.row}>
                  <Button
                    name={ev.user_going ? "Going ✓" : "RSVP"}
                    icon={<Calendar size={15} color={ev.user_going ? pine : cream} />}
                    color={ev.user_going ? gold : pine}
                    style={{ flex: 1 }}
                    on={() => {
                      if (!profile) return;
                      playSfx("tap");
                      void toggleEventRsvp(profile, ev).then(() => loadTabData());
                    }}
                  />
                  {ev.trail_id && (
                    <Button
                      name="Trail"
                      icon={<MapPin size={15} color={pine} />}
                      color={cream}
                      style={{ borderWidth: 1, borderColor: "#1a33262e" }}
                      on={() => p.openTrail(ev.trail_id!)}
                    />
                  )}
                </View>
              </View>
            ))
          )}

          <Text style={s.sub}>Recent Trail Conditions</Text>
          {!conditions.length ? (
            <Text style={s.small}>
              No recent condition reports. Post updates directly from any Trail
              Preview.
            </Text>
          ) : (
            conditions.slice(0, 8).map((c) => (
              <View key={c.id} style={s.box}>
                <View style={s.between}>
                  <Text style={s.label}>{c.trail_name || "Trail"}</Text>
                  <Text style={s.small}>{stamp(c.created_at)}</Text>
                </View>
                <Text style={s.small}>
                  {c.author_name}: {c.note}
                </Text>
              </View>
            ))
          )}
        </>
      )}

      {/* TAB 2: REAL FRIEND ACTIVITY FEED + 1-TAP CHEERS */}
      {tab === 2 && (
        <>
          <Text style={s.title}>Friend Activity</Text>
          <Text style={s.small}>
            Real trail claims and rare rock finds from you and your friends.
          </Text>
          {!feed.length ? (
            <View style={s.box}>
              <Text style={s.label}>No milestones yet</Text>
              <Text style={s.small}>
                Claim a trail or identify an uncommon/rare rock to share your
                first real milestone here.
              </Text>
            </View>
          ) : (
            feed.map((item) => (
              <View key={item.id} style={s.box}>
                <View style={s.between}>
                  <View style={s.row}>
                    <Avatar
                      name={item.user_name}
                      uri={item.user_avatar}
                      size={34}
                    />
                    <View>
                      <Text style={s.label}>{item.user_name}</Text>
                      <Text style={s.small}>{stamp(item.created_at)}</Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => {
                      if (!profile) return;
                      playSfx("tap");
                      void toggleActivityCheer(profile, item).then(() =>
                        loadTabData(),
                      );
                    }}
                    style={[
                      s.pill,
                      s.row,
                      {
                        backgroundColor: item.user_cheered ? gold : "#efe9dc",
                        gap: 5,
                      },
                    ]}
                  >
                    <Heart
                      size={14}
                      color={item.user_cheered ? pine : sienna}
                      fill={item.user_cheered ? pine : "transparent"}
                    />
                    <Text style={[s.small, { color: pine }]}>
                      {item.cheer_count > 0 ? item.cheer_count : "Cheer"}
                    </Text>
                  </Pressable>
                </View>
                <Text style={s.label}>{item.summary}</Text>
                {item.trail_id && (
                  <Pressable onPress={() => p.openTrail(item.trail_id!)}>
                    <Text style={[s.small, { color: sienna }]}>
                      Preview Trail →
                    </Text>
                  </Pressable>
                )}
              </View>
            ))
          )}
        </>
      )}
    </Hub>
  );
}
