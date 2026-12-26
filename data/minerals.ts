export type Rarity = "Common" | "Uncommon" | "Rare" | "Super Rare";

export interface FieldSpecimen {
  name: string;
  rarity: Rarity;
  hardness: string;
  luster: string;
  habit: string;
  where: string;
  age: string;
  keywords: string[];
}

export interface ParkGeologyCatalog {
  parkId: string;
  label: string;
  formation: string;
  specimens: FieldSpecimen[];
}

export const parkGeologyCatalogs: ParkGeologyCatalog[] = [
  {
    parkId: "angeles",
    label: "Angeles NF",
    formation: "San Gabriel Plutonic & Metamorphic Complex",
    specimens: [
      {
        name: "Echo Granite",
        rarity: "Common",
        hardness: "6–7",
        luster: "Speckled glassy",
        habit: "Interlocking quartz & pink-tan feldspar",
        where: "Sam Merrill & Mount Wilson switchbacks",
        age: "Cretaceous",
        keywords: ["granite", "granodiorite", "echo"],
      },
      {
        name: "San Gabriel Anorthosite",
        rarity: "Rare",
        hardness: "6",
        luster: "Chalk-white pearly",
        habit: "Coarse pale plagioclase feldspar",
        where: "Mill Creek & western San Gabriel ridges",
        age: "Precambrian (1.2 Ga)",
        keywords: ["anorthosite", "feldspar"],
      },
      {
        name: "Mica Schist",
        rarity: "Uncommon",
        hardness: "4–5",
        luster: "Silvery flaky",
        habit: "Thin reflective muscovite sheets",
        where: "Baden-Powell & Vincent Gap cuts",
        age: "Mesozoic",
        keywords: ["schist", "mica", "pelona"],
      },
      {
        name: "Banded Gneiss",
        rarity: "Common",
        hardness: "6–7",
        luster: "Alternating satin",
        habit: "Light quartz & dark biotite ribbons",
        where: "Eaton Canyon & Big Tujunga walls",
        age: "Precambrian",
        keywords: ["gneiss", "migmatite"],
      },
      {
        name: "Milky Quartz",
        rarity: "Uncommon",
        hardness: "7",
        luster: "Vitreous glassy",
        habit: "Bright opaque-white crystal veins",
        where: "Exposed trail fractures & scree",
        age: "Cretaceous",
        keywords: ["quartz"],
      },
    ],
  },
  {
    parkId: "samo",
    label: "Santa Monica Mtns",
    formation: "Topanga Marine Sandstone & Conejo Volcanics",
    specimens: [
      {
        name: "Topanga Sandstone",
        rarity: "Common",
        hardness: "6",
        luster: "Warm earthy",
        habit: "Honey-tan marine sand grains",
        where: "Solstice, Eagle Rock & Griffith bluffs",
        age: "Miocene (16 Ma)",
        keywords: ["sandstone", "topanga"],
      },
      {
        name: "Conejo Basalt",
        rarity: "Common",
        hardness: "6",
        luster: "Matte charcoal",
        habit: "Dense dark volcanic flow rock",
        where: "Malibu Creek & Backbone Trail outcrops",
        age: "Miocene (14 Ma)",
        keywords: ["basalt", "volcanic", "gabbro", "andesite"],
      },
      {
        name: "Santa Monica Slate",
        rarity: "Uncommon",
        hardness: "3–4",
        luster: "Silky flat",
        habit: "Dark blue-grey cleaved slabs",
        where: "Temescal & Sullivan Canyon washes",
        age: "Jurassic",
        keywords: ["slate", "shale", "phyllite"],
      },
      {
        name: "Sespe Red Conglomerate",
        rarity: "Uncommon",
        hardness: "6–7",
        luster: "Rust-terracotta",
        habit: "Rounded river cobbles in red sandstone",
        where: "Red Rock Canyon & Calabasas ledges",
        age: "Oligocene",
        keywords: ["conglomerate", "sespe", "breccia"],
      },
      {
        name: "Red Coastal Jasper",
        rarity: "Rare",
        hardness: "7",
        luster: "Waxy smooth",
        habit: "Opaque brick-red microcrystalline silica",
        where: "Coastal canyon gravel terraces",
        age: "Miocene",
        keywords: ["jasper", "chert", "iron"],
      },
    ],
  },
  {
    parkId: "cuyahoga",
    label: "Cuyahoga Valley",
    formation: "Sharon Conglomerate & Berea Sandstone Ledges",
    specimens: [
      {
        name: "Sharon Conglomerate",
        rarity: "Uncommon",
        hardness: "6–7",
        luster: "Coarse pebbly",
        habit: "White milky quartz pebbles in amber sand",
        where: "Ritchie Ledges & Kendall overhang walls",
        age: "Pennsylvanian (320 Ma)",
        keywords: ["conglomerate", "sharon", "pebble"],
      },
      {
        name: "Berea Sandstone",
        rarity: "Common",
        hardness: "6–7",
        luster: "Fine grainy",
        habit: "Crisp golden-buff quarry sandstone",
        where: "Brandywine Gorge & Blue Hen Falls",
        age: "Mississippian (355 Ma)",
        keywords: ["sandstone", "berea"],
      },
      {
        name: "Ohio Black Shale",
        rarity: "Common",
        hardness: "2–3",
        luster: "Dull layered",
        habit: "Paper-thin dark fossil-bearing mudstone",
        where: "Salt Run & Cuyahoga River creek beds",
        age: "Devonian (370 Ma)",
        keywords: ["shale", "chagrin", "mudstone"],
      },
      {
        name: "Glacial Quartz",
        rarity: "Uncommon",
        hardness: "7",
        luster: "Glassy frosted",
        habit: "Ice-polished milky & rose quartz cobbles",
        where: "Buckeye Trail moraine banks",
        age: "Pleistocene",
        keywords: ["quartz", "moraine"],
      },
      {
        name: "Ironstone Concretion",
        rarity: "Rare",
        hardness: "5–6",
        luster: "Rusty metallic",
        habit: "Dense red-brown siderite & iron nodules",
        where: "Creek bars below shale bluffs",
        age: "Devonian",
        keywords: ["iron", "jasper", "siderite", "hematite"],
      },
    ],
  },
  {
    parkId: "san-bernardino",
    label: "San Bernardino NF",
    formation: "San Gorgonio Gneiss & Alpine Granodiorite",
    specimens: [
      {
        name: "Alpine Granodiorite",
        rarity: "Common",
        hardness: "6–7",
        luster: "Salt-and-pepper",
        habit: "Crisp white feldspar & black hornblende",
        where: "Vivian Creek & Big Bear ridge climbs",
        age: "Cretaceous",
        keywords: ["granite", "granodiorite", "diorite"],
      },
      {
        name: "San Gorgonio Gneiss",
        rarity: "Common",
        hardness: "6–7",
        luster: "Banded crystalline",
        habit: "Swirled dark-and-light high-grade bands",
        where: "High summit talus slopes",
        age: "Precambrian",
        keywords: ["gneiss", "banded"],
      },
      {
        name: "Crystalline Marble",
        rarity: "Rare",
        hardness: "3–4",
        luster: "Sugary sparkling",
        habit: "Bright white metamorphosed limestone",
        where: "North slope carbonate belts",
        age: "Paleozoic",
        keywords: ["marble", "limestone", "calcite"],
      },
      {
        name: "Biotite Schist",
        rarity: "Uncommon",
        hardness: "4–5",
        luster: "Bronzy sheen",
        habit: "Flaky dark mica sheets along fault cuts",
        where: "Forest Falls & canyon trail walls",
        age: "Mesozoic",
        keywords: ["schist", "mica", "biotite"],
      },
      {
        name: "Smoky Ridge Quartz",
        rarity: "Rare",
        hardness: "7",
        luster: "Glassy translucent",
        habit: "Hexagonal translucent points in pegmatite",
        where: "Granite boulder pockets",
        age: "Cretaceous",
        keywords: ["quartz", "crystal"],
      },
    ],
  },
  {
    parkId: "joshua-tree",
    label: "Joshua Tree",
    formation: "White Tank Monzogranite & Pinto Gneiss",
    specimens: [
      {
        name: "White Tank Monzogranite",
        rarity: "Common",
        hardness: "6–7",
        luster: "Warm coarse",
        habit: "Iconic desert-sculpted buff granite",
        where: "Boy Scout Trail & Wonderland boulders",
        age: "Cretaceous (75 Ma)",
        keywords: ["granite", "monzogranite"],
      },
      {
        name: "Pinto Gneiss",
        rarity: "Common",
        hardness: "6–7",
        luster: "Dark striated",
        habit: "Ancient contorted dark desert bedrock",
        where: "Mastodon Peak & Lost Palms washes",
        age: "Precambrian (1.7 Ga)",
        keywords: ["gneiss", "pinto"],
      },
      {
        name: "Desert Rose Quartz",
        rarity: "Rare",
        hardness: "7",
        luster: "Glassy pink-white",
        habit: "Pale crystalline desert quartz veins",
        where: "Queen Mine & Eureka Peak ridges",
        age: "Cretaceous",
        keywords: ["quartz", "feldspar"],
      },
      {
        name: "Desert Varnish Basalt",
        rarity: "Uncommon",
        hardness: "6",
        luster: "Glossy bronze-black",
        habit: "Manganese-coated dark volcanic rock",
        where: "Pushwalla & thermal canyon walls",
        age: "Miocene",
        keywords: ["basalt", "gabbro", "shale", "varnish"],
      },
      {
        name: "Mojave Red Jasper",
        rarity: "Super Rare",
        hardness: "7",
        luster: "Waxy crimson",
        habit: "Sun-polished red-ochre silica cobbles",
        where: "Dry alluvial washes",
        age: "Cenozoic",
        keywords: ["jasper", "iron", "hematite", "garnet"],
      },
    ],
  },
  {
    parkId: "cleveland-nf",
    label: "Cleveland",
    formation: "Peninsular Ranges Batholith & Santiago Volcanics",
    specimens: [
      {
        name: "Peninsular Tonalite",
        rarity: "Common",
        hardness: "6–7",
        luster: "Speckled grey-white",
        habit: "Coarse grey quartz-plagioclase granite",
        where: "Tenaja Falls & San Mateo trails",
        age: "Cretaceous (105 Ma)",
        keywords: ["tonalite", "granite", "diorite"],
      },
      {
        name: "Santiago Andesite",
        rarity: "Uncommon",
        hardness: "6",
        luster: "Cool green-grey",
        habit: "Fine-grained volcanic rock with pale flecks",
        where: "Chiquito & Trabuco ridge outcrops",
        age: "Jurassic",
        keywords: ["andesite", "greenstone", "volcanic"],
      },
      {
        name: "Trabuco Conglomerate",
        rarity: "Uncommon",
        hardness: "6",
        luster: "Warm rust-tan",
        habit: "Reddish cobble beds along creek canyons",
        where: "Indian Potrero & lower washes",
        age: "Cretaceous",
        keywords: ["conglomerate", "sandstone"],
      },
      {
        name: "San Marcos Gabbro",
        rarity: "Rare",
        hardness: "6",
        luster: "Dense charcoal",
        habit: "Heavy dark iron-magnesium crystalline rock",
        where: "Steep dark ridge bands",
        age: "Cretaceous",
        keywords: ["gabbro", "basalt", "shale"],
      },
      {
        name: "Pegmatite Quartz",
        rarity: "Rare",
        hardness: "7",
        luster: "Bright vitreous",
        habit: "Giant sparkling crystal pockets",
        where: "Granite dike seams",
        age: "Cretaceous",
        keywords: ["quartz", "pegmatite"],
      },
    ],
  },
];

export function catalogForPark(parkId?: string | null): ParkGeologyCatalog {
  return (
    parkGeologyCatalogs.find((c) => c.parkId === parkId) ??
    parkGeologyCatalogs[0]
  );
}

/** Matches a user's scanned RockSpecimen name against a park's Field Guide specimen */
export function matchesFieldSpecimen(
  collectedRockName: string,
  specimen: FieldSpecimen,
): boolean {
  const lower = collectedRockName.toLowerCase();
  if (lower.includes(specimen.name.toLowerCase())) return true;
  return specimen.keywords.some((kw) => lower.includes(kw));
}
