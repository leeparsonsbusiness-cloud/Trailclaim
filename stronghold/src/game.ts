import { journal, award, type Journal, type Specimen, register, logMilestone, daily, rules } from './journey'
import { Battle, Recording, demoAttack } from './battle'
import { type Campaign, campaign, hasPost, ready } from './campaign'
import {
  Building,
  Fort,
  Kind,
  Region,
  Tile,
  Weather,
  build,
  free,
  keepLevel,
  lands,
  layout,
  primary,
  regions,
  rival,
  structures,
  territory,
  troops,
} from './catalog'

export type Profile = {
  id: string
  name: string
  homeRegion: Region
  claimedTrails: number
  totalMiles: number
  totalGainFt: number
}
export type TrailEvent = {
  id: string
  region: Region
  type: 'hike' | 'scan'
  miles?: number
  specimen?: Specimen
  at?: number
}
export type Report = {
  id: string
  log: Recording
  opponent: Fort
  defense: boolean
  percent: number
  stars: number
  loot: number[]
  cups: number
  time: number
  lost: number[]
}
export type Trade = { from: string; name: string; give: number; take: number; amount: number }
export type Mail = { id: string; to: string } & (
  | { type: 'raid'; attacker: Fort; log: Recording }
  | { type: 'trade'; offer: Trade }
  | { type: 'delivery'; item: number; amount: number }
  | { type: 'guards'; squad: number[] }
)
export type Player = {
  fort: Fort
  crew: string
  emblem: number
  miles: number
  week: number
  shield: number
}
export type Save = {
  campaign: Campaign
  journal: Journal
  home: Fort
  bank: number[]
  pending: number[]
  surge: number
  last: number
  cups: number
  army: number[]
  tutorial: number
  shield: number
  log: Report[]
  seen: string[]
  chests: Region[]
  crew: string
  emblem: number
  miles: number
  week: number
  claimed: boolean
  donations: Record<string, number[]>
  trades: Trade[]
  outbox: Mail[]
  firstBonus: number
  events: string[]
  inbox: string[]
  raidDue: number
  muted: boolean
}
export const weekOf = (t: number) => Math.floor((t + 3 * 86400000) / 604800000)
export const starter = (p?: Profile) =>
  p
    ? Math.min(1500, Math.max(0, Math.floor(p.claimedTrails * 6 + p.totalMiles * 2 + p.totalGainFt / 100)))
    : 0
export function start(region: Region, now: number, profile?: Profile, weather?: Weather): Save {
  const bonus = starter(profile),
    base = primary(region)
  const bank = Array(8).fill(0)
  bank[base] = 300 + bonus
  bank[base + 1] = 260 + bonus
  return {
    campaign: campaign(),
    journal: {
      ...journal(profile?.totalMiles || 0, now),
      roof: region === 'ohio_appalachia' || region === 'desert_sw' ? 1 : 0,
    },
    home: {
      size: 12,
      conquest: false,
      roof: region === 'ohio_appalachia' || region === 'desert_sw' ? 1 : 0,
      id: profile?.id || Math.random().toString(36).slice(2),
      name: profile?.name || 'Trailkeeper',
      region,
      weather: weather || lands[region].weather,
      buildings: layout(-1, region),
      guards: [],
      rank: 1,
    },
    bank,
    pending: [82, 38],
    surge: 0,
    last: now,
    cups: 0,
    army: [5, 4, 1, 0, 0, 0, 0, 0, 0],
    tutorial: 1,
    shield: 0,
    log: [],
    seen: [],
    chests: [],
    crew: '',
    emblem: 0,
    miles: 0,
    week: weekOf(now),
    claimed: false,
    donations: {},
    trades: [],
    outbox: [],
    firstBonus: bonus,
    events: [],
    inbox: [],
    raidDue: 0,
    muted: false,
  }
}
export const cap = (s: Save) => 250 + 150 * (s.home.buildings.find((b) => b.kind === 'vault')?.level || 0)
export const capacity = (s: Save) =>
  16 + 4 * (s.home.buildings.find((b) => b.kind === 'barracks')?.level || 0)
export const total = (a: number[]) => a.reduce((x, y) => x + y, 0)
export const rate = (s: Save, i: number) =>
  (s.home.buildings.find((b) => b.kind === (i ? 'mill' : 'quarry'))?.level || 0) *
  0.62 *
  (s.journal.crafted.includes(i ? 2 : 1) ? 1.15 : 1) *
  (s.home.weather.condition === 'clear' ? 1.1 : 1)
export function tick(s: Save, now: number, solo = true) {
  if (now <= s.last) return
  if (weekOf(now) !== s.week) {
    s.week = weekOf(now)
    s.miles = 0
    s.claimed = false
  }
  daily(s.journal, now)
  const surge = Math.max(0, Math.min(now, s.surge) - s.last)
  const boost = Math.max(0, Math.min(now, s.journal.harvestUntil) - s.last)
  const dt = (now - s.last + 2 * surge + Math.max(0, boost - surge)) / 1000
  s.pending = s.pending.map((a, i) => Math.min(cap(s), a + dt * rate(s, i)))
  s.last = now
  for (const b of s.home.buildings)
    if (b.finish && b.finish <= now) {
      b.completedAt = b.finish
      delete b.startedAt
      delete b.finish
      b.level++
      if (b.kind === 'keep') expand(s, b.level)
      logMilestone(s.journal, structures[b.kind][0] + ' reached level ' + b.level, now)
    }
  s.home.rank = keepLevel(s.home) >= 4 ? 3 : keepLevel(s.home) >= 2 ? 2 : 1
  if (solo && s.campaign.held && s.home.conquest && s.raidDue && now >= s.raidDue && now >= s.shield) {
    const r = regions[(primary(s.home.region) / 2 + 1 + (s.log.length % 3)) % 4]
    defend(s, rival(r, 1), demoAttack(s.home, now >>> 0), now)
  }
}
export function expand(s: Save, level: number) {
  const size = territory(level)
  const shift = (size - (s.home.size || 12)) / 2
  if (shift <= 0) return
  s.home.size = size
  for (const b of [...s.home.buildings, ...s.journal.layout]) {
    b.x += shift
    b.y += shift
  }
}
export function collect(s: Save, i: number) {
  const count = Math.floor(s.pending[i])
  s.bank[primary(s.home.region) + i] += count
  s.pending[i] -= count
  if (count) award(s.journal, 'gather', s.last)
  if (s.tutorial === 2 && i === 0 && count) s.tutorial = 3
  return count
}
export function trail(s: Save, event: TrailEvent, now: number) {
  if (event.type === 'scan') return !!(event.specimen && register(s, event.specimen, now))
  if (!event.id || s.events.includes(event.id) || !Number.isFinite(event.miles) || !(event.miles! > 0))
    return false
  if (event.at != null && !Number.isFinite(event.at)) return false
  const t = Math.min(event.at ?? now, now)
  const amt = Math.max(25, Math.floor((event.miles || 0) * 12))
  const id = primary(event.region)
  s.events.push(event.id)
  s.bank[id] += 3 * amt
  s.bank[id + 1] += 3 * amt + 12
  s.surge = Math.max(s.surge, t + 15 * 60000)
  if (event.type === 'hike') {
    s.journal.miles += event.miles!
    s.journal.explorerXP += Math.floor(event.miles! * 100)
    if (!s.journal.visits.includes(event.region)) s.journal.visits.push(event.region)
    logMilestone(s.journal, event.miles + ' mi  ·  ' + lands[event.region].name, t)
    if (event.miles! >= 1) award(s.journal, 'trail', now)
    if (weekOf(t) === s.week) s.miles += Math.max(0, event.miles || 0)
    if (event.region !== s.home.region) s.chests.push(event.region)
  }
  return true
}
export const taskCost = (b: Building) =>
  Math.round((b.kind === 'keep' ? 110 : structures[b.kind][3] * 0.75) * b.level)
export const price = (s: Save, kind: Kind, amount: number = structures[kind][3]): [number, number][] => {
  const id = primary(s.home.region),
    ore = structures[kind][6]
  if (ore === undefined)
    return [
      [id, amount],
      [id + 1, Math.ceil(amount * 0.6)],
    ]
  if (ore !== id && ore !== id + 1)
    return [
      [ore, amount],
      [id + 1, Math.ceil(amount * 0.5)],
    ]
  // A native signature also needs an import. Spend the most plentiful
  // non-native stock and show the exact choice before construction.
  const foreign = s.bank
    .map((_, i) => i)
    .filter((i) => i !== id && i !== id + 1)
    .sort((a, b) => s.bank[b] - s.bank[a])[0]
  return [
    [ore, amount],
    [foreign, Math.ceil(amount * 0.5)],
  ]
}
export function spend(s: Save, costs: [number, number][]) {
  const copy = s.bank.slice()
  for (const [i, amount] of costs) {
    if (copy[i] < amount) return false
    copy[i] -= amount
  }
  s.bank = copy
  return true
}
export function place(s: Save, kind: Kind, t: Tile, id?: number) {
  if (!free(s.home, t, id)) return false
  if (id != null) {
    const b = s.home.buildings.find((b) => b.id === id)
    if (!b) return false
    Object.assign(b, t)
    return true
  }
  const def = structures[kind]
  if (keepLevel(s.home) < def[4] || s.home.buildings.filter((b) => b.kind === kind).length >= def[5])
    return false
  if (kind === 'wall' && s.journal.wallKits > 0) s.journal.wallKits--
  else if (s.tutorial === 1 && kind === 'watch') s.tutorial = 2
  else if (!spend(s, price(s, kind))) return false
  award(s.journal, 'build', s.last)
  logMilestone(s.journal, structures[kind][0] + ' built', s.last)
  s.home.buildings.push({
    ...build(1 + Math.max(...s.home.buildings.map((b) => b.id)), kind, t.x, t.y),
    completedAt: s.last,
  })
  return true
}
export function skipIntro(s: Save) {
  if (s.tutorial === 1 && !place(s, 'watch', { x: 8, y: 6 })) return false
  s.tutorial = 0
  s.campaign.compact = true
  return true
}
export const guardCost = (s: Save): [number, number][] => [[primary(s.home.region) + 1, 21]]
export function muster(s: Save) {
  if (!s.campaign.outpost || !hasPost(s.home) || s.campaign.guard || !spend(s, guardCost(s))) return false
  s.campaign.guard = 3
  award(s.journal, 'train', s.last)
  logMilestone(s.journal, 'River guard • Three defenders ready', s.last)
  return true
}
export const trainPrice = (s: Save, i: number): [number, number][] => [
  [troops[i][8] ?? primary(s.home.region) + 1, troops[i][6]],
]
export function train(s: Save, i: number) {
  if (total(s.army) >= capacity(s) || troops[i][7] > keepLevel(s.home) || !spend(s, trainPrice(s, i)))
    return false
  award(s.journal, 'train', s.last)
  s.army[i]++
  return true
}
export function upgrade(s: Save, b: Building, now: number) {
  if (
    b.finish ||
    b.level >= (b.kind === 'keep' ? 5 : keepLevel(s.home)) ||
    !spend(s, price(s, b.kind, taskCost(b)))
  )
    return false
  b.startedAt = now
  b.finish = now + duration(b, s) * 1000
  return true
}
export const duration = (b: Building, s?: Save) =>
  Math.ceil(b.level * (b.kind === 'keep' ? 12 : 6) * (s?.journal.crafted.includes(4) ? 0.8 : 1))
export function reward(f: Fort, percent: number, stars: number) {
  const m = f.rank === 0 ? 95 : 70 + f.rank * 30
  return [
    Math.round((m * percent) / 100) + (stars ? 34 : 0),
    Math.round((0.82 * m * percent) / 100) + (stars ? 40 : 0),
  ]
}
function report(s: Save, b: Battle, opponent: Fort, time: number, defense: boolean, lost = [0, 0]): Report {
  const { log, percent, stars } = b
  const entry = {
    id: String(time) + '-' + log.seed,
    log,
    opponent,
    defense,
    percent,
    stars,
    loot: reward(log.defenderLayoutSnapshot, percent, stars),
    cups: stars * (12 + opponent.rank * 3),
    time,
    lost,
  }
  s.log.unshift(entry)
  return entry
}
export function finish(s: Save, b: Battle, now: number, solo = true) {
  const c = s.campaign
  if (b.defending) {
    const entry = report(s, b, rival(s.home.region, 0), now, true)
    entry.opponent.name = 'River Raiders'
    entry.stars = b.held ? (b.keep.life === b.keep.max ? 3 : b.keep.life > b.keep.max / 2 ? 2 : 1) : 0
    entry.cups = 0
    entry.loot = [0, 0]
    if (ready(s) && !c.held) {
      if (b.held) {
        c.held = true
        c.retries = 0
        s.journal.gold += 100
        s.journal.gameXP += 150
        logMilestone(s.journal, 'River pass secured • +100 Trail Gold and 150 XP', now)
        if (solo && s.home.conquest) s.raidDue = now + rules.shieldHours * 3600000
      } else c.retries++
    }
    return entry
  }
  const opponent = b.log.defenderLayoutSnapshot
  const entry = report(s, b, opponent, now, false)
  const idx = primary(opponent.region)
  if (b.log.encounter === 'outpost') {
    if (c.outpost || !b.recovered || !b.log.drops.length) {
      entry.loot = [0, 0]
      entry.cups = 0
      entry.stars = 0
      if (!c.outpost) c.retries++
      return entry
    }
    s.tutorial = 0
    c.outpost = true
    c.retries = 0
    c.compact = false
    logMilestone(s.journal, 'The caravan returned • River pass unlocked', now)
  }
  if (entry.stars && !c.victories.includes(opponent.id)) c.victories.push(opponent.id)
  if (b.log.drops.length) award(s.journal, 'raid', now)
  s.cups += entry.cups
  if (opponent.friend && !opponent.remote) delete s.donations[opponent.id]
  entry.loot.forEach((v, i) => (s.bank[idx + i] += v))
  // Rowan lends the introductory patrol. A retry never empties the player's army.
  if (!b.log.encounter) for (const d of b.log.drops) s.army[d.unitType] = Math.max(0, s.army[d.unitType] - 1)
  if (opponent.remote && b.log.drops.length)
    s.outbox.push({
      id: s.home.id + '-' + entry.id,
      to: opponent.id,
      type: 'raid',
      attacker: { ...s.home, remote: true, friend: true },
      log: b.log,
    })
  return entry
}
export function defend(s: Save, attacker: Fort, log: Recording, now: number) {
  if (!s.home.conquest || s.shield > now || log.defenderLayoutSnapshot.id !== s.home.id) return
  const b = new Battle(log).run()
  const lost = s.pending.map((p) => Math.floor((p * rules.lossCap * b.percent) / 100))
  lost.forEach((v, i) => (s.pending[i] -= v))
  s.shield = now + rules.shieldHours * 3600000
  s.raidDue = s.shield + 60000
  s.home.guards = []
  return report(s, b, attacker, now, true, lost)
}
export function receive(s: Save, mail: Mail, now: number) {
  if (mail.to !== s.home.id || s.seen.includes(mail.id)) return
  s.seen.push(mail.id)
  if (mail.type === 'raid') defend(s, mail.attacker, mail.log, now)
  if (mail.type === 'trade') s.trades.push(mail.offer)
  if (mail.type === 'delivery') {
    s.bank[mail.item] += mail.amount
    s.inbox.push('A caravan delivered ' + mail.amount + ' supplies.')
  }
  if (mail.type === 'guards') {
    s.home.guards = s.home.guards.concat(mail.squad).slice(0, 3)
    s.inbox.push('Crew defenders arrived at your hall.')
  }
}

// The independent public preview may seed a local kingdom. Profile saves
// never call this initializer or send these observations to the parent app.
export function demoKingdom(now: number) {
  const s = start('sierra_ca', now)
  s.tutorial = 0
  s.campaign = { ...campaign(true), guard: 3, held: true, compact: true }
  s.army = [7, 5, 2, 3, 0, 0, 0, 0, 0]
  s.home.buildings.push(build(5, 'barracks', 2, 5))
  s.bank = s.bank.map((v, i) => v + (i < 2 ? 800 : 110))
  s.journal.miles = 128
  s.journal.explorerXP = 12800
  s.journal.goal = 250
  s.home.buildings[0].level = 3
  s.home.buildings.push(
    build(6, 'watch', 8, 6),
    build(7, 'hall', 2, 2),
    build(8, 'post', 5, 2),
    build(9, 'brazier', 9, 9),
    build(10, 'catapult', 2, 7),
  )
  for (let i = 0; i < 4; i++) s.home.buildings.push(build(11 + i, 'wall', 2 + i, 10))
  for (const rockName of ['Quartz', 'Amethyst', 'Flint']) {
    register(
      s,
      {
        rockName,
        region: s.home.region,
        captureId: rockName,
        id: 'sample-' + rockName,
        onHike: true,
        at: now - 86400000,
        eligibility: 'eligible',
      },
      now - 86400000,
    )
  }
  s.journal.tasks = []
  s.journal.today = new Date(now).toISOString().slice(0, 10)
  s.journal.visits = ['sierra_ca']
  expand(s, 3)
  s.home.rank = 2
  return s
}
