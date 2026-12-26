import { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  Image,
  ScrollView,
  Share,
  Platform,
} from "react-native";
import UserPlus from "lucide-react-native/icons/user-plus";
import MessageCircle from "lucide-react-native/icons/message-circle";
import Check from "lucide-react-native/icons/check";
import Copy from "lucide-react-native/icons/copy";
import X from "lucide-react-native/icons/x";
import Heart from "lucide-react-native/icons/heart";
import Calendar from "lucide-react-native/icons/calendar";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Send from "lucide-react-native/icons/send";
import Share2 from "lucide-react-native/icons/share-2";
import MapPin from "lucide-react-native/icons/map-pin";
import Trash2 from "lucide-react-native/icons/trash-2";
import Compass from "lucide-react-native/icons/compass";
import Camera from "lucide-react-native/icons/camera";
import Volume2 from "lucide-react-native/icons/volume-2";
import VolumeX from "lucide-react-native/icons/volume-x";

import { Hub, Avatar, Props, stamp } from "../components/Hub";
import { NpsCampfireIcon } from "../components/NpsSymbols";
import { s, Button, Mineral, shortParkName } from "../components/Field";
import { pine, gold, cream, sienna, ui } from "../theme/tokens";
import { useTrailclaimStore } from "../data/Journal";
import { useAuth } from "../services/supabase/AuthContext";
import { supabase } from "../services/supabase/client";
import {
  createCampfireEvent,
  deleteCampfireEvent,
  deleteEventComment,
  fetchActivityFeed,
  fetchCampfireEvents,
  fetchEventComments,
  fetchRockCollection,
  fetchThreadMessages,
  fetchTrailConditions,
  fetchTrailsInViewport,
  fetchUserHikes,
  markThreadRead,
  postEventComment,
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
  EventComment,
  FriendshipRow,
  HikeRecord,
  RockSpecimen,
  Trail,
  TrailCondition,
  UserProfile,
} from "../types/schema";
import { findBiome } from "../data/biomes";
import {
  playSfx,
  setSoundscapeEnabled,
  syncCampfireCrackle,
} from "../services/audio/soundscape";

const webNoOutline =
  Platform.OS === "web"
    ? ({ outlineStyle: "none" } as Record<string, string>)
    : {};

function nextDayChoices() {
  const out: { key: string; label: string; date: Date }[] = [];
  const now = new Date();
  const tom = new Date(now);
  tom.setDate(now.getDate() + 1);
  out.push({ key: "tom", label: "Tomorrow", date: tom });

  const sat = new Date(now);
  const diffSat = (6 - now.getDay() + 7) % 7 || 7;
  sat.setDate(now.getDate() + diffSat);
  out.push({
    key: "sat",
    label: `Sat ${sat.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
    date: sat,
  });

  const sun = new Date(sat);
  sun.setDate(sat.getDate() + 1);
  out.push({
    key: "sun",
    label: `Sun ${sun.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
    date: sun,
  });

  const nextSat = new Date(sat);
  nextSat.setDate(sat.getDate() + 7);
  out.push({
    key: "nextsat",
    label: `Next Sat ${nextSat.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
    date: nextSat,
  });
  return out;
}

const TIME_CHOICES = [
  { key: "07:30", label: "7:30 AM", hour: 7, min: 30 },
  { key: "08:30", label: "8:30 AM", hour: 8, min: 30 },
  { key: "10:00", label: "10:00 AM", hour: 10, min: 0 },
  { key: "16:00", label: "4:00 PM", hour: 16, min: 0 },
] as const;

const CUSTOM_HOURS = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const CUSTOM_MINS = [0, 15, 30, 45];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function formatHour12(hour: number, min: number): string {
  const ampm = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 || 12;
  return `${h12}:${String(min).padStart(2, "0")} ${ampm}`;
}

function buildMonthGrid(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  return cells;
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function CampfireHubScreen(p: Props) {
  const { user, profile, updateProfile } = useAuth();
  const {
    parks,
    activePark,
    friendships,
    signatureTrails,
    refreshSocialBadges,
    unreadCount,
    pendingFriendCount,
  } = useTrailclaimStore();

  const totalTrailCount = useMemo(
    () => parks.reduce((acc, pk) => acc + pk.trail_count, 0),
    [parks],
  );

  const audioOn = profile?.audio_enabled ?? true;

  // Subtle cedar campfire crackle layered with active biome night ambience
  useEffect(() => {
    void syncCampfireCrackle(audioOn, p.biome);
    return () => {
      void syncCampfireCrackle(false);
    };
  }, [audioOn, p.biome]);

  const [tab, setTab] = useState(p.initialTab ?? 0);

  // Friends, Search, Invite, Public Friend Profile, Live 1-on-1 Chat
  const [searchQ, setSearchQ] = useState("");
  const [searchingHikers, setSearchingHikers] = useState(false);
  const [searchDone, setSearchDone] = useState(false);
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [socialNotice, setSocialNotice] = useState("");
  const [copiedHandle, setCopiedHandle] = useState(false);
  const [viewingFriend, setViewingFriend] = useState<UserProfile | null>(null);
  const [friendHikes, setFriendHikes] = useState<HikeRecord[]>([]);
  const [friendRocks, setFriendRocks] = useState<RockSpecimen[]>([]);
  const [chatFriend, setChatFriend] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  // Events, Regional Filter, Smart Host Picker & Live Comments
  const [events, setEvents] = useState<CampfireEvent[]>([]);
  const [eventScope, setEventScope] = useState<"park" | "all" | "friends">("park");
  const [conditions, setConditions] = useState<TrailCondition[]>([]);
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [evTitle, setEvTitle] = useState("");
  const [evDayKey, setEvDayKey] = useState("sat");
  const [evCustomDate, setEvCustomDate] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [calMonth, setCalMonth] = useState<{ year: number; month: number }>(
    () => {
      const now = new Date();
      return { year: now.getFullYear(), month: now.getMonth() };
    },
  );
  const [evTimeKey, setEvTimeKey] = useState<string>("08:30");
  const [evCustomHour, setEvCustomHour] = useState<number>(9);
  const [evCustomMin, setEvCustomMin] = useState<number>(0);
  const [evNote, setEvNote] = useState("");
  const [evTrailId, setEvTrailId] = useState<string | null>(null);
  const [evTrailQ, setEvTrailQ] = useState("");
  const [evTrailChoices, setEvTrailChoices] = useState<Trail[]>([]);
  const [evVisibility, setEvVisibility] = useState<"friends" | "public">("public");
  const [evErr, setEvErr] = useState("");
  const [openCommentsEventId, setOpenCommentsEventId] = useState<string | null>(null);
  const [commentsByEvent, setCommentsByEvent] = useState<Record<string, EventComment[]>>({});
  const [commentDraft, setCommentDraft] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);

  // Feed: My Crew vs Park Pulse Community Highlights
  const [feedScope, setFeedScope] = useState<"friends" | "park">("friends");
  const [feed, setFeed] = useState<ActivityItem[]>([]);

  const dayChoices = useMemo(() => nextDayChoices(), []);
  const accepted = useMemo(
    () => friendships.filter((f) => f.status === "accepted"),
    [friendships],
  );
  const acceptedIds = useMemo(
    () => accepted.map((f) => f.other_profile.id),
    [accepted],
  );
  const incoming = friendships.filter((f) => f.direction === "incoming");
  const outgoing = friendships.filter((f) => f.direction === "outgoing");

  // Open direct chat thread immediately if deep-linked from a push notification
  useEffect(() => {
    if (!p.initialFriendId) return;
    const match = accepted.find((f) => f.other_profile.id === p.initialFriendId);
    if (match) {
      setTab(0);
      setChatFriend(match.other_profile);
    }
  }, [p.initialFriendId, accepted]);

  const loadTabData = useCallback(async () => {
    if (!user) return;
    if (tab === 1) {
      const [evs, conds] = await Promise.all([
        fetchCampfireEvents(user.id),
        fetchTrailConditions(),
      ]);
      setEvents(evs);
      setConditions(conds);
    } else if (tab === 2) {
      const rows = await fetchActivityFeed(user.id, {
        scope: feedScope,
        parkId: feedScope === "park" ? activePark.park_id : undefined,
        friendIds: feedScope === "friends" ? acceptedIds : undefined,
      });
      setFeed(rows);
    }
  }, [user, tab, feedScope, activePark.park_id, acceptedIds]);

  useEffect(() => {
    void loadTabData();
  }, [loadTabData]);

  // Scoped live trail search inside Create Event form (defaults to user's active park!)
  useEffect(() => {
    if (!creatingEvent) return;
    const q = evTrailQ.trim();
    const timer = setTimeout(() => {
      void fetchTrailsInViewport({
        search: q,
        parkId: q ? "" : activePark.park_id,
        limit: 8,
      }).then((rows) => {
        if (rows.length) setEvTrailChoices(rows);
        else {
          setEvTrailChoices(
            signatureTrails
              .filter((t) => t.park_id === activePark.park_id)
              .slice(0, 6),
          );
        }
      });
    }, q ? 200 : 20);
    return () => clearTimeout(timer);
  }, [creatingEvent, evTrailQ, activePark.park_id, signatureTrails]);

  // Load real hiker search results with honest loading & empty state
  useEffect(() => {
    if (!user) return;
    const q = searchQ.trim();
    if (!q) {
      setSearchResults([]);
      setSearchingHikers(false);
      setSearchDone(false);
      return;
    }
    setSearchingHikers(true);
    setSearchDone(false);
    const t = setTimeout(() => {
      void searchHikerProfiles(q, user.id).then((rows) => {
        setSearchResults(rows);
        setSearchingHikers(false);
        setSearchDone(true);
      });
    }, 240);
    return () => clearTimeout(t);
  }, [searchQ, user]);

  // Load Friend Public Profile (curated trails + Trophy Case ONLY, never private custom walks)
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

  // Load + Realtime subscribe to 1-on-1 DM thread
  useEffect(() => {
    if (!user || !chatFriend || !supabase) return;
    let alive = true;
    void fetchThreadMessages(user.id, chatFriend.id).then((rows) => {
      if (!alive) return;
      setMessages(rows);
      void markThreadRead(user.id, chatFriend.id).then(() =>
        refreshSocialBadges(),
      );
    });

    const channel = supabase
      .channel(`dm-${user.id}-${chatFriend.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `recipient_id=eq.${user.id}`,
        },
        (payload) => {
          const msg = payload.new as DirectMessage;
          if (msg.sender_id !== chatFriend.id) return;
          playSfx("message");
          setMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
          );
          void markThreadRead(user.id, chatFriend.id).then(() =>
            refreshSocialBadges(),
          );
        },
      )
      .subscribe();

    return () => {
      alive = false;
      void supabase?.removeChannel(channel);
    };
  }, [user, chatFriend, refreshSocialBadges]);

  async function shareInvite(targetLabel?: string) {
    const handleTag = profile?.handle ? `@${profile.handle}` : "me";
    const msg = targetLabel
      ? `Hey ${targetLabel}! Come hike with me on Trailclaim — add ${handleTag} in Campfire: https://trailclaim.vercel.app`
      : `Come claim trails & hunt real rocks with me on Trailclaim — add ${handleTag} in Campfire: https://trailclaim.vercel.app`;
    playSfx("tap");
    try {
      if (Platform.OS === "web") {
        if (typeof navigator !== "undefined" && navigator.clipboard) {
          await navigator.clipboard.writeText(msg);
          setSocialNotice("Invite message copied to clipboard!");
          return;
        }
      }
      await Share.share({ message: msg, title: "Join me on Trailclaim" });
    } catch {
      setSocialNotice(`Share your handle ${handleTag} with friends!`);
    }
  }

  async function copyMyHandle() {
    if (!profile?.handle) return;
    playSfx("tap");
    const tag = `@${profile.handle}`;
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(tag);
      } else {
        await Share.share({ message: `Add me on Trailclaim: ${tag}` });
      }
      setCopiedHandle(true);
      setTimeout(() => setCopiedHandle(false), 1800);
    } catch {
      // ignore
    }
  }

  async function handleAddFriend(target: UserProfile) {
    if (!profile) return;
    setSocialNotice("");
    const res = await sendFriendRequest(profile, target.id);
    if (res.error) {
      setSocialNotice(res.error);
    } else {
      playSfx("tap");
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

  const resolvedEventDate = useMemo(() => {
    const base =
      evDayKey === "custom"
        ? new Date(evCustomDate)
        : new Date((dayChoices.find((d) => d.key === evDayKey) ?? dayChoices[1]).date);
    if (evTimeKey === "custom") {
      base.setHours(evCustomHour, evCustomMin, 0, 0);
    } else {
      const t = TIME_CHOICES.find((x) => x.key === evTimeKey) ?? TIME_CHOICES[1];
      base.setHours(t.hour, t.min, 0, 0);
    }
    return base;
  }, [evDayKey, evCustomDate, dayChoices, evTimeKey, evCustomHour, evCustomMin]);

  async function handleCreateEvent() {
    if (!user || !evTitle.trim()) {
      setEvErr("Enter an event title.");
      return;
    }
    setEvErr("");
    const dt = resolvedEventDate;

    const trail =
      evTrailChoices.find((t) => t.id === evTrailId) ??
      signatureTrails.find((t) => t.id === evTrailId);
    const res = await createCampfireEvent({
      hostId: user.id,
      title: evTitle,
      trailId: trail?.id ?? null,
      parkId: trail?.park_id ?? activePark.park_id,
      startsAtIso: dt.toISOString(),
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
      setEvTrailQ("");
      await loadTabData();
    }
  }

  async function openEventComments(eventId: string) {
    playSfx("tap");
    if (openCommentsEventId === eventId) {
      setOpenCommentsEventId(null);
      return;
    }
    setOpenCommentsEventId(eventId);
    setCommentDraft("");
    const rows = await fetchEventComments(eventId);
    setCommentsByEvent((prev) => ({ ...prev, [eventId]: rows }));
  }

  async function submitEventComment(ev: CampfireEvent) {
    if (!profile || !commentDraft.trim() || commentBusy) return;
    setCommentBusy(true);
    const body = commentDraft.trim();
    setCommentDraft("");
    const res = await postEventComment({
      myProfile: profile,
      event: ev,
      body,
    });
    setCommentBusy(false);
    if (res.comment) {
      playSfx("message");
      setCommentsByEvent((prev) => ({
        ...prev,
        [ev.id]: [...(prev[ev.id] ?? []), res.comment!],
      }));
    }
  }

  async function shareEventInvite(ev: CampfireEvent) {
    playSfx("tap");
    const msg = `Join our Trailclaim hike: "${ev.title}" on ${stamp(ev.starts_at)}${ev.trail_name ? ` at ${ev.trail_name}` : ""} — RSVP on https://trailclaim.vercel.app`;
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(msg);
        return;
      }
      await Share.share({ message: msg, title: ev.title });
    } catch {
      // ignore
    }
  }

  const filteredEvents = useMemo(() => {
    if (eventScope === "friends") {
      return events.filter((ev) => ev.visibility === "friends");
    }
    if (eventScope === "park") {
      return events.filter(
        (ev) => !ev.park_id || ev.park_id === activePark.park_id,
      );
    }
    return events;
  }, [events, eventScope, activePark.park_id]);

  const chatBadge = unreadCount + pendingFriendCount;
  const parkShort = shortParkName(activePark.name);

  return (
    <Hub
      {...p}
      kind="Campfire"
      action={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            audioOn ? "Mute campfire soundscape" : "Unmute campfire soundscape"
          }
          onPress={() => {
            const next = !audioOn;
            setSoundscapeEnabled(next);
            void syncCampfireCrackle(next, p.biome);
            void updateProfile({ audio_enabled: next });
          }}
          style={{
            backgroundColor: audioOn ? "#1a3326e6" : "#1a3326b0",
            borderRadius: 22,
            paddingHorizontal: 11,
            minHeight: 40,
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            borderWidth: 1,
            borderColor: audioOn ? "#d4a02466" : "#ffffff28",
          }}
        >
          {audioOn ? (
            <Volume2 size={16} color={gold} />
          ) : (
            <VolumeX size={16} color="#b8c4b9" />
          )}
          <Text
            numberOfLines={1}
            style={{ fontFamily: ui, fontSize: 11, color: cream }}
          >
            {audioOn ? "Fire" : "Muted"}
          </Text>
        </Pressable>
      }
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
      {/* TAB 0: FRIENDS, 1-TAP INVITE, PUBLIC PROFILES & REAL-TIME 1-ON-1 CHAT */}
      {tab === 0 &&
        (chatFriend ? (
          <>
            <View style={s.between}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setChatFriend(null)}
                style={{ minHeight: 38, justifyContent: "center" }}
              >
                <Text style={[s.label, { color: sienna }]}>← Friends</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setViewingFriend(chatFriend);
                  setChatFriend(null);
                }}
                style={[s.row, { gap: 7, minHeight: 38 }]}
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
                <Text
                  style={[s.small, { textAlign: "center", paddingVertical: 20 }]}
                >
                  Say hi to {chatFriend.display_name}! They'll get a live push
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
                style={[s.box, s.label, { flex: 1, paddingVertical: 11 }, webNoOutline]}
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
          <>
            <Pressable
              accessibilityRole="button"
              onPress={() => setViewingFriend(null)}
              style={{ minHeight: 38, justifyContent: "center" }}
            >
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
                  {viewingFriend.handle ? `@${viewingFriend.handle} · ` : ""}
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
              <View style={s.box}>
                <Text style={s.small}>
                  No public curated trail hikes logged yet.
                </Text>
              </View>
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
                      {h.distance_mi.toFixed(1)} mi · +
                      {h.elevation_gain_ft.toLocaleString()} ft ·{" "}
                      {h.gps_verified ? "GPS Verified ✓" : "Partial"}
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
              <View style={s.box}>
                <Text style={s.small}>No rock specimens logged yet.</Text>
              </View>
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
          <>
            <View style={s.between}>
              <Text style={s.title}>Friends & Chat</Text>
              {profile?.handle && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Copy my handle"
                  onPress={() => void copyMyHandle()}
                  style={[
                    s.row,
                    {
                      backgroundColor: "#efe9dc",
                      borderRadius: 16,
                      paddingHorizontal: 10,
                      minHeight: 34,
                      gap: 5,
                    },
                  ]}
                >
                  <Text style={[s.small, { color: pine, fontSize: 12 }]}>
                    {copiedHandle ? "Copied ✓" : `@${profile.handle}`}
                  </Text>
                  <Copy size={12} color={pine} />
                </Pressable>
              )}
            </View>

            {/* Clean Search Box with Clear Button + Honest Feedback */}
            <View style={[s.box, s.row, { paddingVertical: 8, paddingHorizontal: 12 }]}>
              <TextInput
                accessibilityLabel="Find hikers by handle or name"
                value={searchQ}
                onChangeText={setSearchQ}
                placeholder="Find hikers by @handle or name..."
                placeholderTextColor="#5d675d"
                autoCapitalize="none"
                style={[s.label, { flex: 1, minHeight: 34 }, webNoOutline]}
              />
              {searchQ.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  onPress={() => setSearchQ("")}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: "#e8e3d6",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <X size={14} color={pine} />
                </Pressable>
              )}
            </View>

            {!!socialNotice && (
              <View
                style={[
                  s.box,
                  { backgroundColor: "#fff8e8", borderColor: gold, padding: 11 },
                ]}
              >
                <Text style={[s.small, { color: pine }]}>{socialNotice}</Text>
              </View>
            )}

            {searchingHikers && (
              <Text style={s.small}>Searching hikers...</Text>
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
                          <Text style={s.small}>
                            {u.handle ? `@${u.handle}` : "Trailclaim Hiker"}
                          </Text>
                        </View>
                      </View>
                      <Button
                        name={already ? "Connected" : "Add"}
                        icon={already ? undefined : <UserPlus size={14} color={pine} />}
                        color={already ? "#e8e4d8" : gold}
                        disabled={already}
                        style={{ minHeight: 38, paddingHorizontal: 14 }}
                        on={() => void handleAddFriend(u)}
                      />
                    </View>
                  );
                })}
              </View>
            )}

            {/* Honest Zero-Result Feedback + 1-Tap Invite Fallback! */}
            {searchDone && !searchingHikers && searchResults.length === 0 && (
              <View style={[s.box, { backgroundColor: "#fffaf0", borderColor: "#d4a02455" }]}>
                <Text style={s.label}>
                  No hiker found for "{searchQ.trim()}"
                </Text>
                <Text style={s.small}>
                  They may not have a Trailclaim account yet—send them a 1-tap
                  invite with your handle!
                </Text>
                <Button
                  name={`Invite "${searchQ.trim()}" to Trailclaim`}
                  icon={<Share2 size={16} color={pine} />}
                  color={gold}
                  on={() => void shareInvite(searchQ.trim())}
                />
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
                          {req.other_profile.handle
                            ? `@${req.other_profile.handle}`
                            : "Hiker"}
                        </Text>
                      </View>
                    </View>
                    <View style={s.row}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Accept request"
                        onPress={() => void handleRespond(req, true)}
                        style={{
                          backgroundColor: gold,
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Check size={16} color={pine} />
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Decline request"
                        onPress={() => void handleRespond(req, false)}
                        style={{
                          backgroundColor: "#efe5dc",
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          alignItems: "center",
                          justifyContent: "center",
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
              <View style={[s.box, { gap: 11 }]}>
                <Text style={s.label}>Bring Your Hiking Crew to Campfire</Text>
                <Text style={s.small}>
                  Search a friend's @handle above or share your invite link to
                  swap trails, rock finds, and live messages with push
                  notifications.
                </Text>
                <Button
                  name="Invite a Friend"
                  icon={<Share2 size={17} color={pine} />}
                  color={gold}
                  on={() => void shareInvite()}
                />
              </View>
            ) : (
              <>
                {accepted.map((f) => (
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
                          {f.other_profile.handle
                            ? `@${f.other_profile.handle}`
                            : "Hiker"}{" "}
                          · Tap for Profile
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
                          minHeight: 38,
                          paddingHorizontal: 13,
                          borderRadius: 19,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 5,
                        }}
                      >
                        <MessageCircle size={15} color={pine} />
                        <Text style={[s.label, { fontSize: 12.5 }]}>Chat</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Remove friend"
                        onPress={() =>
                          void removeFriend(f.id).then(() =>
                            refreshSocialBadges(),
                          )
                        }
                        style={{
                          width: 36,
                          height: 36,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Trash2 size={15} color="#7b867b" />
                      </Pressable>
                    </View>
                  </View>
                ))}
                <Button
                  name="Invite Another Friend"
                  icon={<Share2 size={16} color={pine} />}
                  color={cream}
                  style={{ borderWidth: 1, borderColor: "#1a33262e" }}
                  on={() => void shareInvite()}
                />
              </>
            )}

            {outgoing.length > 0 && (
              <Text style={s.small}>
                Pending sent:{" "}
                {outgoing.map((o) => o.other_profile.display_name).join(", ")}
              </Text>
            )}
          </>
        ))}

      {/* TAB 1: REGIONAL MEETUP BOARD + EASY HOST FORM + LIVE COMMENTS */}
      {tab === 1 && (
        <>
          <View style={s.between}>
            <View style={[s.row, { gap: 7 }]}>
              <NpsCampfireIcon size={20} color={sienna} />
              <Text style={s.title}>Meetups & Events</Text>
            </View>
            <Button
              name={creatingEvent ? "Cancel" : "+ Host Hike"}
              color={creatingEvent ? cream : gold}
              style={{
                minHeight: 40,
                paddingHorizontal: 14,
                borderWidth: creatingEvent ? 1 : 0,
                borderColor: "#1a33262e",
              }}
              on={() => setCreatingEvent((v) => !v)}
            />
          </View>

          {!creatingEvent && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 7 }}
            >
              {(
                [
                  ["park", `${parkShort} Local`],
                  ["all", "All Regions"],
                  ["friends", "Friends Only"],
                ] as const
              ).map(([key, label]) => {
                const on = eventScope === key;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    onPress={() => {
                      playSfx("tap");
                      setEventScope(key);
                    }}
                    style={{
                      backgroundColor: on ? pine : "#e8e3d6",
                      borderRadius: 18,
                      paddingHorizontal: 13,
                      minHeight: 36,
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: ui,
                        fontSize: 12,
                        color: on ? cream : pine,
                      }}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {creatingEvent && (
            <View style={[s.box, { gap: 11 }]}>
              <Text style={s.sub}>Host a Trail Meetup</Text>
              <TextInput
                value={evTitle}
                onChangeText={setEvTitle}
                placeholder={`e.g. Saturday Morning Walk in ${parkShort}`}
                placeholderTextColor="#616d64"
                style={[s.box, s.label, { padding: 12 }, webNoOutline]}
              />

              {/* Fast 2-Tap Day & Time Pickers + Full Custom Date Calendar */}
              <View style={{ gap: 8 }}>
                <View style={s.between}>
                  <Text style={s.kicker}>WHEN</Text>
                  <Text style={[s.small, { color: pine, fontSize: 11.5 }]}>
                    {resolvedEventDate.toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}{" "}
                    ·{" "}
                    {resolvedEventDate.toLocaleTimeString("en-US", {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </Text>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 7 }}
                >
                  {dayChoices.map((d) => {
                    const on = evDayKey === d.key;
                    return (
                      <Pressable
                        key={d.key}
                        onPress={() => {
                          playSfx("tap");
                          setEvDayKey(d.key);
                        }}
                        style={{
                          backgroundColor: on ? pine : "#efeae0",
                          borderRadius: 16,
                          paddingHorizontal: 12,
                          minHeight: 36,
                          justifyContent: "center",
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: ui,
                            fontSize: 11.5,
                            color: on ? cream : pine,
                          }}
                        >
                          {d.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Pick custom date"
                    onPress={() => {
                      playSfx("tap");
                      setEvDayKey("custom");
                      setCalMonth({
                        year: evCustomDate.getFullYear(),
                        month: evCustomDate.getMonth(),
                      });
                    }}
                    style={{
                      backgroundColor: evDayKey === "custom" ? pine : "#efeae0",
                      borderRadius: 16,
                      paddingHorizontal: 12,
                      minHeight: 36,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      borderWidth: 1,
                      borderColor: evDayKey === "custom" ? gold : "#1a332624",
                    }}
                  >
                    <Calendar
                      size={13}
                      color={evDayKey === "custom" ? gold : pine}
                    />
                    <Text
                      style={{
                        fontFamily: ui,
                        fontSize: 11.5,
                        color: evDayKey === "custom" ? cream : pine,
                      }}
                    >
                      {evDayKey === "custom"
                        ? evCustomDate.toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })
                        : "+ Pick Date"}
                    </Text>
                  </Pressable>
                </ScrollView>

                {/* Inline Interactive Calendar when + Pick Date is active */}
                {evDayKey === "custom" && (() => {
                  const todayStart = new Date();
                  todayStart.setHours(0, 0, 0, 0);
                  const cells = buildMonthGrid(calMonth.year, calMonth.month);
                  const monthTitle = new Date(
                    calMonth.year,
                    calMonth.month,
                    1,
                  ).toLocaleDateString("en-US", {
                    month: "long",
                    year: "numeric",
                  });
                  const isCurrentMonth =
                    calMonth.year === todayStart.getFullYear() &&
                    calMonth.month === todayStart.getMonth();

                  return (
                    <View
                      style={{
                        backgroundColor: "#f6f1e6",
                        borderRadius: 14,
                        padding: 10,
                        borderWidth: 1,
                        borderColor: "#1a332620",
                        gap: 8,
                      }}
                    >
                      <View style={s.between}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Previous month"
                          disabled={isCurrentMonth}
                          onPress={() => {
                            playSfx("tap");
                            setCalMonth((m) =>
                              m.month === 0
                                ? { year: m.year - 1, month: 11 }
                                : { year: m.year, month: m.month - 1 },
                            );
                          }}
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 16,
                            backgroundColor: "#e8e3d6",
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: isCurrentMonth ? 0.35 : 1,
                          }}
                        >
                          <ChevronLeft size={16} color={pine} />
                        </Pressable>
                        <Text style={[s.label, { fontSize: 13.5 }]}>
                          {monthTitle}
                        </Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Next month"
                          onPress={() => {
                            playSfx("tap");
                            setCalMonth((m) =>
                              m.month === 11
                                ? { year: m.year + 1, month: 0 }
                                : { year: m.year, month: m.month + 1 },
                            );
                          }}
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 16,
                            backgroundColor: "#e8e3d6",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <ChevronRight size={16} color={pine} />
                        </Pressable>
                      </View>

                      <View style={{ flexDirection: "row" }}>
                        {WEEKDAYS.map((wd) => (
                          <Text
                            key={wd}
                            style={{
                              flex: 1,
                              textAlign: "center",
                              fontFamily: ui,
                              fontSize: 10,
                              color: "#6b776b",
                            }}
                          >
                            {wd}
                          </Text>
                        ))}
                      </View>

                      <View
                        style={{
                          flexDirection: "row",
                          flexWrap: "wrap",
                        }}
                      >
                        {cells.map((cell, idx) => {
                          if (!cell) {
                            return (
                              <View
                                key={`empty-${idx}`}
                                style={{ width: "14.28%", height: 34 }}
                              />
                            );
                          }
                          const isPast = cell.getTime() < todayStart.getTime();
                          const isPicked = isSameCalendarDay(cell, evCustomDate);
                          const isToday = isSameCalendarDay(cell, todayStart);
                          return (
                            <Pressable
                              key={cell.toISOString()}
                              accessibilityRole="button"
                              accessibilityLabel={cell.toDateString()}
                              disabled={isPast}
                              onPress={() => {
                                playSfx("tap");
                                setEvCustomDate(cell);
                              }}
                              style={{
                                width: "14.28%",
                                height: 34,
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <View
                                style={{
                                  width: 30,
                                  height: 30,
                                  borderRadius: 15,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  backgroundColor: isPicked
                                    ? gold
                                    : isToday
                                      ? "#e2dccd"
                                      : "transparent",
                                  opacity: isPast ? 0.3 : 1,
                                }}
                              >
                                <Text
                                  style={{
                                    fontFamily: ui,
                                    fontSize: 12,
                                    color: pine,
                                    fontWeight: isPicked ? "700" : "500",
                                  }}
                                >
                                  {cell.getDate()}
                                </Text>
                              </View>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                })()}

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 7 }}
                >
                  {TIME_CHOICES.map((t) => {
                    const on = evTimeKey === t.key;
                    return (
                      <Pressable
                        key={t.key}
                        onPress={() => {
                          playSfx("tap");
                          setEvTimeKey(t.key);
                        }}
                        style={{
                          backgroundColor: on ? gold : "#efeae0",
                          borderRadius: 16,
                          paddingHorizontal: 12,
                          minHeight: 34,
                          justifyContent: "center",
                        }}
                      >
                        <Text style={{ fontFamily: ui, fontSize: 11.5, color: pine }}>
                          {t.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Pick custom time"
                    onPress={() => {
                      playSfx("tap");
                      setEvTimeKey("custom");
                    }}
                    style={{
                      backgroundColor: evTimeKey === "custom" ? gold : "#efeae0",
                      borderRadius: 16,
                      paddingHorizontal: 12,
                      minHeight: 34,
                      justifyContent: "center",
                      borderWidth: 1,
                      borderColor: evTimeKey === "custom" ? pine : "#1a332620",
                    }}
                  >
                    <Text style={{ fontFamily: ui, fontSize: 11.5, color: pine }}>
                      {evTimeKey === "custom"
                        ? formatHour12(evCustomHour, evCustomMin)
                        : "Custom Time"}
                    </Text>
                  </Pressable>
                </ScrollView>

                {evTimeKey === "custom" && (
                  <View
                    style={{
                      backgroundColor: "#f6f1e6",
                      borderRadius: 12,
                      padding: 9,
                      gap: 7,
                      borderWidth: 1,
                      borderColor: "#1a33261a",
                    }}
                  >
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 6 }}
                    >
                      {CUSTOM_HOURS.map((h) => {
                        const on = evCustomHour === h;
                        const h12 = h % 12 || 12;
                        const suf = h >= 12 ? "PM" : "AM";
                        return (
                          <Pressable
                            key={h}
                            onPress={() => {
                              playSfx("tap");
                              setEvCustomHour(h);
                            }}
                            style={{
                              backgroundColor: on ? pine : "#e8e3d6",
                              borderRadius: 12,
                              paddingHorizontal: 10,
                              minHeight: 30,
                              justifyContent: "center",
                            }}
                          >
                            <Text
                              style={{
                                fontFamily: ui,
                                fontSize: 11,
                                color: on ? cream : pine,
                              }}
                            >
                              {h12} {suf}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                    <View style={[s.row, { gap: 6 }]}>
                      {CUSTOM_MINS.map((m) => {
                        const on = evCustomMin === m;
                        return (
                          <Pressable
                            key={m}
                            onPress={() => {
                              playSfx("tap");
                              setEvCustomMin(m);
                            }}
                            style={{
                              flex: 1,
                              backgroundColor: on ? gold : "#e8e3d6",
                              borderRadius: 12,
                              minHeight: 30,
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Text
                              style={{
                                fontFamily: ui,
                                fontSize: 11.5,
                                color: pine,
                              }}
                            >
                              :{String(m).padStart(2, "0")}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}
              </View>

              <TextInput
                value={evNote}
                onChangeText={setEvNote}
                placeholder="Meetup spot & gear (e.g. Main lot, 2L water)"
                placeholderTextColor="#616d64"
                style={[s.box, s.label, { padding: 12 }, webNoOutline]}
              />

              <View style={s.row}>
                {(["public", "friends"] as const).map((vis) => (
                  <Pressable
                    key={vis}
                    onPress={() => setEvVisibility(vis)}
                    style={[
                      s.pill,
                      {
                        backgroundColor:
                          evVisibility === vis ? pine : "#e8e3d6",
                        minHeight: 36,
                        justifyContent: "center",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        s.small,
                        { color: evVisibility === vis ? cream : pine },
                      ]}
                    >
                      {vis === "public" ? "Public Community" : "Friends Only"}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* Live Scoped Trail Picker (Active Park Default + Search All Trails) */}
              <View style={{ gap: 7 }}>
                <Text style={s.kicker}>
                  ATTACH A TRAIL IN {parkShort.toUpperCase()} (OR SEARCH ALL{" "}
                  {totalTrailCount.toLocaleString()})
                </Text>
                <TextInput
                  value={evTrailQ}
                  onChangeText={setEvTrailQ}
                  placeholder={`Search ${parkShort} or any trail...`}
                  placeholderTextColor="#616d64"
                  style={[s.box, s.label, { padding: 10, fontSize: 13 }, webNoOutline]}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 7 }}
                >
                  {evTrailChoices.map((t) => {
                    const on = evTrailId === t.id;
                    return (
                      <Pressable
                        key={t.id}
                        onPress={() =>
                          setEvTrailId((cur) => (cur === t.id ? null : t.id))
                        }
                        style={{
                          backgroundColor: on ? gold : "#efe9dc",
                          borderRadius: 16,
                          paddingHorizontal: 11,
                          minHeight: 34,
                          justifyContent: "center",
                        }}
                      >
                        <Text style={[s.small, { color: pine, fontSize: 11.5 }]}>
                          {t.name.split(" via ")[0]} ({t.distance_mi.toFixed(1)} mi)
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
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

          {!filteredEvents.length ? (
            <View style={[s.box, { gap: 10 }]}>
              <Text style={s.label}>
                No upcoming meetups in{" "}
                {eventScope === "park"
                  ? parkShort
                  : eventScope === "friends"
                    ? "your crew"
                    : "any park"}{" "}
                yet
              </Text>
              <Text style={s.small}>
                Host a casual weekend trail hike or rock walk—friends and local
                hikers can RSVP and chat right on the event card.
              </Text>
              <Button
                name="+ Host First Meetup"
                color={gold}
                on={() => setCreatingEvent(true)}
              />
            </View>
          ) : (
            filteredEvents.map((ev) => {
              const commentsOpen = openCommentsEventId === ev.id;
              const evComments = commentsByEvent[ev.id] ?? [];
              return (
                <View key={ev.id} style={[s.box, { gap: 9 }]}>
                  <View style={s.between}>
                    <Text style={s.kicker}>
                      {ev.visibility === "friends" ? "FRIENDS" : "COMMUNITY"} ·{" "}
                      {stamp(ev.starts_at)}
                    </Text>
                    <View style={[s.row, { gap: 6 }]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Share event"
                        onPress={() => void shareEventInvite(ev)}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 16,
                          backgroundColor: "#efe9dc",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Share2 size={14} color={pine} />
                      </Pressable>
                      {ev.host_id === user?.id && (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Delete event"
                          onPress={() =>
                            void deleteCampfireEvent(ev.id).then(() =>
                              loadTabData(),
                            )
                          }
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 16,
                            backgroundColor: "#f3e3db",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Trash2 size={14} color={sienna} />
                        </Pressable>
                      )}
                    </View>
                  </View>

                  <Text style={s.sub}>{ev.title}</Text>
                  <Text style={s.small}>
                    Hosted by {ev.host_name} · {ev.rsvp_count} going
                    {ev.trail_name ? ` · ${ev.trail_name.split(" via ")[0]}` : ""}
                  </Text>
                  {!!ev.meetup_note && (
                    <Text style={s.small}>{ev.meetup_note}</Text>
                  )}

                  <View style={s.row}>
                    <Button
                      name={ev.user_going ? "Going ✓" : "RSVP"}
                      icon={
                        <Calendar
                          size={15}
                          color={ev.user_going ? pine : cream}
                        />
                      }
                      color={ev.user_going ? gold : pine}
                      style={{ flex: 1 }}
                      on={() => {
                        if (!profile) return;
                        playSfx("tap");
                        void toggleEventRsvp(profile, ev).then(() =>
                          loadTabData(),
                        );
                      }}
                    />
                    <Button
                      name={commentsOpen ? "Hide Chat" : "Discuss"}
                      icon={<MessageCircle size={15} color={pine} />}
                      color={cream}
                      style={{
                        borderWidth: 1,
                        borderColor: "#1a33262e",
                        paddingHorizontal: 14,
                      }}
                      on={() => void openEventComments(ev.id)}
                    />
                    {ev.trail_id && (
                      <Button
                        name="Trail"
                        icon={<MapPin size={15} color={pine} />}
                        color={cream}
                        style={{
                          borderWidth: 1,
                          borderColor: "#1a33262e",
                          paddingHorizontal: 12,
                        }}
                        on={() => p.openTrail(ev.trail_id!)}
                      />
                    )}
                  </View>

                  {/* Live Event Comments Thread */}
                  {commentsOpen && (
                    <View
                      style={{
                        marginTop: 4,
                        paddingTop: 10,
                        borderTopWidth: 1,
                        borderColor: "#1a33261a",
                        gap: 8,
                      }}
                    >
                      <Text style={s.kicker}>
                        MEETUP DISCUSSION ({evComments.length})
                      </Text>
                      {!evComments.length ? (
                        <Text style={s.small}>
                          Ask about parking, pace, or carpooling below.
                        </Text>
                      ) : (
                        evComments.map((c) => (
                          <View
                            key={c.id}
                            style={[
                              s.between,
                              {
                                backgroundColor: "#f7f3ea",
                                borderRadius: 12,
                                padding: 9,
                                alignItems: "flex-start",
                              },
                            ]}
                          >
                            <View style={{ flex: 1, gap: 2 }}>
                              <Text style={[s.label, { fontSize: 12.5 }]}>
                                {c.author_name}{" "}
                                <Text style={[s.small, { fontSize: 10.5 }]}>
                                  · {stamp(c.created_at)}
                                </Text>
                              </Text>
                              <Text style={s.small}>{c.body}</Text>
                            </View>
                            {(c.user_id === user?.id || ev.host_id === user?.id) && (
                              <Pressable
                                accessibilityLabel="Delete comment"
                                onPress={() =>
                                  void deleteEventComment(c.id).then(() =>
                                    setCommentsByEvent((prev) => ({
                                      ...prev,
                                      [ev.id]: (prev[ev.id] ?? []).filter(
                                        (x) => x.id !== c.id,
                                      ),
                                    })),
                                  )
                                }
                                style={{ padding: 4 }}
                              >
                                <Trash2 size={13} color="#7c877c" />
                              </Pressable>
                            )}
                          </View>
                        ))
                      )}
                      <View style={s.row}>
                        <TextInput
                          value={commentDraft}
                          onChangeText={setCommentDraft}
                          placeholder="Add a comment..."
                          placeholderTextColor="#616d64"
                          style={[
                            s.box,
                            s.label,
                            { flex: 1, paddingVertical: 9, fontSize: 13 },
                            webNoOutline,
                          ]}
                          onSubmitEditing={() => void submitEventComment(ev)}
                        />
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Post comment"
                          disabled={commentBusy || !commentDraft.trim()}
                          onPress={() => void submitEventComment(ev)}
                          style={{
                            backgroundColor: gold,
                            width: 40,
                            height: 40,
                            borderRadius: 20,
                            alignItems: "center",
                            justifyContent: "center",
                            opacity:
                              commentBusy || !commentDraft.trim() ? 0.5 : 1,
                          }}
                        >
                          <Send size={15} color={pine} />
                        </Pressable>
                      </View>
                    </View>
                  )}
                </View>
              );
            })
          )}

          <Text style={s.sub}>Recent Trail Conditions</Text>
          {!conditions.length ? (
            <View style={[s.box, { gap: 8 }]}>
              <Text style={s.label}>All Clear — No Recent Hazards</Text>
              <Text style={s.small}>
                Spot mud, snow, or a fallen tree on your hike? Post a quick
                update directly from any Trail Preview to help other hikers.
              </Text>
              <Button
                name="Browse Trails"
                color={cream}
                style={{ borderWidth: 1, borderColor: "#1a33262e" }}
                on={() => p.navigate?.("Trailhead")}
              />
            </View>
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

      {/* TAB 2: MY CREW vs PARK PULSE COMMUNITY HIGHLIGHTS + ZERO DEAD ENDS */}
      {tab === 2 && (
        <>
          <Text style={s.title}>Trail Pulse</Text>
          <View style={s.row}>
            {(
              [
                ["friends", "My Crew"],
                ["park", `${parkShort} Pulse`],
              ] as const
            ).map(([key, label]) => {
              const on = feedScope === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  onPress={() => {
                    playSfx("tap");
                    setFeedScope(key);
                  }}
                  style={{
                    flex: 1,
                    backgroundColor: on ? pine : "#e8e3d6",
                    borderRadius: 18,
                    minHeight: 38,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: ui,
                      fontSize: 12.5,
                      color: on ? cream : pine,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={s.small}>
            {feedScope === "friends"
              ? "Verified trail claims and rare rock finds from you and your friends."
              : `Public trail claims and rare mineral finds shared by hikers across ${parkShort}.`}
          </Text>

          {!feed.length ? (
            <View style={[s.box, { gap: 11 }]}>
              <Text style={s.label}>
                {feedScope === "friends"
                  ? "Be the First Milestone in Your Crew"
                  : `Be the First Highlight in ${parkShort}`}
              </Text>
              <Text style={s.small}>
                Claim a trail or scan an uncommon rock to light up the feed with
                your first real milestone.
              </Text>
              <View style={s.row}>
                <Button
                  name="Explore Trails"
                  icon={<Compass size={16} color={pine} />}
                  color={gold}
                  style={{ flex: 1 }}
                  on={() => p.navigate?.("Trailhead")}
                />
                <Button
                  name="Scan Rock"
                  icon={<Camera size={16} color={cream} />}
                  style={{ flex: 1 }}
                  on={() => p.navigate?.("Rocks")}
                />
              </View>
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
                    accessibilityRole="button"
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
                        minHeight: 36,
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
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => p.openTrail(item.trail_id!)}
                    style={{ minHeight: 34, justifyContent: "center" }}
                  >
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
