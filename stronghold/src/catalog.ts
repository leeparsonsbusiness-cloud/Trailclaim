export const regions = ['sierra_ca', 'ohio_appalachia', 'desert_sw', 'pnw_coastal'] as const
export type Region = (typeof regions)[number]
export type Weather = { condition: 'clear' | 'snow' | 'rain' | 'mist'; tempF: number }
export const climates: Record<Weather['condition'], string> = {
  clear: 'Quarry and mill production rises by 10%.',
  snow: 'Raiders move 10% slower.',
  rain: 'Burns deal 10% less damage. Wood resists 10% of fire damage.',
  mist: 'Towers reveal hidden units one tile farther. Mist Totems dodge 10% of hits.',
}
export const lands: Record<
  Region,
  { name: string; area: string; xy: number[]; weather: Weather; stone: string; names: string[] }
> = {
  sierra_ca: {
    name: 'Sierra Nevada',
    area: 'California',
    xy: [0.105, 0.48],
    weather: { condition: 'clear', tempF: 72 },
    stone: '#9ca3a9',
    names: ['Pine Hollow', 'Sequoia Ridge', 'Granite Peak'],
  },
  ohio_appalachia: {
    name: 'Ohio Appalachia',
    area: 'Cuyahoga Valley',
    xy: [0.735, 0.414],
    weather: { condition: 'snow', tempF: 31 },
    stone: '#d3aa76',
    names: ['Briar Creek', 'Cuyahoga Bluffs', 'Flint Summit'],
  },
  desert_sw: {
    name: 'Desert Southwest',
    area: 'Joshua Tree & Utah',
    xy: [0.235, 0.575],
    weather: { condition: 'clear', tempF: 85 },
    stone: '#c56c40',
    names: ['Coyote Camp', 'Juniper Mesa', 'Obsidian Spire'],
  },
  pnw_coastal: {
    name: 'Pacific Northwest',
    area: 'Coastal Cascades',
    xy: [0.114, 0.207],
    weather: { condition: 'mist', tempF: 56 },
    stone: '#475651',
    names: ['Cedar Point', 'Salmon Run', 'Cloudbreak'],
  },
}
export const materials = [
  'Sierra Granite',
  'Redwood Timber',
  'Berea Sandstone',
  'Ohio Flint',
  'Red Sandstone',
  'Volcanic Obsidian',
  'Basalt Stone',
  'Coastal Cedar',
]
export const gems = ['Sierra', 'Redwood', 'Berea', 'Flint', 'Sandstone', 'Obsidian', 'Basalt', 'Cedar']
export const infusions = [
  'Granite-Clad',
  'Redwood',
  'Berea',
  'Flint-Tipped',
  'Mesa',
  'Obsidian',
  'Basalt',
  'Cedar',
]
export const perks = [
  '+45% health',
  '+30% health',
  '+35% health',
  'Burning arrows',
  '+25% health',
  '25% double hits',
  '+40% health',
  'Repairs 3 HP/s',
]
export const primary = (r: Region) => regions.indexOf(r) * 2
export const ages = [
  'Timber Outpost',
  'Palisade Fort',
  'Regional Stone Keep',
  'Reinforced Citadel',
  'Grand Crowned Stronghold',
]
export const structures = {
  keep: ['Stronghold Keep', 'Raise the level cap and open more of the hilltop.', 320, 0, 1, 1],
  quarry: ['Regional Quarry', 'Gather native stone even while away.', 126, 45, 1, 1],
  mill: ['Timber Mill', 'Stockpile the second native material on rest days.', 120, 45, 1, 1],
  vault: ['Treasury Vault', 'Safeguard banked resources and expand collection capacity.', 158, 65, 1, 1],
  barracks: ['Ranger Barracks', 'Train and house your raiding party.', 135, 65, 1, 1],
  watch: ['Watchtower', 'Fire arrows at approaching troops.', 112, 45, 1, 4],
  wall: ['Stone Wall', 'Block raiders and funnel them into range.', 92, 8, 1, 42],
  catapult: ['Boulder Catapult', 'Lob boulders at clusters of raiders.', 140, 95, 2, 2],
  post: ['Caravan Post', 'Swap equal bundles with Campfire friends.', 130, 60, 1, 1],
  hall: ['Crew Hall', 'Share the weekly chest and deploy defenders.', 155, 70, 1, 1],
  bastion: ['Sierra Granite Bastion', 'A rugged bunker with a mounted bow.', 370, 65, 1, 1, 0],
  brazier: ['Ohio Flint Brazier Tower', 'Ignite nearby raiders with flaming arrows.', 170, 65, 1, 1, 3],
  obelisk: ['Desert Obsidian Obelisk', 'Cut through armor with an obsidian beam.', 155, 65, 1, 1, 5],
  totem: ['PNW Mist Totem', 'Slow and weaken raiders within four tiles.', 185, 65, 1, 1, 6],
} as const
export type Kind = keyof typeof structures
export const kinds = Object.keys(structures) as Kind[]
export const tower = (k: Kind) => ['watch', 'bastion', 'brazier', 'obelisk', 'catapult', 'totem'].includes(k)
export const wooden = (k: Kind) =>
  ['watch', 'mill', 'barracks', 'post', 'hall', 'catapult', 'totem'].includes(k)
export const troops = [
  ['Trail Ranger', 'Bow • Nearest target', 64, 15, 2, 3.15, 6, 1],
  ['Pioneer Axeman', 'Melee • Sturdy frontline', 126, 24, 1.72, 0.86, 9, 1],
  ['Timber Ram', 'Charge • Triple wall damage', 160, 19, 2, 0.94, 12, 1],
  ['Scout Hound', 'Sprint • Finds resource stores', 56, 14, 3.6, 0.83, 6, 1],
  ['Boulder Trebuchet', 'Siege • Long-range stones', 94, 35, 1.1, 5.2, 20, 3],
  ['Sierra Granite Golem', 'Tank • Splits into two boulders', 355, 28, 1.12, 0.9, 24, 1, 0],
  ['Ohio Flint-Spark Archer', 'Fire • Explosive volley', 110, 33, 2.1, 3.65, 24, 1, 3],
  ['Desert Obsidian Stalker', 'Leap • Hunts defenses', 136, 38, 2.8, 1, 24, 1, 5],
  ['PNW Mist Warden', 'Mist • Heals allies in range', 148, 12, 1.9, 2.6, 24, 1, 7],
] as const
export const short = ['Ranger', 'Axeman', 'Ram', 'Hound', 'Siege', 'Golem', 'Archer', 'Stalker', 'Warden']
export type Tile = { x: number; y: number }
export type Building = Tile & {
  kind: Kind
  id: number
  level: number
  infusion?: number
  finish?: number
  startedAt?: number
  completedAt?: number
}
export type Fort = {
  settlement?: string
  banner?: number
  size?: number
  conquest?: boolean
  roof?: number
  id: string
  name: string
  region: Region
  weather: Weather
  buildings: Building[]
  guards: number[]
  rank: number
  friend?: boolean
  remote?: boolean
}
export const hp = (b: Building) =>
  Math.round(
    structures[b.kind][2] *
      (1 + 0.29 * (b.level - 1)) *
      (b.infusion == null ? 1 : [1.45, 1.3, 1.35, 1, 1.25, 1, 1.4, 1][b.infusion]),
  )
export const bname = (b: Building) =>
  (b.infusion != null ? infusions[b.infusion] + ' ' : '') +
  (b.kind === 'keep' ? ages[b.level - 1] : structures[b.kind][0])
export const build = (id: number, kind: Kind, x: number, y: number, level = 1): Building => ({
  id,
  kind,
  x,
  y,
  level,
})
export const keepLevel = (f: Fort) => f.buildings.find((b) => b.kind === 'keep')!.level
export const border = (_level: number) => 0
export const territory = (level: number) => 12 + 4 * (level - 1)
export const side = (f: Fort) => f.size || 12
export const free = (f: Fort, t: Tile, id = -1) => {
  const edge = border(keepLevel(f))
  return (
    Math.min(t.x, t.y, side(f) - 1 - t.x, side(f) - 1 - t.y) >= edge &&
    !f.buildings.some((b) => b.id !== id && b.x === t.x && b.y === t.y)
  )
}
export function layout(rank: number, region: Region): Building[] {
  const lv = Math.max(1, rank * 2 - 1)
  const ls: Building[] = []
  function add(kind: Kind, x: number, y: number) {
    ls.push(build(ls.length + 1, kind, x, y, lv))
  }
  if (rank < 0) {
    add('keep', 5, 5)
    add('quarry', 3, 9)
    add('mill', 8, 2)
    add('vault', 6, 9)
    return ls
  }
  add('keep', 5, 5)
  add('quarry', 4, 8)
  add('mill', 8, 4)
  if (rank === 0) {
    add('watch', 7, 7)
    for (let y = 4; y <= 6; y++) add('wall', 7, y)
    return ls
  }
  add('barracks', 3, 4)
  add('vault', 8, 7)
  add('watch', 6, 8)

  if (rank > 0) {
    for (let i = 4; i <= 7; i++) add('wall', i, 6)
    add('wall', 6, 5)
    add('wall', 6, 4)
  }
  if (rank > 1) {
    add('catapult', 3, 7)
    add('watch', 8, 3)
    add('hall', 5, 3)
    add((['bastion', 'brazier', 'obelisk', 'totem'] as const)[regions.indexOf(region)], 7, 5)
    for (let i = 3; i < 9; i++) {
      add('wall', i, 9)
      if (i !== 5) add('wall', 2, i)
    }
  }
  if (rank === 3) {
    add('watch', 3, 2)
    add('catapult', 7, 2)
    add('post', 9, 5)
    for (let i = 3; i < 9; i++) add('wall', 9, i === 5 ? 9 : i)
    ls.find((b) => b.kind === 'watch')!.infusion = 3
  }
  return ls
}
export function rival(region: Region, rank: number, friend = false): Fort {
  const place = lands[region],
    i = regions.indexOf(region)
  return {
    region,
    id: (friend ? 'camp-' : 'ai-') + region + rank,
    rank,
    friend,
    name: friend
      ? ['Juniper', 'Rowan', 'Sage', 'River'][i]
      : rank === 0
        ? 'Bandit Outpost'
        : place.names[rank - 1],
    weather: rank === 2 ? { condition: 'rain', tempF: 59 } : place.weather,
    buildings: layout(rank, region),
    guards: rank === 0 ? [1, 0] : rank === 3 ? [0, 1, 0] : [],
  }
}
export const rivals = regions.flatMap((r) => [1, 2, 3].map((rank) => rival(r, rank)))
export const friends = regions.map((r) => rival(r, 1, true))
