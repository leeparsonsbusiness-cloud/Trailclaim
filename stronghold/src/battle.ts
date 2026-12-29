import { Building, Fort, Tile, hp, tower, troops, wooden } from './catalog'

export const HZ = 20
export type Drop = { tick: number; unitType: number; gridX: number; gridY: number }
export type Ability = { tick: number; kind: 'horn' | 'barrage'; gridX: number; gridY: number }
export type Recording = {
  seed: number
  defenderLayoutSnapshot: Fort
  drops: Drop[]
  abilities: Ability[]
  seconds: number
  endTick?: number
  // Stored with the replay. Earlier recordings retain the original rules.
  encounter?: 'outpost' | 'defense'
  assist?: boolean
  orders?: { tick: number; target: number }[]
}
export type Target = Tile & { life: number; max: number; cool: number; flash: number }
export type Fighter = Target & {
  type: number
  small: boolean
  guard: boolean
  burn: number
  slow: number
  from: Tile
  face: number
}
export type Block = Building & Target
export type FX = {
  a: Tile
  b: Tile
  start: number
  duration: number
  kind: 'arrow' | 'fire' | 'heal' | 'rock' | 'beam' | 'dust' | 'horn' | 'mist' | 'shard'
}
export const distance = (a: Tile, b: Tile) => Math.hypot(b.x - a.x, b.y - a.y)
const position = ({ x, y }: Tile) => ({ x, y })
export const ring = (p: Tile, n = 12) =>
  p.x >= 0 && p.y >= 0 && p.x < n && p.y < n && Math.min(p.x, p.y, n - 1 - p.x, n - 1 - p.y) === 0
export function record(f: Fort, seed: number): Recording {
  return {
    seed,
    defenderLayoutSnapshot: JSON.parse(JSON.stringify(f)),
    encounter: f.rank === 0 ? 'outpost' : undefined,
    seconds: f.rank === 0 ? 45 : f.rank >= 3 ? 60 : 50,
    drops: [],
    abilities: [],
  }
}
export const loanedPatrol = [5, 4, 1, 0, 0, 0, 0, 0, 0]
const patrolSize = loanedPatrol.reduce((a, b) => a + b, 0)
export const counterattackAt = 7 * HZ
export const secondWaveAt = 11 * HZ
export function invasion(home: Fort, seed: number, assist = false): Recording {
  const log = record(home, seed)
  log.encounter = 'defense'
  log.assist = assist
  log.seconds = 26
  const size = home.size || 12
  const wave = (units: number[], at: number) => {
    units.forEach((unitType, i) =>
      log.drops.push({
        tick: at + i * 12,
        unitType,
        gridX: size - 1,
        gridY: size / 2 - 1 + [0, -1, 1, -2, 2, 0, -1][i],
      }),
    )
  }
  wave([1, 0, 0, 1], 0)
  wave([2, 1, 0, 1, 0], secondWaveAt)
  return log
}
export class Battle {
  get size() {
    return this.log.defenderLayoutSnapshot.size || 12
  }
  tick = 0
  rally = 0
  focus?: number
  blocks: Block[]
  actors: Fighter[] = []
  fx: FX[] = []
  seed: number
  weather: Fort['weather']['condition']
  released = false
  constructor(public log: Recording) {
    this.seed = log.seed
    this.blocks = log.defenderLayoutSnapshot.buildings.map((b) => ({
      ...b,
      life: hp(b),
      max: hp(b),
      cool: 0,
      flash: 0,
    }))
    this.weather = log.defenderLayoutSnapshot.weather.condition
    if (log.encounter === 'outpost') {
      this.spawn(1, { x: 8, y: 5 }, true)
      this.spawn(0, { x: 4, y: 6 }, true)
    } else if (this.defending) {
      const post = this.blocks.find((b) => b.kind === 'barracks') || this.keep
      for (const [i, type] of [0, 1, 0].entries())
        this.spawn(type, { x: post.x - 1 + i, y: post.y + 1 }, true)
      if (log.assist) for (const dx of [-1, 1]) this.spawn(0, { x: this.keep.x + dx, y: this.keep.y }, true)
    }
  }
  get defending() {
    return this.log.encounter === 'defense'
  }
  get keep() {
    return this.blocks.find((b) => b.kind === 'keep')!
  }
  get held() {
    return this.defending && this.keep.life > 0 && this.over && this.log.endTick == null
  }
  get recovered() {
    return (
      this.log.encounter === 'outpost' &&
      this.keep.life <= 0 &&
      this.tick > counterattackAt &&
      !this.guardsLeft
    )
  }
  get guardsLeft() {
    return this.actors.filter((a) => a.life > 0 && a.guard).length
  }
  get percent() {
    return Math.floor((100 * this.blocks.filter((b) => b.life <= 0).length) / this.blocks.length)
  }
  get stars() {
    if (this.log.encounter === 'outpost' && !this.recovered) return 0
    return this.percent === 100
      ? 3
      : this.blocks.some((b) => b.kind === 'keep' && b.life <= 0)
        ? 2
        : this.percent >= 50
          ? 1
          : 0
  }
  get over() {
    if (
      this.defending &&
      (this.keep.life <= 0 ||
        (this.tick > this.log.drops[this.log.drops.length - 1].tick &&
          !this.actors.some((a) => !a.guard && a.life > 0)))
    )
      return true
    if (this.log.encounter === 'outpost') {
      const spent =
        this.log.drops.length === patrolSize &&
        this.log.drops.every((d) => d.tick < this.tick) &&
        !this.actors.some((a) => !a.guard && a.life > 0)
      return spent || this.recovered || this.tick >= (this.log.endTick ?? this.log.seconds * HZ)
    }
    return this.tick >= (this.log.endTick ?? this.log.seconds * HZ) || this.percent === 100
  }
  get seconds() {
    return Math.ceil(this.log.seconds - this.tick / HZ)
  }
  private random() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  private effect(a: Tile, b: Tile, kind: FX['kind'], duration = 6) {
    this.fx.push({ a: position(a), b: position(b), start: this.tick, duration, kind })
  }
  private hit(target: Target, damage: number) {
    if (target.life <= 0) return
    if ('kind' in target && target.kind === 'totem' && this.weather === 'mist' && this.random() < 0.1) return
    target.life = Math.max(0, target.life - damage)
    target.flash = this.tick + 3
    if (!target.life) {
      this.effect(target, target, 'dust', 11)
      if ('type' in target && target.type === 5 && !(target as Fighter).small) {
        for (const dx of [-0.24, 0.24]) this.spawn(5, { x: target.x + dx, y: target.y }, false, true)
      }
    }
  }
  private spawn(type: number, t: Tile, guard = false, small = false) {
    const life = small ? 78 : troops[type][2]
    this.actors.push({
      ...position(t),
      from: position(t),
      type,
      small,
      guard,
      life,
      max: life,
      face: 1,
      cool: 0,
      flash: 0,
      burn: 0,
      slow: 0,
    })
  }
  private nearest<T extends Tile>(
    origin: Tile,
    options: T[],
    score = (t: T) => distance(origin, t),
  ): T | undefined {
    let result: T | undefined,
      best = Infinity
    for (const t of options) {
      const weight = score(t)
      if (weight < best) {
        result = t
        best = weight
      }
    }
    return result
  }
  private aim(a: Fighter): Target | undefined {
    const enemy = this.nearest(
      a,
      this.actors.filter((o) => o.life > 0 && o.guard !== a.guard),
    )
    // Finish the rescue instead of wandering off to hit abandoned buildings.
    if (this.log.encounter === 'outpost' && enemy && (!this.keep.life || distance(a, enemy) <= 3.2))
      return enemy
    if (a.guard || (enemy && distance(a, enemy) < 2.8)) return enemy
    if (this.focus != null) {
      const chosen = this.blocks.find((b) => b.id === this.focus && b.life > 0)
      if (chosen) return chosen
    }
    return this.nearest(
      a,
      this.blocks.filter((b) => b.life > 0),
      (b) => {
        const bonus =
          (a.type === 2 && b.kind === 'wall') ||
          (a.type === 3 && ['mill', 'quarry', 'vault'].includes(b.kind)) ||
          (a.type === 7 && tower(b.kind))
        return distance(a, b) + (bonus ? -20 : b.kind === 'wall' && a.type !== 2 ? 14 : 0)
      },
    )
  }
  // Breadth-first routing to an attack tile. If all entries are sealed,
  // break the nearest blocking section. A stalker jumps directly across.
  private route(a: Fighter, target: Target, range: number): Tile | Block {
    if (a.type === 7 || a.guard) return target
    const walls = this.blocks.filter((b) => b.life > 0 && b.kind === 'wall')
    if (!walls.length) return target
    const blocked = new Set(walls.map((w) => w.y * this.size + w.x))
    const x = Math.round(a.x),
      y = Math.round(a.y)
    const seen = new Set([y * this.size + x])
    const q: { x: number; y: number; first?: Tile }[] = [{ x, y }]
    for (let i = 0; i < q.length; i++) {
      const t = q[i]
      if (distance(t, target) <= Math.max(1, range)) return t.first || target
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]) {
        const x = t.x + dx,
          y = t.y + dy,
          key = y * this.size + x
        if (x < 0 || x >= this.size || y < 0 || y >= this.size || seen.has(key) || blocked.has(key)) continue
        seen.add(key)
        q.push({ x, y, first: t.first || { x, y } })
      }
    }
    return this.nearest(a, walls)!
  }
  private act(a: Fighter) {
    if (a.life <= 0) return
    a.from = position(a)
    if (a.burn > this.tick && this.tick % 10 === 0) this.hit(a, this.weather === 'rain' ? 3.6 : 4)
    if (a.life <= 0) return
    const rally = a.guard === this.defending && this.rally > this.tick ? 1.25 : 1
    const slow = a.slow > this.tick ? 0.65 : 1
    a.cool -= rally
    if (a.type === 8 && this.tick % 10 === 0) {
      for (const friend of this.actors)
        if (
          a.guard === friend.guard &&
          friend.life > 0 &&
          friend.life < friend.max &&
          distance(a, friend) < 3
        ) {
          friend.life = Math.min(friend.max, friend.life + 6)
          this.effect(a, friend, 'heal', 9)
        }
    }
    let target = this.aim(a)
    if (!target) return
    const [, , , dps, speed, range] = troops[a.type]
    let dest: Tile = target
    if (distance(a, target) > range) {
      dest = this.route(a, target, range)
      if ('kind' in dest) target = dest as Block
    }
    a.face = dest.x - dest.y < a.x - a.y ? -1 : 1
    if (distance(a, target) > range) {
      const dist = distance(a, dest) || 1
      const step = Math.min(
        1,
        (speed * slow * rally * (this.weather === 'snow' && !a.guard ? 0.9 : 1)) / (HZ * dist),
      )
      a.x += (dest.x - a.x) * step
      a.y += (dest.y - a.y) * step
    } else if (a.cool <= 0) {
      a.cool += HZ
      const attack = dps * (a.small ? 0.55 : 1) * (slow < 1 ? 0.78 : 1) * (this.random() < 0.09 ? 1.45 : 1)
      if (a.type === 6) {
        this.effect(a, target, 'fire')
        for (const b of [...this.blocks, ...this.actors.filter((o) => o.guard)]) {
          if (distance(target, b) <= 1.6)
            this.hit(
              b,
              attack *
                (target === b ? 1 : 0.56) *
                (this.weather === 'rain' && 'kind' in b && wooden(b.kind) ? 0.9 : 1),
            )
        }
      } else {
        this.effect(a, target, a.type === 4 ? 'rock' : range > 1 ? 'arrow' : 'shard')
        this.hit(target, attack * (a.type === 2 && 'kind' in target && target.kind === 'wall' ? 3 : 1))
      }
    }
  }
  private defend(b: Block) {
    if (b.life <= 0) return
    if (b.infusion === 7) b.life = Math.min(b.max, b.life + 3 / HZ)
    if (!tower(b.kind) || --b.cool > 0) return
    const range = b.kind === 'catapult' ? 5 : 4
    const near = this.actors.filter(
      (a) =>
        a.life > 0 && !a.guard && distance(b, a) <= range - (a.type === 7 && this.weather !== 'mist' ? 1 : 0),
    )
    const a = this.nearest(b, near)
    if (!a) return
    b.cool = b.kind === 'catapult' ? 34 : b.kind === 'obelisk' ? 28 : 20
    if (b.kind === 'totem') {
      for (const e of near) {
        e.slow = this.tick + 26
        this.effect(b, e, 'mist', 12)
      }
      return
    }
    const power = (1 + 0.17 * (b.level - 1)) * (b.infusion === 5 && this.random() < 0.25 ? 2 : 1)
    const burn = b.kind === 'brazier' || b.infusion === 3
    this.effect(
      b,
      a,
      b.kind === 'catapult' ? 'rock' : burn ? 'fire' : b.kind === 'obelisk' ? 'beam' : 'arrow',
      8,
    )
    if (burn) a.burn = this.tick + 50
    if (b.kind === 'catapult') {
      for (const e of this.actors) if (!e.guard && distance(a, e) < 1.6) this.hit(e, 16 * power)
    } else this.hit(a, (b.kind === 'obelisk' ? 32 : b.kind === 'bastion' ? 15 : 10) * power)
  }
  step() {
    if (this.over) return
    this.fx = this.fx.filter((f) => f.start + f.duration > this.tick)
    for (const order of this.log.orders || []) if (order.tick === this.tick) this.focus = order.target
    for (const d of this.log.drops)
      if (d.tick === this.tick && ring({ x: d.gridX, y: d.gridY }, this.size))
        this.spawn(d.unitType, { x: d.gridX, y: d.gridY })
    for (const e of this.log.abilities)
      if (e.tick === this.tick) {
        const tile = { x: e.gridX, y: e.gridY }
        if (e.kind === 'horn') {
          if (this.defending) {
            this.spawn(0, this.keep, true)
            this.spawn(1, this.keep, true)
          }
          this.rally = this.tick + 6 * HZ
          this.effect(tile, tile, 'horn', 18)
        } else {
          for (let i = 0; i < 5; i++)
            this.effect(
              { x: tile.x - 2 - i * 0.3, y: tile.y - 3 + i * 0.15 },
              { x: tile.x + this.random() * 2 - 1, y: tile.y + this.random() * 2 - 1 },
              'rock',
              7 + i,
            )
          const targets = this.defending
            ? this.actors.filter((a) => !a.guard)
            : [...this.blocks, ...this.actors.filter((a) => a.guard)]
          for (const b of targets) if (distance(tile, b) <= 2.12) this.hit(b, this.defending ? 140 : 122)
        }
      }
    if (this.log.encounter === 'outpost' && this.tick === counterattackAt) {
      this.spawn(1, { x: 5, y: 4 }, true)
      if (!this.log.assist) this.spawn(0, { x: 4, y: 5 }, true)
      this.effect(this.keep, this.keep, 'horn', 20)
    }
    if (!this.log.encounter && !this.released && this.actors.length) {
      this.released = true
      const hall = this.blocks.find((b) => b.kind === 'hall' && b.life > 0)
      if (hall) for (const t of this.log.defenderLayoutSnapshot.guards) this.spawn(t, hall, true)
    }
    for (const b of this.blocks) this.defend(b)
    for (const a of this.actors) this.act(a)
    this.tick++
  }
  run() {
    while (!this.over) this.step()
    return this
  }
}
export function demoAttack(home: Fort, seed: number) {
  const log = record(home, seed)
  for (let i = 0; i < 7; i++)
    log.drops.push({
      tick: i * 10,
      unitType: [1, 0, 0, 3, 2, 1, 0][i],
      gridX: (home.size || 12) - 1,
      gridY: (home.size || 12) / 2 - 3 + i,
    })
  const mid = (home.size || 12) / 2
  log.abilities.push(
    { tick: 42, kind: 'horn', gridX: mid, gridY: mid },
    { tick: 103, kind: 'barrage', gridX: mid, gridY: mid - 1 },
  )
  return log
}
