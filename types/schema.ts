export type BiomeId =
  | "alpine_snow"
  | "socal_coastal"
  | "high_desert"
  | "pnw_rainforest"
  | "appalachian_autumn"
  | "volcanic_basalt"
  | "high_sierra";
export interface Park {
  id: string;
  name: string;
  region: string;
}
export interface Trail {
  id: string;
  park_id: string;
  name: string;
  distance_mi: number;
  elevation_gain_ft: number;
  biome_id: BiomeId;
  is_summit: boolean;
  difficulty: "easy" | "moderate" | "hard";
  condition_note: string;
  expected_rocks: string[];
}
export interface RealRockCollection {
  id: string;
  user_id: string;
  trail_id: string;
  rock_name: string;
  observed_at: string;
  photo_uri?: string;
}
export interface GameInventory {
  user_id: string;
  item_code: string;
  quantity: number;
}
export interface Tables {
  parks: Park;
  trails: Trail;
  real_rock_collection: RealRockCollection;
  game_inventory: GameInventory;
}
