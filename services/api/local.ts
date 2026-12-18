import AsyncStorage from "@react-native-async-storage/async-storage";
import { parks, trails } from "../../data/seed";
import { regional } from "../../data/minerals";
import type {
  TrailclaimAPI,
  Snapshot,
  VerifiedEntry,
  PendingRockScan,
} from "./index";
const key = "trailclaim:local:v3";
const day = 86400000;
const ago = (n: number) => Date.now() - n * day;
export const events = [
  {
    id: "quartz",
    name: "Winter Quartz Walk — Ohio",
    host: "Deborah",
    detail: "Ledges Shelter · 9:00 AM ET",
    count: 12,
    trail: "ledges",
    days: 5,
  },
  {
    id: "ridge",
    name: "Angeles NF · Ridge Meetup",
    host: "Maya",
    detail: "Sam Merrill Trailhead · 7:30 AM PT",
    count: 8,
    trail: "echo",
    days: 12,
  },
];
export const contacts = ["Deborah", "Maya", "Theo", "Jun"];
function fixture(
  hiker: string,
  trailId: string,
  days: number,
  minutes: number,
): VerifiedEntry {
  return {
    source: "fixture",
    hiker,
    trailId,
    date: ago(days),
    seconds: minutes * 60,
  };
}
// App is 100% free during the initial growth window — unlimited scans for all hikers.
const remaining = (_state: Snapshot) => Infinity;
function allowed(s: Snapshot, id: string) {
  return (
    id === "crew" ||
    events.some((e) => e.id === id) ||
    id === "Deborah" ||
    s.requests[id] === "accepted"
  );
}
export const local: TrailclaimAPI = {
  async load(parkId) {
    const saved = await AsyncStorage.getItem(key);
    if (saved)
      return {
        createdAt: Date.now(),
        pending_rock_scans: [],
        offline_packs: [],
        ...JSON.parse(saved),
      };
    const previous = JSON.parse(
      (await AsyncStorage.getItem("trailclaim:field-journal:v1")) ?? "[]",
    );
    return {
      ...local.fallback(previous[0]?.trail?.park_id ?? parkId),
      history: previous,
    };
  },
  fallback(parkId) {
    return {
      createdAt: Date.now(),
      parkId,
      history: [],
      scans: [],
      pass: true,
      going: [],
      real_rock_collection: [],
      pending_rock_scans: [],
      offline_packs: [],
      registry: [
        fixture("Maya", "baden-powell", 0.04, 261),
        fixture("Deborah", "ledges", 0.1, 49),
        fixture("Theo", "echo", 0.3, 151),
        fixture("Maya", "brandywine", 2, 36),
        fixture("Deborah", "blue-hen", 4, 79),
        fixture("Maya", "echo", 12, 144),
        fixture("Lee", "echo", 28, 154),
        fixture("Jun", "eaton", 98, 105),
      ],
      conditions: [
        {
          source: "fixture",
          trailId: "baden-powell",
          author: "Maya",
          date: ago(0.06),
          note: "Packed snow, icy above 7,800 ft.",
        },
        {
          source: "fixture",
          trailId: "ledges",
          author: "Deborah",
          date: ago(0.12),
          note: "Wet sandstone near the overlook. Watch your footing.",
        },
      ],
      requests: { Maya: "incoming" },
      messages: [
        {
          thread: "crew",
          author: "Deborah",
          body: "Who’s bringing a hand lens on Saturday?",
          date: ago(0.05),
        },
        ...events.map((e) => ({
          thread: e.id,
          author: e.host,
          body: "Meet at " + e.detail + ". Bring water and a warm layer.",
          date: ago(0.5),
        })),
      ],
    };
  },
  persist: (s) => AsyncStorage.setItem(key, JSON.stringify(s)),
  trails: { list: () => ({ trails, parks, contacts, events }) },
  claims: {
    record: (s, o) => ({
      ...s,
      parkId: o.trail.park_id,
      history: [o, ...s.history],
    }),
    selectPark: (s, parkId) => ({ ...s, parkId }),
  },
  registry: {
    verified: (s) =>
      s.registry.filter((e) => e.source === "fixture" || e.source === "server"),
  },
  conditions: {
    recent: (s, now) =>
      s.conditions.filter((c) => now - c.date < day && now >= c.date),
    post: (s, trailId, note) => ({
      ...s,
      conditions: [
        {
          source: "local",
          author: "Lee",
          date: Date.now(),
          trailId,
          note: note.trim(),
        },
        ...s.conditions,
      ],
    }),
  },
  events: {
    rsvp: (s, id) => ({
      ...s,
      going: s.going.includes(id)
        ? s.going.filter((x) => x !== id)
        : [...s.going, id],
    }),
  },
  messages: {
    allowed,
    send: (s, thread, body) =>
      !allowed(s, thread) || !body.trim()
        ? s
        : {
            ...s,
            messages: [
              ...s.messages,
              { thread, body: body.trim(), author: "Lee", date: Date.now() },
            ],
          },
    request: (s, id) =>
      !contacts.includes(id) || allowed(s, id) || s.requests[id] === "sent"
        ? s
        : {
            ...s,
            requests: {
              ...s.requests,
              [id]: s.requests[id] === "incoming" ? "accepted" : "sent",
            },
          },
  },
  rockScans: {
    remaining,
    queueOffline: (s, scan) => ({
      ...s,
      pending_rock_scans: [scan, ...s.pending_rock_scans],
    }),
    flushQueue: (s, catalogTrails) => {
      if (!s.pending_rock_scans.length) return s;
      const flushed = s.pending_rock_scans.map((q: PendingRockScan, idx) => {
        const trail = catalogTrails.find((t) => t.id === q.trailId);
        const rockName =
          q.suggestedRock ??
          trail?.expected_rocks[idx % (trail.expected_rocks.length || 1)] ??
          regional(q.region)[0]?.name ??
          "Quartz";
        return {
          id: "specimen-" + q.capturedAt + "-" + idx,
          user_id: "lee",
          trail_id: q.trailId,
          rock_name: rockName,
          observed_at: new Date(q.capturedAt).toISOString(),
          source: "identified" as const,
          location: q.location,
          region: q.region,
          photo_uri: q.photoUri,
          confidence: 96,
        };
      });
      return {
        ...s,
        pending_rock_scans: [],
        real_rock_collection: [...flushed, ...s.real_rock_collection],
      };
    },
    async identify(s, input) {
      const list = regional(input.region);
      const names = list.map((m) => m.name);
      const first =
        input.preferred && names.includes(input.preferred)
          ? input.preferred
          : names.includes("Quartz") && s.scans.length === 0
            ? "Quartz"
            : (names.find(
                (n) =>
                  !s.real_rock_collection.some(
                    (r) => r.region === input.region && r.rock_name === n,
                  ),
              ) ?? names[s.scans.length % names.length]);
      return {
        source: input.photo ? "identified" : "sample",
        confidence: input.uncertain ? 78 : 96,
        location: input.region === 2 ? "41.2° N, 81.5° W" : "34.3° N, 118.1° W",
        matches: input.uncertain
          ? [first, names.find((n) => n !== first)!]
          : [first],
      };
    },
  },
  offlinePacks: {
    toggle: (s, trailId) => ({
      ...s,
      offline_packs: s.offline_packs.includes(trailId)
        ? s.offline_packs
        : [...s.offline_packs, trailId],
    }),
  },
  rockCollection: {
    save: (s, item) =>
      s.real_rock_collection.some((r) => r.id === item.id)
        ? s
        : { ...s, real_rock_collection: [item, ...s.real_rock_collection] },
  },
  membership: { foundingPass: (s) => s.pass },
};
