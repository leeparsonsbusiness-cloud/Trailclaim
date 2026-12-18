import type { Trail, Park, RealRockCollection } from "../../types/schema";
import type { Outing } from "../../data/hikes";

export interface VerifiedEntry {
  source: "fixture" | "server";
  hiker: string;
  trailId: string;
  date: number;
  seconds: number;
}
export interface Condition {
  trailId: string;
  author: string;
  note: string;
  date: number;
  source: "fixture" | "local" | "server";
}
export interface Message {
  thread: string;
  author: string;
  body: string;
  date: number;
}
export interface Specimen extends RealRockCollection {
  region: number;
  source: "sample" | "manual" | "identified";
  location: string;
  confidence?: number;
}
export interface PendingRockScan {
  id: string;
  trailId: string;
  region: number;
  photoUri?: string;
  capturedAt: number;
  location: string;
  suggestedRock?: string;
}
export interface ScanInput {
  region: number;
  uncertain: boolean;
  hardness: string;
  streak: string;
  photo?: string;
  preferred?: string;
}
export interface ScanResult {
  matches: string[];
  source: "sample" | "identified";
  location: string;
  confidence: number;
}
export interface Snapshot {
  createdAt: number;
  history: Outing[];
  parkId: string;
  conditions: Condition[];
  registry: VerifiedEntry[];
  going: string[];
  messages: Message[];
  requests: Record<string, "incoming" | "sent" | "accepted">;
  real_rock_collection: Specimen[];
  pending_rock_scans: PendingRockScan[];
  offline_packs: string[];
  scans: number[];
  pass: boolean;
}
export interface Meetup {
  id: string;
  name: string;
  detail: string;
  host: string;
  count: number;
  trail: string;
  days: number;
}
export interface Catalog {
  contacts: string[];
  events: Meetup[];
  parks: Park[];
  trails: Trail[];
}
export interface TrailclaimAPI {
  trails: { list: () => Catalog };
  claims: {
    record: (s: Snapshot, o: Outing) => Snapshot;
    selectPark: (s: Snapshot, id: string) => Snapshot;
  };
  registry: { verified: (s: Snapshot) => VerifiedEntry[] };
  conditions: {
    post: (s: Snapshot, trailId: string, note: string) => Snapshot;
    recent: (s: Snapshot, now: number) => Condition[];
  };
  events: { rsvp: (s: Snapshot, id: string) => Snapshot };
  messages: {
    send: (s: Snapshot, id: string, body: string) => Snapshot;
    request: (s: Snapshot, id: string) => Snapshot;
    allowed: (s: Snapshot, id: string) => boolean;
  };
  rockScans: {
    identify: (s: Snapshot, input: ScanInput) => Promise<ScanResult>;
    remaining: (s: Snapshot) => number;
    queueOffline: (s: Snapshot, scan: PendingRockScan) => Snapshot;
    flushQueue: (s: Snapshot, trails: Trail[]) => Snapshot;
  };
  offlinePacks: { toggle: (s: Snapshot, trailId: string) => Snapshot };
  rockCollection: { save: (s: Snapshot, item: Specimen) => Snapshot };
  membership: { foundingPass: (s: Snapshot) => boolean };
  fallback: (parkId: string) => Snapshot;
  load: (parkId: string) => Promise<Snapshot>;
  persist: (s: Snapshot) => Promise<void>;
}
