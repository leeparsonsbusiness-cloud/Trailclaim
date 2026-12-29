import { Building, Fort, Kind, Tile, primary, side, tower } from './catalog'
import { clamp } from './projection'

// Visual-only. A delivery never awards resources or changes a battle.
type Trip = {
  path: Tile[]
  role: 'miner' | 'logger' | 'courier' | 'ranger' | 'commander' | 'companion' | 'grower'
  delay: number
  cargo?: number
}
type Plan = { trips: Trip[]; roads: Tile[][]; key: string }
const plans = new WeakMap<Fort, Plan>()

export function treeTile(f: Fort) {
  const n = side(f)
  for (let i = 0; i < n * n; i++) {
    const t = { x: (n / 2 + 3 + i) % n, y: (n / 2 + 1 + Math.floor(i / n)) % n }
    if (f.buildings.every((b) => Math.hypot(b.x - t.x, b.y - t.y) > 1.5)) return t
  }
}

// Flood the vacant tiles once per layout. The first and last road segments
// lead under the buildings, but walkers stop one tile away from each entrance.
export function settlement(f: Fort): Plan {
  const n = side(f)
  const key = n + f.region + f.buildings.map((b) => [b.id, b.kind, b.x, b.y].join(',')).join('|')
  const cached = plans.get(f)
  if (cached?.key === key) return cached
  const index = (t: Tile) => t.x + t.y * n
  const coords = (i: number) => ({ x: i % n, y: Math.floor(i / n) })
  const first = (kind: Kind) => f.buildings.find((b) => b.kind === kind)
  const keep = first('keep')!
  const tree = treeTile(f)
  const occupied = new Set(f.buildings.map(index))
  if (tree) occupied.add(index(tree))
  const root = index(keep)
  const parent = new Int32Array(n * n).fill(-1)
  parent[root] = root
  const queue = [root]
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i]
    const { x, y } = coords(at)
    for (const p of [
      y < n - 1 ? at + n : -1,
      x < n - 1 ? at + 1 : -1,
      x > 0 ? at - 1 : -1,
      y > 0 ? at - n : -1,
    ]) {
      if (p < 0 || parent[p] !== -1) continue
      parent[p] = at
      if (!occupied.has(p)) queue.push(p)
    }
  }
  const routes = new Map<number, Tile[]>()
  const trips: Trip[] = [],
    roads: Tile[][] = []
  function connect(target: Tile) {
    const road: Tile[] = []
    for (let p = index(target); p >= 0 && p !== root; p = parent[p]) {
      if (parent[p] < 0) return []
      road.push(coords(p))
    }
    if (!road.length) return []
    roads.push([coords(root), ...road.reverse()])
    return road.slice(0, -1)
  }
  for (const b of f.buildings) if (b.kind !== 'wall' && b.kind !== 'keep') routes.set(b.id, connect(b))
  function add(role: Trip['role'], target: Building | undefined, delay: number, cargo?: number) {
    const path = target && routes.get(target.id)
    if (path?.length) trips.push({ role, path, delay, cargo })
  }
  add('miner', first('quarry'), 1.9, primary(f.region))
  add('logger', first('mill'), 4.3, primary(f.region) + 1)
  add('courier', first('post') || first('vault'), 0.2)
  add(
    'ranger',
    f.buildings.find((b) => tower(b.kind)),
    3.7,
  )
  const rounds = first('barracks') || first('hall') || first('vault')
  add('commander', rounds, 2.4)
  add('companion', rounds, 1.87)
  if (tree) {
    const path = connect(tree)
    if (path.length) trips.push({ role: 'grower', path, delay: 6.9 })
  }
  const plan = { key, trips, roads }
  plans.set(f, plan)
  return plan
}

export function position(trip: Trip, ms: number) {
  const { path, role, delay } = trip
  const step = role === 'miner' || role === 'logger' ? 1.05 : 0.84
  const duration = (path.length - 1) * step
  const rest = 1.55
  const time = (ms / 1000 + delay) % (duration * 2 + rest * 2)
  const returning = time >= duration + rest
  const t = returning ? time - duration - rest : time
  const dist = clamp(t / step, 0, path.length - 1)
  const i = Math.floor(dist)
  const start = returning ? path.length - 1 - i : i
  const a = path[start],
    b = path[start + (returning ? -1 : 1)] || a
  return {
    x: a.x + (b.x - a.x) * (dist - i),
    y: a.y + (b.y - a.y) * (dist - i),
    moving: t < duration,
    direction: { x: b.x - a.x, y: b.y - a.y },
    cargo: returning && t < duration ? trip.cargo : undefined,
    working: !returning && t >= duration,
  }
}

export function construction(b: Building, now: number) {
  if (b.finish == null) return
  // Older kingdoms stored only a deadline. Their original timer remains authoritative.
  const start = b.startedAt ?? b.finish - b.level * (b.kind === 'keep' ? 12000 : 6000)
  const progress = clamp((now - start) / Math.max(1, b.finish - start), 0, 1)
  const phase = progress < 0.3 ? 'Foundation' : progress < 0.76 ? 'Framing' : 'Finishing'
  return { progress, phase, seconds: Math.max(0, Math.ceil((b.finish - now) / 1000)) }
}
