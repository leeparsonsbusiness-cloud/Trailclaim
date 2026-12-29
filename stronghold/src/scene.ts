import { Fort, Building, Tile, free, lands, primary, Kind } from './catalog'
import { banners } from './campaign'
import { Battle, Block, ring } from './battle'
import { sprite, units, terrain, portrait, items, crew } from './art'

import { type Journal, lightAt, treeStage } from './journey'
import { type Camera, clamp, project } from './projection'
export { type Camera, baseCam, clamp, project } from './projection'
export type Placement = { kind: Kind; id?: number; tile: Tile }
export type Field = {
  w: number
  h: number
  top: number
  bottom: number
  fort: Fort
  cam: Camera
  battle?: Battle
  placing?: Placement
  journal?: Journal
  pending?: number[]
  guide?: number
  aim?: boolean
  frac: number
  time: number
}
export type Draw = {
  image: (asset: any, x: number, y: number, w: number, h: number, alpha?: number, flip?: boolean) => void
  oval: (x: number, y: number, r: number, h: number, fill: string, stroke?: string, sw?: number) => void
  poly: (p: number[], fill: string, stroke?: string, sw?: number) => void
  line: (x: number, y: number, u: number, v: number, color: string, sw: number) => void
  label: (x: number, y: number, text: string, size: number, color: string) => void
}
export function treeTile(f: Fort) {
  const n = f.size || 12
  for (let i = 0; i < n * n; i++) {
    const t = { x: (n / 2 + 3 + i) % n, y: (n / 2 + 1 + Math.floor(i / n)) % n }
    if (f.buildings.every((b) => Math.hypot(b.x - t.x, b.y - t.y) > 1.5)) return t
  }
}
export function size(b: Building, half: number) {
  return half * (b.kind === 'keep' ? 3.95 : b.kind === 'wall' ? 1.86 : b.kind === 'watch' ? 2.64 : 2.87)
}
export function findBuilding(f: Field, x: number, y: number) {
  const { point, half } = project(f)
  const tile = project(f).inverse(x, y)
  const list = [...f.fort.buildings].sort((a, b) => point(b).y - point(a).y)
  return (
    list.find((b) => {
      const p = point(b),
        s = size(b, half),
        farm = b.kind === 'mill' || b.kind === 'quarry'
      return (
        Math.abs(p.x - x) < s * 0.43 &&
        y > p.y - s * 0.79 - (farm && f.pending ? 23 : 0) &&
        y < p.y + s * 0.18
      )
    }) || list.find((b) => b.x === tile.x && b.y === tile.y)
  )
}
const grids = new Map<number, Tile[]>()
export function draw(d: Draw, f: Field, three = false) {
  const n = f.fort.size || 12
  if (!grids.has(n))
    grids.set(
      n,
      Array.from({ length: n * n }, (_, i) => ({ x: i % n, y: Math.floor(i / n) })),
    )
  const cells = grids.get(n)!
  const { w, h, fort, battle: b, placing, frac, time } = f
  const { point, cx, cy, half: a, rise: r } = project(f)
  const condition = fort.weather.condition
  if (!three) {
    const screen = Math.max(w * 1.04, h * 1.5, 33 * a, 49 * r)
    const bgx = clamp(cx, w - screen * 0.5, screen * 0.5),
      bgy = clamp(cy, h - screen / 3, screen / 3)
    if (h > w * 1.26) {
      const ph = Math.max(h * 1.08, 75 * r),
        pw = Math.max(w, ph * 0.5625)
      d.image(
        portrait[fort.region],
        clamp(cx, w - pw / 2, pw / 2),
        clamp(cy + ph * 0.04, h - ph / 2, ph / 2),
        pw,
        ph,
      )
    } else d.image(terrain[fort.region], bgx, bgy, screen, screen / 1.5)
    if (condition !== 'clear')
      d.poly(
        [0, 0, w, 0, w, h, 0, h],
        condition === 'snow' ? '#e6f5ff61' : condition === 'rain' ? '#1028484a' : '#b4e7e83d',
      )
  }
  const light = lightAt(f.journal?.light || 'Day', Date.now())
  const diamond = (x: number, y: number, c: string, s?: string, l = 1) =>
    d.poly([x - a, y, x, y - r, x + a, y, x, y + r], c, s, l)
  if (placing || b || (!three && n <= 16))
    for (const cell of cells) {
      const { x, y } = point(cell),
        outer = ring(cell, n)
      const ok = placing && free(fort, cell, placing.id)
      const here = placing && placing.tile.x === cell.x && placing.tile.y === cell.y
      if (here) diamond(x, y, ok ? '#38f379cc' : '#f04029cc', ok ? '#c5ffd0' : '#ffd2c3', 2.8)
      else if (placing) diamond(x, y, ok ? '#0f473525' : '#89180736', ok ? '#eeffce9d' : '#fce2b234')
      else if (b && !b.defending && outer && !f.aim) diamond(x, y, '#ffe38985', '#fff3ad', 1.35)
      else
        diamond(
          x,
          y,
          (cell.x + cell.y) % 2 ? '#15382609' : '#fffbca0a',
          b && f.aim ? '#fbf3bb90' : '#f6f8c52b',
          0.8,
        )
    }
  const bounds = [
    point({ x: -0.5, y: -0.5 }),
    point({ x: n - 0.5, y: -0.5 }),
    point({ x: n - 0.5, y: n - 0.5 }),
    point({ x: -0.5, y: n - 0.5 }),
  ]
  if (placing || b || (!three && n <= 16))
    d.poly(
      bounds.flatMap((v) => [v.x, v.y]),
      'transparent',
      b ? '#ffef95' : '#fcf0b49c',
      1.6,
    )
  function life(x: number, y: number, n: number, c: string) {
    const l = Math.max(21, a * 1.48)
    d.line(x - l / 2, y, x + l / 2, y, '#16291f', 5)
    d.line(x - l / 2 + 1, y, x - l / 2 + 1 + (l - 2) * n, y, c, 2.8)
  }
  const list: (Building | Block)[] = b ? b.blocks : fort.buildings
  const bar = primary(fort.region)
  // Narrow gravel paths lead to the Keep. Shadows and tracks stay attached
  // to the world when the player changes the camera or relocates a building.
  const keep = point(fort.buildings.find((b) => b.kind === 'keep')!)
  if (!three)
    for (const block of list) {
      if (block.kind === 'keep' || block.kind === 'wall' || block.id === placing?.id) continue
      const p = point(block),
        bend = { x: (p.x + keep.x) / 2 + a * 0.36, y: (p.y + keep.y) / 2 + r * 0.54 }
      for (const [color, scale] of [
        ['#815a303f', 0.44],
        ['#e2bb74a5', 0.33],
      ] as const) {
        d.line(p.x, p.y, bend.x, bend.y, color, a * scale)
        d.line(bend.x, bend.y, keep.x, keep.y, color, a * scale)
      }
    }
  for (const block of [...list].sort((p, q) => point(p).y - point(q).y)) {
    if (placing?.id === block.id) continue
    const { x, y } = point(block),
      s = size(block, a),
      kind = block.kind
    if ('life' in block && block.life <= 0) {
      d.oval(x, y, a * 0.73, r * 0.62, '#57361b8a')
      d.image(items[0], x, y - a * 0.19, a, a * 0.72, 0.7)
      continue
    }
    if (!three) {
      d.oval(x - a * 0.23, y + 0.08 * a, s * 0.53, s * 0.15, '#18341550')
      d.oval(x, y, s * 0.4, s * 0.128, '#42291373')
      if (kind === 'wall') d.oval(x, y, a, r * 0.92, lands[fort.region].stone)
      if (block.infusion === 3 || kind === 'brazier')
        d.oval(x, y, s * 0.49, s * 0.17, '#ff84174a', '#ffbd36', 2)
      d.image(sprite(kind, block.level), x, y - s * 0.355, s, s)
      if (kind === 'wall' && bar) diamond(x, y - r * 0.43, lands[fort.region].stone + '73')
    }
    if (!three && kind === 'keep' && fort.banner != null) {
      const pole = y - s * 0.86
      const fx = x - 0.1 * s,
        dY = Math.sin(time * 0.004) * 1.4
      d.line(fx, pole + 0.19 * s, fx, pole - 0.12 * s, '#432e1e', 2)
      d.poly(
        [
          fx,
          pole - 0.12 * s,
          fx + 0.26 * s,
          pole - 0.1 * s + dY,
          fx + 0.18 * s,
          pole - 0.03 * s + dY,
          fx + 0.26 * s,
          pole + 0.03 * s + dY,
          fx,
          pole + 0.02 * s,
        ],
        banners[fort.banner],
        '#493421',
        0.8,
      )
    }
    if (block.infusion != null)
      d.image(
        items[block.infusion === 3 ? 13 : block.infusion],
        x + s * 0.26,
        y - s * 0.19,
        s * 0.37,
        s * 0.37,
      )
    if (!three && condition === 'snow') {
      d.oval(x, y - 0.62 * s, s * 0.24, s * 0.055, '#eff7ffea')
      d.oval(x - s * 0.21, y - 0.36 * s, s * 0.145, s * 0.038, '#f4f8fbe8')
    }
    if (!b && !placing && ['keep', 'mill', 'hall', 'brazier'].includes(kind)) {
      for (let i = 0; i < 4; i++) {
        const u = (i / 4 + time * 0.00038 + block.id) % 1
        const p = s * (0.015 + 0.035 * u)
        d.oval(x + s * (0.1 - 0.28 * u), y - s * (0.52 + u * 0.38), p, p, u < 0.5 ? '#fff5dc68' : '#fff5dc31')
      }
    }
    if (b && 'life' in block) {
      if (b.focus === block.id && block.life > 0) {
        d.oval(x, y, a * 1.55, r * 1.55, '#ffc95124', '#ffce53', 2)
        d.label(x, y - s - 5, 'TARGET', 11, '#fff3ad')
      }
      if (block.flash > b.tick) d.oval(x, y - s * 0.25, s * 0.42, s * 0.36, '#ffbd6159')
      if (block.life < block.max)
        life(x, y - s * 0.88, block.life / block.max, b.defending ? '#76fb99' : '#ff7750')
      if (condition === 'mist' && ['watch', 'catapult', 'brazier', 'bastion', 'obelisk'].includes(kind))
        d.oval(x, y, s * 0.55, s * 0.18, 'transparent', '#cbffffb5', 1)
    }
    const farm = kind === 'quarry' ? 0 : kind === 'mill' ? 1 : -1
    const amount = farm >= 0 && f.pending ? Math.floor(f.pending[farm]) : 0
    if (!b && !placing && ((amount > 0 && f.pending) || block.finish)) {
      const highlight = f.guide === 2 && farm === 0
      const py = y - s * 0.88 - 8 + (highlight ? Math.sin(time * 0.006) * 4 : 0)
      const v = block.finish ? Math.ceil((block.finish - Date.now()) / 1000) + 's' : String(amount)
      const half = 15 + v.length * 3.5
      d.line(x - half + 9, py, x + half - 9, py, highlight ? '#ffce4b' : '#132e23', 25)
      d.poly([x - 6, py + 10, x + 6, py + 10, x, py + 17], highlight ? '#ffce4b' : '#132e23')
      if (!block.finish) d.image(items[bar + farm], x - half + 9, py, 20, 20)
      d.label(x + (block.finish ? 0 : 10), py + 1, v, 12, highlight ? '#193022' : '#fff8d9')
    }
  }
  // The sheet of water is hidden behind the bluff in the two rear views.
  if (three && ((f.cam.turn || 0) === 0 || f.cam.turn === 3)) {
    const vert = Math.sqrt(2 * (a * a - r * r))
    for (let i = 0; i < 13; i++) {
      const p = point({ x: n / 2 - 1 + Math.sin(i * 6.8) * 0.44, y: n + 1.04 })
      const t = ((time * 0.00074 + i * 0.179) % 1) * 3.8
      d.line(p.x, p.y + t * vert, p.x, p.y + (t + 0.23) * vert, '#ecffff95', Math.max(1, a * 0.055))
    }
  }
  if (!b && !placing && f.journal) {
    const j = f.journal,
      st = treeStage(j.miles),
      spot = treeTile(fort)
    if (spot) {
      const p = point(spot),
        width = (2.1 + st * 0.25) * a
      d.oval(p.x, p.y, width * 0.36, width * 0.12, '#1d432f57', '#fcd37198', 1.3)
      d.image(crew[st < 2 ? 12 : st < 5 ? 13 : st < 7 ? 14 : 15], p.x, p.y - width * 0.4, width, width)
    }
    const routes = fort.buildings.filter((v) => v.kind !== 'wall' && v.kind !== 'keep')
    const walkers = [j.commander, 4 + j.pet, 8, 9, 10, 11]
    if (routes.length)
      walkers.forEach((id, i) => {
        const leader = i === 1 || i === 0
        const end = point(routes[(leader ? 0 : i - 1) % routes.length])
        const phase = time * 0.00064 + (i === 1 ? -0.29 : i * 1.31)
        const t = 0.5 + Math.sin(phase) * 0.3
        const lane = leader ? 1 : i % 2
        const x = keep.x + (end.x - keep.x) * t + (lane ? 0.35 : -0.35) * a
        const y = keep.y + (end.y - keep.y) * t + a * (lane ? 0.54 : 0.27) + (i === 1 ? a * 0.25 : 0)
        const width = Math.max(12, a * (i === 0 ? 1.26 : i === 1 ? 0.89 : 0.84))
        const hop = Math.abs(Math.sin(time * 0.009 + i)) * width * 0.09
        d.oval(x, y, width * 0.35, width * 0.11, '#241c1259')
        d.image(crew[id], x, y - width * 0.39 - hop, width, width, 1, (end.x - keep.x) * Math.cos(phase) < 0)
      })
  }
  if (light !== 'Day') {
    if (!three) d.poly([0, 0, w, 0, w, h, 0, h], light === 'Night' ? '#0c194b82' : '#ea651623')
    for (const b of list)
      if (b.kind !== 'wall' && (!('life' in b) || b.life > 0)) {
        const { x, y } = point(b)
        d.oval(x, y - 0.53 * a, 0.72 * a, 0.63 * a, '#ffb02a33')
        d.oval(x, y - 0.52 * a, 0.095 * a, 0.125 * a, '#fff4a8')
      }
  }
  if (placing) {
    const { x, y } = point(placing.tile),
      valid = free(fort, placing.tile, placing.id)
    const lv = fort.buildings.find((a) => a.id === placing.id)?.level || 1
    const s = size({ kind: placing.kind } as Building, a)
    d.image(sprite(placing.kind, lv), x, y - s * 0.49 + Math.sin(time * 0.005) * 3, s, s, 0.8)
    d.oval(x, y, a * 1.16, r * 1.16, 'transparent', valid ? '#4fff95' : '#ff3322', 3)
  }
  if (b) {
    if (b.log.encounter === 'outpost' && !b.tick && !b.log.drops.length) {
      for (const [x, label] of [
        [0, 'WEST'],
        [n - 1, 'EAST'],
      ] as const) {
        const p = point({ x, y: 5 })
        diamond(p.x, p.y, x ? '#d6582a' : '#f8c453', '#fff6bd', 2)
        d.line(p.x - 15, p.y - 24, p.x + 15, p.y - 24, '#112b21', 20)
        d.label(p.x, p.y - 23, label, 11, '#ffe2a0')
      }
    }
    if (b.defending) {
      for (const dy of [-2, 0, 2]) {
        const p = point({ x: n - 1, y: n / 2 - 1 + dy })
        diamond(p.x, p.y, '#ff63394d', '#ffbc81', 1.8)
      }
    }
    for (const t of b.actors)
      if (t.life > 0) {
        const { x, y } = point({
          x: t.from.x + (t.x - t.from.x) * frac,
          y: t.from.y + (t.y - t.from.y) * frac,
        })
        const s = Math.max(21, a * (t.small ? 0.94 : t.type === 5 ? 2 : 1.57))
        const foe = t.guard !== b.defending
        const moving = t.x !== t.from.x || t.y !== t.from.y
        const jump = moving ? Math.abs(Math.sin((b.tick + frac) * 0.51)) * (t.type === 7 ? 0.5 : 0.11) * s : 0
        d.oval(
          x,
          y,
          s * 0.47,
          s * 0.155,
          foe ? '#aa3508ba' : '#0a241c7c',
          foe ? '#ff7654' : b.rally > b.tick ? '#ffdf5c' : '#98eec1',
          1,
        )
        if (t.type === 8) d.oval(x, y, a * 4.24, r * 4.24, '#d1ffff44', '#d4ffffbb')
        d.image(units[t.type], x, y - jump - s * 0.39, s, s, t.flash > b.tick ? 0.62 : 1, t.face < 0)
        if (t.burn > b.tick) d.image(items[13], x + s * 0.22, y - s * 0.23, s * 0.56, s * 0.56)
        life(x, y - s - jump, t.life / t.max, foe ? '#ff7950' : '#76fb99')
        if (foe)
          d.poly(
            [x - 5, y - s - jump - 11, x + 5, y - s - jump - 11, x, y - s - jump - 5],
            '#f75029',
            '#ffe4bd',
            1,
          )
      }
    for (const e of b.fx) {
      const p = point(e.a),
        q = point(e.b),
        u = clamp((b.tick + frac - e.start) / e.duration, 0, 1)
      const x = p.x + (q.x - p.x) * u,
        y = p.y + (q.y - p.y) * u - a * 0.64
      if (e.kind === 'rock' && u > 0.65) {
        for (let spark = 0; spark < 9; spark++) {
          const phase = (u - 0.65) / 0.35,
            ang = spark * 2.39
          d.line(
            q.x + Math.cos(ang) * phase * a,
            q.y + Math.sin(ang) * phase * a * 0.6,
            q.x + Math.cos(ang) * (phase + 0.4) * a,
            q.y + Math.sin(ang) * (phase + 0.4) * a * 0.6,
            '#ffd167',
            2,
          )
        }
      }
      if (e.kind === 'rock') d.image(items[0], x, y - Math.sin(u * Math.PI) * a * 2, a * 0.92, a * 0.85)
      else if (e.kind === 'horn' || e.kind === 'mist')
        d.oval(q.x, q.y, a * 6 * u, r * 6 * u, 'transparent', e.kind === 'horn' ? '#fff19e' : '#bcf1ee', 3)
      else if (e.kind === 'dust')
        for (let i = 0; i < 8; i++)
          d.oval(
            q.x + Math.sin(i * 5) * u * 2 * a,
            q.y + Math.cos(i * 5) * u * a,
            a * (1 - u) * 0.64,
            a * (1 - u) * 0.54,
            '#ffedbd94',
          )
      else if (e.kind === 'beam' || e.kind === 'heal')
        d.line(p.x, p.y - a, q.x, q.y - a * 0.43, e.kind === 'beam' ? '#ff99fc' : '#c4fcbb', 3)
      else
        d.line(
          x,
          y,
          x + (q.x - p.x) * 0.12,
          y + (q.y - p.y) * 0.12,
          e.kind === 'fire' ? '#ff8534' : '#fffac7',
          3,
        )
    }
  }
  const count = condition === 'rain' ? 95 : condition === 'mist' ? 10 : 45
  for (let i = 0; i < count; i++) {
    const x = ((i * 199.1 + time * (condition === 'mist' ? 0.019 : 0.009)) % (w + 120)) - 60
    const y = (i * 173.8 + time * (condition === 'rain' ? 0.42 : condition === 'snow' ? 0.058 : 0.009)) % h
    if (condition === 'rain') d.line(x, y, x - 4, y + 14, '#d4f3ff70', 1.1)
    else if (condition === 'mist') d.oval(x, y, 120, 16, '#efffff20')
    else if (condition === 'snow') d.oval(x, y, 2.3, 2.3, '#f7fbffcc')
    else d.oval(x, y, 1.5, 1.5, '#fff6a8ad')
  }
}
