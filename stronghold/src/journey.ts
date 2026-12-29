import { type Region, regions, materials } from './catalog'
import type { Save } from './game'

export const rules = {
  onTrail: 100,
  offTrail: 25,
  first: 150,
  repeatFraction: 0.5,
  boostMinutes: 15,
  shieldHours: 12,
  lossCap: 0.15,
  gameLevel: 500,
}
export const minerals = [
  ['Cobblestone', 'Build free wall sections with a masonry kit.'],
  ['Limestone', 'Supply the forge with pale building stone.'],
  ['Quartz', 'Polish a lens to improve quarry yield.'],
  ['Amethyst', 'Shape a purple pendant for your commander.'],
  ['Iron ore', 'Reinforce tools at the forge.'],
  ['Copper', 'Cast fittings for the mill.'],
  ['Marble', 'Polish a ceremonial crest.'],
  ['Pyrite', 'Trade a glinting specimen for a gilded crest.'],
  ['Geode', 'Reveal a quartz reserve.'],
  ['Fossil', 'Make a cast for the museum.'],
  ['Granite', 'Adds to Sierra Granite in the treasury.'],
  ['Sandstone', 'Adds to Berea or Red Sandstone according to region.'],
  ['Flint', 'Adds to Ohio Flint in the treasury.'],
  ['Obsidian', 'Adds to Volcanic Obsidian in the treasury.'],
  ['Basalt', 'Adds to Basalt Stone in the treasury.'],
] as const
export const cuts = [0, 2, 3, 5, 6]
export function mineralIndex(name: string) {
  const value = name.trim().toLowerCase()
  const alias: Record<string, number> = {
    'river cobble': 0,
    cobble: 0,
    'river stone': 0,
    'clear quartz': 2,
    'rose quartz': 2,
    'smoky quartz': 2,
    hematite: 4,
    magnetite: 4,
    'native copper': 5,
    'sierra granite': 10,
    'berea sandstone': 11,
    'red sandstone': 11,
    'ohio flint': 12,
    'volcanic obsidian': 13,
    'basalt stone': 14,
  }
  const exact = minerals.findIndex(([n]) => n.toLowerCase() === value)
  return exact >= 0 ? exact : Object.prototype.hasOwnProperty.call(alias, value) ? alias[value] : -1
}
export type Specimen = {
  id: string
  rockName: string
  region: Region
  at: number
  onHike: boolean
  captureId: string
  eligibility: 'pending' | 'eligible' | 'ineligible'
}
export type Exhibit = Specimen & {
  index: number
  amount: number
  bonus: number
  stock?: number
  historical?: boolean
}
export const steps = [0, 0.01, 10, 50, 100, 250, 500, 1000, 2500, 5000]
export const stages = [
  'Seed',
  'Seedling',
  'Sapling',
  'Young tree',
  'Mature tree',
  'Ancient tree',
  'Majestic tree',
  'Legendary tree',
  'Monumental tree',
  'Eternal tree',
]
export const treeStage = (n: number) => steps.filter((t) => n >= t).length - 1
export const companions = ['Red fox', 'Raccoon', 'Black bear', 'Snowy owl']
export const commanders = ['Pathfinder', 'Mountaineer', 'Bowmaster', 'Sun seeker']
export const colors = ['Pine', 'Copper', 'Indigo', 'Plum']
export const roofs = ['#196252', '#a34c2e', '#2e547d', '#724874']
export type Light = 'Automatic' | 'Day' | 'Sunset' | 'Night'
export function lightAt(value: Light, now: number) {
  const hour = new Date(now).getHours()
  return value === 'Automatic'
    ? hour >= 20 || hour < 6
      ? 'Night'
      : hour >= 17 || hour < 8
        ? 'Sunset'
        : 'Day'
    : value
}
export type Quest = 'gather' | 'build' | 'trail' | 'raid' | 'scan' | 'forge' | 'train'
export const quests: Record<Quest, [string, number]> = {
  gather: ['Collect from the hill', 100],
  build: ['Place a building', 100],
  trail: ['Log a mile', 250],
  raid: ['Complete a raid', 100],
  scan: ['Save an eligible find', 100],
  forge: ['Craft in the forge', 100],
  train: ['Train a troop', 50],
}
export const day = (n: number) => new Date(n).toISOString().slice(0, 10)
export const journal = (miles = 0, now = Date.now()) => ({
  gameXP: 0,
  explorerXP: Math.floor(miles * 100),
  geoXP: 0,
  miles,
  goal: Math.max(10, Math.ceil((miles + 1) / 10) * 10),
  exhibits: [] as Exhibit[],
  ore: minerals.map(() => 0),
  crafted: [] as number[],
  wallKits: 0,
  commander: 0,
  pet: 0,
  petNames: ['Ember', 'Pip', 'Maple', 'Cirrus'],
  roof: 0,
  light: 'Day' as Light,
  efficient: false,
  reduceMotion: false,
  gold: 150,
  owned: [] as string[],
  xpUntil: 0,
  harvestUntil: 0,
  boosts: 0,
  mode: 'Adventure' as 'Adventure' | 'Conquest',
  today: day(now),
  tasks: [] as Quest[],
  claimed: false,
  earned: [] as string[],
  history: [] as { at: number; label: string }[],
  receipts: [] as string[],
  visits: [] as Region[],
  layout: [] as { id: number; x: number; y: number }[],
})
export type Journal = ReturnType<typeof journal>
export function logMilestone(j: Journal, label: string, at: number) {
  j.history.unshift({ at, label })
}
export function daily(j: Journal, now: number) {
  if (j.today !== day(now)) {
    j.today = day(now)
    j.tasks = []
    j.claimed = false
  }
}
export function award(j: Journal, task: Quest, now: number) {
  daily(j, now)
  if (j.tasks.includes(task)) return 0
  j.tasks.push(task)
  const xp = quests[task][1] * (j.xpUntil > now ? 2 : 1)
  j.gameXP += xp
  return xp
}
export function chest(j: Journal, now: number) {
  daily(j, now)
  if (j.claimed || j.tasks.length < 3) return false
  j.claimed = true
  j.gold += 50
  logMilestone(j, 'Daily chest  ·  +50 Trail Gold', now)
  return true
}
export function patchList(s: Save) {
  const j = s.journal
  return [
    ['First foundation', s.home.buildings.some((b) => b.kind === 'watch'), 'Raise a Watchtower'],
    ['First footsteps', j.miles > 0, 'Record a hike'],
    ['Rock rookie', j.exhibits.some((e) => e.amount > 0), 'Save an eligible discovery'],
    ['Apprentice smith', j.crafted.length > 0, 'Craft your first item'],
    ['Trail tactician', s.log.some((r) => !r.defense && r.stars === 3), 'Earn three stars'],
    ['Crystal collector', j.geoXP >= 125, 'Find five rock types'],
    ['Long trail', j.miles >= 100, 'Hike 100 miles'],
    ['Ambassador', j.visits.length >= 4, 'Hike all four regions'],
    ['Fortress architect', s.home.buildings[0].level >= 5, 'Reach Keep 5'],
  ] as const
}
// Accept the minimum museum projection. Never copy private photo metadata,
// route samples or GPS coordinates into a game, room or replay payload.
export function register(s: Save, event: Specimen, now: number) {
  const j = s.journal
  if (
    !regions.includes(event.region) ||
    typeof event.rockName !== 'string' ||
    typeof event.onHike !== 'boolean' ||
    !['pending', 'eligible', 'ineligible'].includes(event.eligibility)
  )
    return
  if (!event.id.trim() || !event.captureId.trim() || !Number.isFinite(event.at)) return
  const prev = j.exhibits.find((v) => v.id === event.id)
  if (
    prev &&
    (prev.eligibility !== 'pending' || event.eligibility === 'pending' || event.captureId !== prev.captureId)
  )
    return
  const { id, at, region, rockName, onHike, captureId, eligibility } = event
  const index = mineralIndex(rockName)
  const e: Exhibit = {
    id,
    at,
    region,
    rockName,
    onHike,
    captureId,
    eligibility,
    index,
    amount: 0,
    bonus: 0,
  }
  if (prev) j.exhibits.splice(j.exhibits.indexOf(prev), 1)
  const duplicate = j.exhibits.some((v) => v.captureId === captureId && v.amount > 0)
  const first = !j.exhibits.some((v) => v.index === index && v.amount > 0)
  if (index >= 0 && eligibility === 'eligible' && !duplicate) {
    const amount = onHike ? rules.onTrail : rules.offTrail
    e.bonus = first ? rules.first : 0
    e.amount = (first ? amount : Math.floor(amount * rules.repeatFraction)) + e.bonus
    if (index >= 10) {
      e.stock =
        index === 11 &&
        (rockName.trim().toLowerCase() === 'red sandstone' ||
          (region === 'desert_sw' && rockName.trim().toLowerCase() !== 'berea sandstone'))
          ? 4
          : cuts[index - 10]
      s.bank[e.stock] += e.amount
    } else j.ore[index] += e.amount
    if (first) j.geoXP += 25
    award(j, 'scan', now)
    logMilestone(
      j,
      rockName + '  ·  +' + e.amount + ' ' + (e.stock == null ? minerals[index][0] : materials[e.stock]),
      now,
    )
    s.surge = Math.max(s.surge, Math.min(now, at) + rules.boostMinutes * 60000)
  }
  j.exhibits.unshift(e)
  return e
}
export const recipes = [
  ['Masonry kit', 0, 100, 'Four free wall sections'],
  ['Quarry lens', 2, 75, 'Permanent +15% quarry yield'],
  ['Copper fittings', 5, 75, 'Permanent +15% mill yield'],
  ['Trail pendant', 3, 60, 'Unlock the plum roof dye'],
  ['Iron mallet', 4, 75, 'Permanent 20% faster upgrades'],
  ['Lime mortar', 1, 50, 'Two free wall sections'],
  ['Geode splitting', 8, 25, 'Extract 50 Quartz'],
  ['Marble crest', 6, 75, 'Earn 40 Trail Gold'],
  ['Gilded crest', 7, 50, 'Earn 30 Trail Gold'],
  ['Fossil cast', 9, 25, 'Earn 25 Trail Gold'],
] as const
export const uniqueCraft = (n: number) => [1, 2, 3, 4, 9].includes(n)
export function craft(j: Journal, index: number, now: number) {
  const [name, rock, amount] = recipes[index]
  if (j.ore[rock] < amount || (uniqueCraft(index) && j.crafted.includes(index))) return false
  j.ore[rock] -= amount
  if (!j.crafted.includes(index)) j.crafted.push(index)
  if (index === 0 || index === 5) j.wallKits += index === 0 ? 4 : 2
  if (index === 6) j.ore[2] += 50
  if (index === 3 && !j.owned.includes('Plum dye')) j.owned.push('Plum dye')
  if (index >= 7) j.gold += [40, 30, 25][index - 7]
  award(j, 'forge', now)
  logMilestone(j, 'Crafted ' + name, now)
  return true
}
export const products = [
  ['Double XP', 50, 'One day of double Stronghold XP. Activate when ready.'],
  ['Indigo dye', 75, 'A blue alpine roof finish.'],
  ['Plum dye', 100, 'A purple roof finish. Also available at the forge.'],
  ['Double harvest', 50, 'One day of boosted production. Does not stack with hike boosts.'],
] as const
export function buy(j: Journal, i: number, id: string, now: number) {
  if (!id || j.receipts.includes(id) || !products[i]) return false
  const [name, cost] = products[i]
  if (j.gold < cost || j.owned.includes(name)) return false
  j.gold -= cost
  j.receipts.push(id)
  if (i === 0) j.boosts++
  else if (i === 3) j.harvestUntil = Math.max(now, j.harvestUntil) + 86400000
  else {
    j.owned.push(name)
    j.roof = i + 1
  }
  logMilestone(j, 'Demo purchase  ·  ' + name, now)
  return true
}
export const goldPacks = [
  [100, '$0.99'],
  [550, '$4.99'],
  [1200, '$9.99'],
  [2600, '$19.99'],
  [7000, '$49.99'],
] as const
// Standalone playtest only. No payment provider or receipt API is invoked.
export function demoGold(j: Journal, pack: number, receipt: string, now: number) {
  if (!receipt || !goldPacks[pack] || j.receipts.includes(receipt)) return false
  const [quantity] = goldPacks[pack]
  j.receipts.push(receipt)
  j.gold += quantity
  logMilestone(j, 'Test pack  ·  +' + quantity + ' Trail Gold', now)
  return true
}
export function activate(j: Journal, now: number) {
  if (j.boosts <= 0) return false
  j.boosts--
  j.xpUntil = Math.max(j.xpUntil, now) + 86400000
  return true
}
export function retrace(s: Save) {
  const saved = s.journal.layout
  if (!saved.length) return false
  const moved = s.home.buildings.map((b) => ({ ...b, ...saved.find((p) => p.id === b.id) }))
  if (new Set(moved.map((b) => b.x + ',' + b.y)).size !== moved.length) return false
  s.home.buildings = moved
  return true
}
