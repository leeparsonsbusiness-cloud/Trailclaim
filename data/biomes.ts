import Snowflake from "lucide-react-native/icons/snowflake";
import Leaf from "lucide-react-native/icons/leaf";
import Sun from "lucide-react-native/icons/sun";
import TreePine from "lucide-react-native/icons/tree-pine";
import MountainSnow from "lucide-react-native/icons/mountain-snow";
import type { BiomeId } from "../types/schema";
import type { TrailWeather } from "../services/weather/openMeteo";

export const biomes = [
  {
    id: "high_sierra",
    name: "High Sierra",
    tagline: "Granite peaks & sunlit pines",
    image: require("../assets/home-sierra.jpg"),
    campfireImage: require("../assets/campfire-sierra.jpg"),
    peakImage: require("../assets/home-sierra.jpg"),
    kioskImage: null as number | null,
    audio: require("../assets/audio/ambient-sierra.m4a"),
    Icon: MountainSnow,
  },
  {
    id: "appalachian_autumn",
    name: "Appalachian Autumn",
    tagline: "Amber valleys & Ohio ridges",
    image: require("../assets/home-autumn.jpg"),
    campfireImage: require("../assets/campfire-autumn.jpg"),
    peakImage: require("../assets/home-autumn.jpg"),
    kioskImage: null as number | null,
    audio: require("../assets/audio/ambient-autumn.m4a"),
    Icon: Leaf,
  },
  {
    id: "alpine_snow",
    name: "Alpine Snow",
    tagline: "Winter peaks & frosted evergreens",
    image: require("../assets/home-snow.jpg"),
    campfireImage: require("../assets/campfire-snow.jpg"),
    peakImage: require("../assets/peak-snow.jpg"),
    kioskImage: null as number | null,
    audio: require("../assets/audio/ambient-snow.m4a"),
    Icon: Snowflake,
  },
  {
    id: "high_desert",
    name: "Red Rock Canyon",
    tagline: "Warm sandstone & desert wash",
    image: require("../assets/home-desert.jpg"),
    campfireImage: require("../assets/campfire-desert.jpg"),
    peakImage: require("../assets/home-desert.jpg"),
    kioskImage: require("../assets/kiosk-desert.jpg") as number | null,
    audio: require("../assets/audio/ambient-desert.m4a"),
    Icon: Sun,
  },
  {
    id: "pnw_rainforest",
    name: "Coastal Mist",
    tagline: "Mossy conifers & Pacific fog",
    image: require("../assets/home-coastal.jpg"),
    campfireImage: require("../assets/campfire-coastal.jpg"),
    peakImage: require("../assets/home-coastal.jpg"),
    kioskImage: null as number | null,
    audio: require("../assets/audio/ambient-coastal.m4a"),
    Icon: TreePine,
  },
] as const;

export type Biome = (typeof biomes)[number];

export function findBiome(id?: string | null): Biome {
  if (id === "socal_coastal") return biomes[0];
  if (id === "volcanic_basalt") return biomes[4];
  return biomes.find((b) => b.id === id) ?? biomes[0];
}

export type WeatherAtmosphere = "clear" | "snow" | "rain" | "mist";
export type DaylightPhase = "day" | "sunset" | "night";

export function classifyAtmosphere(
  weather: TrailWeather | null,
  biomeId: BiomeId,
): WeatherAtmosphere {
  if (weather) {
    const c = weather.weatherCode;
    if ((c >= 71 && c <= 77) || (c >= 85 && c <= 86) || (weather.tempF <= 33 && c >= 51)) {
      return "snow";
    }
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95) {
      return "rain";
    }
    if (c === 45 || c === 48 || c === 3) {
      return "mist";
    }
    return "clear";
  }
  if (biomeId === "alpine_snow") return "snow";
  if (biomeId === "pnw_rainforest") return "mist";
  return "clear";
}

export function classifyDaylight(weather: TrailWeather | null): DaylightPhase {
  const now = Date.now();
  if (weather?.sunriseEpochMs != null && weather?.sunsetEpochMs != null) {
    const sr = weather.sunriseEpochMs;
    const ss = weather.sunsetEpochMs;
    if (now < sr - 25 * 60000 || now > ss + 35 * 60000) return "night";
    if (Math.abs(now - ss) <= 40 * 60000 || Math.abs(now - sr) <= 35 * 60000) {
      return "sunset";
    }
    return "day";
  }
  if (weather && typeof weather.isDay === "boolean" && !weather.isDay) {
    return "night";
  }
  const hr = new Date().getHours();
  if (hr < 6 || hr >= 20) return "night";
  if (hr === 6 || hr === 18 || hr === 19) return "sunset";
  return "day";
}

/**
 * Resolves the active Living Biome when `autoWeather` is enabled:
 * - Real snowfall -> Alpine Snow
 * - Real rain or dense fog -> Coastal Mist
 * - Joshua Tree / >88F dry heat -> Red Rock Canyon
 * - Ohio parks (Cuyahoga, Hocking Hills, Mohican) -> Appalachian Autumn (or Snow in winter freeze)
 * - Marin / Santa Cruz Redwoods -> Coastal Mist
 * - Lake Tahoe / San Bernardino cold -> Alpine Snow
 * - Sunny mountain / Yosemite / SoCal -> High Sierra
 */
export function resolveLivingBiome(
  preferredBiomeId: BiomeId | string | null | undefined,
  autoWeather: boolean,
  weather: TrailWeather | null,
  activeParkId?: string | null,
): Biome {
  if (!autoWeather) return findBiome(preferredBiomeId);

  const isOhioPark =
    activeParkId === "cuyahoga" ||
    activeParkId === "hocking-hills" ||
    activeParkId === "mohican-ohio";

  if (weather) {
    const atmo = classifyAtmosphere(weather, "high_sierra");
    if (atmo === "snow") return findBiome("alpine_snow");
    if (atmo === "rain") return findBiome("pnw_rainforest");
    if (weather.weatherCode === 45 || weather.weatherCode === 48) {
      return findBiome("pnw_rainforest");
    }
    if (weather.tempF >= 88 && !isOhioPark) {
      return findBiome("high_desert");
    }
  }

  if (activeParkId === "joshua-tree") return findBiome("high_desert");
  if (activeParkId === "marin-tam" || activeParkId === "santa-cruz-redwoods") {
    return findBiome("pnw_rainforest");
  }
  if (
    (activeParkId === "san-bernardino" || activeParkId === "tahoe-desolation") &&
    (weather?.tempF ?? 55) <= 42
  ) {
    return findBiome("alpine_snow");
  }
  if (isOhioPark) {
    const month = new Date().getMonth(); // 0=Jan..11=Dec
    if (month === 11 || month === 0 || month === 1) {
      return (weather?.tempF ?? 38) <= 36
        ? findBiome("alpine_snow")
        : findBiome("appalachian_autumn");
    }
    return findBiome("appalachian_autumn");
  }

  return findBiome(preferredBiomeId ?? "high_sierra");
}
