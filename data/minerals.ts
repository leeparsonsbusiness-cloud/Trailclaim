import { rockNames } from "./hikes";
export const regions = [
  "Alpine & High Sierra",
  "Angeles NF",
  "Cuyahoga Valley",
] as const;
export const rarities = ["Common", "Rare", "Super Rare"] as const;
export type Rarity = (typeof rarities)[number];
export const minerals = rockNames.map((name, i) => ({
  name,
  rarity: rarities[[0, 0, 1, 1, 0, 0, 1, 2, 1][i]],
  hardness: ["6–7", "6–7", "4–5", "6–7", "6–7", "2–3", "7", "7", "3–4"][i],
  luster: [
    "Banded, dull",
    "Glassy flecks",
    "Pearly",
    "Dull",
    "Earthy",
    "Dull",
    "Vitreous",
    "Waxy",
    "Silky",
  ][i],
  habit: [
    "Foliated bands",
    "Granular",
    "Platy sheets",
    "Rounded clasts",
    "Cemented grains",
    "Thin laminations",
    "Hexagonal prisms",
    "Microcrystalline",
    "Slaty cleavage",
  ][i],
  where: [
    "Metamorphic ridges",
    "Exposed batholiths",
    "Mountain cuts",
    "Sharon ledges",
    "Creek bluffs",
    "Valley streambeds",
    "Quartz veins",
    "Gravel terraces",
    "Folded strata",
  ][i],
  regions: [[0, 1], [0, 1], [0, 1], [2], [2], [2], [0, 1, 2], [1, 2], [0, 2]][
    i
  ],
}));
export const regional = (region: number) =>
  minerals.filter((m) => m.regions.includes(region));
export const mineral = (name: string) => minerals.find((r) => r.name === name)!;
