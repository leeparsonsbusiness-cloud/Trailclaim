import { award, minerals, logMilestone, type Exhibit } from './src/journey'
import { materials, structures, primary, type Region } from './src/catalog'
import { type Save, type Profile, weekOf } from './src/game'

type Source = { id: string; region: Region; amount: number }
type Founder = Source & { type: 'founder'; trails: number; gain: number; miles: number }
type Hike = Source & { type: 'hike'; miles: number; at: number; history: boolean }
export type Scan = Source & {
  type: 'scan'
  at: number
  index: number
  stock: number | null
  onHike: boolean
  bonus: number
  history: boolean
}
export type Book = {
  owner: string
  region: Region
  receipts: (Founder | Hike | Scan)[]
  museum: { id: string; rockName: string; index: number; at: number; pending: boolean }[]
}
export type Cloud = Book & { state: Save | null; revision: number; token: string | null }

export function identity(book: Book, name: string): Profile {
  const prior = book.receipts.find((v): v is Founder => v.type === 'founder')
  return {
    id: book.owner,
    name,
    homeRegion: book.region,
    claimedTrails: prior?.trails || 0,
    totalGainFt: prior?.gain || 0,
    totalMiles: prior?.miles || 0,
  }
}

// A receipt is applied together with its cursor in the same saved JSON value.
// The collection is replaced from its owner projection, never inferred from inventory.
export function reconcile(s: Save, book: Book, now: number) {
  if (s.home.id !== book.owner || s.home.region !== book.region) throw Error('Wrong kingdom')
  const j = s.journal,
    seen = new Set(s.events)
  const scans = new Map<string, Scan>(),
    types = new Set<number>()
  let count = 0
  for (const v of book.receipts) {
    if (v.type === 'scan') {
      scans.set(v.id, v)
      types.add(v.index)
    }
    const key = v.type + '/' + v.id
    if (seen.has(key)) continue
    s.events.push(key)
    seen.add(key)
    if (v.type === 'founder') {
      // start() already includes the starter formula. Honor the server cap.
      const diff = v.amount - s.firstBonus
      s.bank[primary(v.region)] += diff
      s.bank[primary(v.region) + 1] += diff
      s.firstBonus = v.amount
      if (v.amount > 0) logMilestone(j, 'Founder’s banner • ' + v.trails + ' verified trails', now)
      continue
    }
    if (v.type === 'hike') {
      if (!j.visits.includes(v.region)) {
        j.visits.push(v.region)
        if (v.history && v.region !== s.home.region) s.chests.push(v.region)
      }
      if (v.history) continue
      const base = primary(v.region)
      s.bank[base] += v.amount
      s.bank[base + 1] += v.amount + 12
      if (v.region !== s.home.region) s.chests.push(v.region)
      j.miles += v.miles
      j.explorerXP += Math.floor(v.miles * 100)
      if (weekOf(v.at) === s.week) s.miles += v.miles
      if (v.miles >= 1) award(j, 'trail', now)
      logMilestone(j, v.miles + ' verified miles', v.at)
    } else {
      if (v.stock == null) j.ore[v.index] += v.amount
      else s.bank[v.stock] += v.amount
      if (v.history) continue
      award(j, 'scan', now)
      logMilestone(j, 'Rock discovery • +' + v.amount + ' materials', v.at)
    }
    count++
    s.surge = Math.max(s.surge, Math.min(now, v.at) + 900000)
  }
  j.geoXP = types.size * 25
  const next = book.museum.map((m): Exhibit => {
    const paid = scans.get(m.id)
    return {
      id: m.id,
      captureId: m.id,
      rockName: m.rockName,
      at: paid?.at ?? m.at,
      index: paid?.index ?? m.index,
      region: paid?.region ?? book.region,
      eligibility: paid ? 'eligible' : m.pending ? 'pending' : 'ineligible',
      amount: paid?.amount ?? 0,
      bonus: paid?.bonus ?? 0,
      onHike: paid?.onHike ?? false,
      stock: paid?.stock ?? undefined,
      historical: paid?.history,
    }
  })
  j.exhibits = next
  return count
}
export function snapshot(s: Save): Save {
  return {
    ...s,
    log: s.log.slice(0, 30),
    journal: { ...s.journal, exhibits: [], history: s.journal.history.slice(0, 160) },
  }
}

// Read the prior receipt cursor before reconcile advances it. This view never
// applies a reward, and the collection and production buttons stay independent.
export function homecoming(s: Save, book: Book | undefined, at: number) {
  if (s.tutorial || (book && book.owner !== s.home.id)) return
  const seen = new Set(s.events)
  const totals = new Map<string, number>()
  const add = (name: string, n: number) => totals.set(name, (totals.get(name) || 0) + n)
  let scans = 0
  for (const v of book?.receipts || []) {
    const key = v.type + '/' + v.id
    if (v.type === 'founder' || v.history || seen.has(key)) continue
    seen.add(key)
    if (v.type === 'scan') {
      scans++
      add(v.stock == null ? minerals[v.index][0] : materials[v.stock], v.amount)
    } else {
      const i = primary(v.region)
      add(materials[i], v.amount)
      add(materials[i + 1], v.amount + 12)
    }
  }
  const arrivals = Array.from(totals, ([name, n]) => '+' + n + ' ' + name)
  const completed = s.home.buildings
    .filter((b) => b.finish && b.finish <= at)
    .map((b) => structures[b.kind][0] + ' reached level ' + (b.level + 1))
  if (at - s.last < 15 * 60000 && !arrivals.length) return
  return { arrivals, completed: [...new Set(completed)], scans }
}
