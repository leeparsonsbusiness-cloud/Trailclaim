export type BiomeId =
  | "high_sierra"
  | "appalachian_autumn"
  | "alpine_snow"
  | "high_desert"
  | "pnw_rainforest"
  | "socal_coastal"
  | "volcanic_basalt";

export interface RockHuntItem {
  name: string;
  rarity: "Common" | "Uncommon" | "Rare" | string;
  clue: string;
}

export interface ParkCluster {
  park_id: string;
  name: string;
  region: string;
  default_biome: BiomeId;
  center_lng: number;
  center_lat: number;
  trail_count: number;
  signature_count: number;
}

export interface Park {
  id: string;
  name: string;
  region: string;
  center_lng?: number;
  center_lat?: number;
  default_biome?: BiomeId;
  signature_count?: number;
}

export interface Trail {
  id: string;
  park_id: string;
  park_name?: string;
  name: string;
  area_name?: string | null;
  city?: string | null;
  state?: string | null;
  distance_mi: number;
  elevation_gain_ft: number;
  summit_elevation_ft?: number | null;
  biome_id: BiomeId;
  is_summit: boolean;
  is_signature_10?: boolean;
  difficulty: "easy" | "moderate" | "hard";
  condition_note: string;
  expected_rocks: string[];
  rock_hunt?: RockHuntItem[];
  geology_unit?: string | null;
  geology_age?: string | null;
  elevation_profile?: number[];
  offline_pack_mb?: number;
  head_lng?: number;
  head_lat?: number;
  route_coords?: Array<[number, number]>;
  data_source?: string | null;
}

export interface NotifPrefs {
  messages: boolean;
  friends: boolean;
  events: boolean;
}

export interface UserProfile {
  id: string;
  handle: string | null;
  display_name: string;
  avatar_url: string | null;
  home_biome: BiomeId;
  auto_weather_biome: boolean;
  active_park_id: string;
  notif_prefs: NotifPrefs;
  audio_enabled: boolean;
  public_highlights?: boolean;
  created_at: string;
}

export interface HikeRecord {
  id: string;
  user_id: string;
  trail_id: string | null;
  trail_name: string;
  park_id: string | null;
  is_custom: boolean;
  custom_name: string | null;
  distance_mi: number;
  elevation_gain_ft: number;
  duration_sec: number;
  route_coverage_pct: number;
  gps_verified: boolean;
  summit_reached: boolean;
  status: "verified" | "partial" | "personal";
  rocks_found: string[];
  completed_at: string;
  track_coords: Array<[number, number]>;
}

export interface RockSpecimen {
  id: string;
  user_id: string;
  hike_id: string | null;
  trail_id: string | null;
  rock_name: string;
  category: string | null;
  rarity: string;
  confidence: number | null;
  geology_unit: string | null;
  geology_age: string | null;
  geology_note: string | null;
  photo_path: string | null;
  fuzzed_zone: string | null;
  exact_lat?: number | null;
  exact_lng?: number | null;
  matched_hunt: boolean;
  notes: string | null;
  observed_at: string;
}

export interface RockMapPin {
  id: string;
  name: string;
  rarity?: string;
  lng: number;
  lat: number;
}

export interface PublicShareRecord {
  slug: string;
  kind: "trail" | "rock" | "profile";
  owner_id: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface OfflineRockQueueItem {
  userId: string;
  live: boolean;
  mime?: string;
  publicHighlights?: boolean;
  chosenName?: string;
  parkId?: string;
  localId: string;
  photoUri: string;
  photoBase64?: string;
  lat: number | null;
  lng: number | null;
  trailId: string | null;
  trailName?: string;
  expectedRocks: string[];
  capturedAt: number;
}

export interface FriendshipRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted" | "blocked";
  created_at: string;
  other_profile: UserProfile;
  direction: "incoming" | "outgoing" | "accepted";
}

export interface DirectMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  attachment_type: "rock" | "trail" | null;
  attachment_id: string | null;
  attachment_meta: Record<string, unknown> | null;
  read_at: string | null;
  created_at: string;
}

export interface CampfireEvent {
  id: string;
  host_id: string;
  host_name: string;
  host_handle: string | null;
  host_avatar: string | null;
  title: string;
  trail_id: string | null;
  trail_name: string | null;
  park_id: string | null;
  starts_at: string;
  meetup_note: string;
  visibility: "friends" | "public";
  rsvp_count: number;
  user_going: boolean;
}

export interface EventComment {
  id: string;
  event_id: string;
  user_id: string;
  author_name: string;
  author_handle: string | null;
  author_avatar: string | null;
  body: string;
  created_at: string;
}

export interface TrailCondition {
  id: string;
  trail_id: string;
  trail_name?: string;
  user_id: string;
  author_name: string;
  severity: "info" | "caution" | "closure";
  note: string;
  created_at: string;
}

export interface ActivityItem {
  id: string;
  user_id: string;
  user_name: string;
  user_handle: string | null;
  user_avatar: string | null;
  kind: "claimed_trail" | "geo_complete" | "rare_rock";
  trail_id: string | null;
  hike_id: string | null;
  rock_id: string | null;
  park_id?: string | null;
  visibility?: "friends" | "public";
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
  cheer_count: number;
  user_cheered: boolean;
}

export interface LeaderboardEntry {
  user_id: string;
  display_name: string;
  handle: string | null;
  avatar_url: string | null;
  claimed_trails: number;
  total_miles: number;
  total_gain_ft: number;
}

export interface GameInventory {
  user_id: string;
  item_code: string;
  quantity: number;
}
