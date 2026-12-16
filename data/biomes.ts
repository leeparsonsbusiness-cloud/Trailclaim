import Snowflake from "lucide-react-native/icons/snowflake";
import Waves from "lucide-react-native/icons/waves";
import Leaf from "lucide-react-native/icons/leaf";
import Sun from "lucide-react-native/icons/sun";
import TreePine from "lucide-react-native/icons/tree-pine";
import MountainSnow from "lucide-react-native/icons/mountain-snow";
import type { BiomeId } from "../types/schema";
export const biomes = [
  {
    id: "alpine_snow",
    name: "Alpine Snow",
    image: require("../assets/snow.jpg"),
    Icon: Snowflake,
  },
  {
    id: "socal_coastal",
    name: "SoCal Coastal",
    image: require("../assets/coast.jpg"),
    Icon: Waves,
  },
  {
    id: "appalachian_autumn",
    name: "Appalachian Autumn",
    image: require("../assets/autumn.jpg"),
    Icon: Leaf,
  },
  {
    id: "high_desert",
    name: "High-Desert Canyon",
    image: require("../assets/desert.jpg"),
    Icon: Sun,
  },
  {
    id: "pnw_rainforest",
    name: "PNW Rainforest",
    image: require("../assets/forest.jpg"),
    Icon: TreePine,
  },
  {
    id: "high_sierra",
    name: "High Sierra",
    image: require("../assets/sierra.jpg"),
    Icon: MountainSnow,
  },
] as const satisfies readonly {
  id: BiomeId;
  name: string;
  image: number;
  Icon: typeof Sun;
}[];
export type Biome = (typeof biomes)[number];
