import { Building } from './catalog'
import { crew, items, units } from './art'
import { project } from './projection'
import { treeStage } from './journey'
import { construction, position, settlement, treeTile } from './settlement'
import type { Draw, Field } from './scene'

export function village(d: Draw, f: Field, three: boolean) {
  const j = f.journal!
  const { point, half: a } = project(f)
  const time = f.reduceMotion ? 0 : f.time
  const plan = settlement(f.fort)
  const layers: { depth: number; draw: () => void }[] = []
  const spot = treeTile(f.fort)
  if (spot) {
    const p = point(spot),
      st = treeStage(j.miles),
      width = (2.1 + st * 0.25) * a
    layers.push({
      depth: p.y,
      draw() {
        d.oval(p.x, p.y, width * 0.36, width * 0.12, '#1d432f57', '#fcd37198', 1.3)
        d.image(crew[st < 2 ? 12 : st < 5 ? 13 : st < 7 ? 14 : 15], p.x, p.y - width * 0.4, width, width)
      },
    })
  }
  if (!three) {
    // Share overlapping trail segments. A road remains attached to its tiles
    // when the camera rotates or the Keep expands the map.
    const seen = new Set<string>()
    for (const road of plan.roads)
      for (let i = 1; i < road.length; i++) {
        const tile = road[i],
          key = tile.x + ',' + tile.y
        if (seen.has(key)) continue
        seen.add(key)
        const p = point(road[i - 1]),
          q = point(tile)
        d.line(p.x, p.y, q.x, q.y, '#79503267', a * 0.56)
        d.line(p.x, p.y, q.x, q.y, '#eac081cc', a * 0.42)
      }
  }
  const looks = {
    miner: crew[10],
    logger: crew[8],
    grower: crew[9],
    courier: crew[11],
    commander: crew[j.commander],
    companion: crew[4 + j.pet],
    ranger: units[0],
  }
  plan.trips.forEach((trip) => {
    const state = position(trip, time)
    const { x, y } = point(state),
      q = point({ x: state.x + state.direction.x, y: state.y + state.direction.y })
    const { role } = trip
    const width = Math.max(12, a * (role === 'commander' ? 1.24 : role === 'companion' ? 0.77 : 0.99))
    const lane = role === 'companion' ? 0.33 : role === 'courier' ? -0.23 : 0
    const px = x + a * lane,
      py = y + lane * a * 0.47
    const hop =
      state.moving && !f.reduceMotion ? Math.abs(Math.sin(time * 0.0085 + trip.delay)) * width * 0.085 : 0
    const facing = q.x < x ? -1 : 1
    // WebGL buildings are already composited below this transparent layer.
    if (
      three &&
      f.fort.buildings.some((b) => {
        const p = point(b)
        return (
          p.y > y - a * 0.01 &&
          p.y - y < a * (b.kind === 'wall' ? 1 : b.kind === 'keep' ? 3.1 : 2.2) &&
          Math.abs(px - p.x) < a * (b.kind === 'keep' ? 1.68 : 0.81)
        )
      })
    )
      return
    layers.push({
      depth: py,
      draw() {
        d.oval(px, py, width * 0.35, width * 0.12, '#241c126b')
        d.image(looks[role], px, py - width * 0.39 - hop, width, width, 1, facing < 0)
        if (state.cargo != null)
          d.image(
            items[state.cargo],
            px + width * 0.25 * facing,
            py - width * 0.32 - hop,
            width * 0.56,
            width * 0.56,
          )
        if (state.working && trip.cargo != null && !f.reduceMotion && !j.efficient) {
          const u = (time % 690) / 690
          if (u < 0.6)
            for (let i = 0; i < 3; i++)
              d.oval(px + (i - 1) * u * width, py - width * (0.4 + u * 1.1), 1.4, 1.4, '#fff4a4')
        }
      },
    })
  })
  layers.sort((a, b) => a.depth - b.depth)
  let cursor = 0
  return (until: number) => {
    while (cursor < layers.length && layers[cursor].depth <= until) layers[cursor++].draw()
  }
}

export function jobSite(
  d: Draw,
  block: Building,
  x: number,
  y: number,
  s: number,
  now: number,
  reduced: boolean,
) {
  const work = construction(block, now)
  const scale = Math.max(1, s * 0.032)
  if (!work) {
    if (!block.completedAt || reduced) return
    const t = (now - block.completedAt) / 2100
    if (t < 0 || t >= 1) return
    const alpha = t < 0.6 ? '#ffdb69' : '#fff7b47a'
    d.oval(x, y, s * (0.4 + 0.42 * t), s * (0.14 + 0.15 * t), 'transparent', alpha, scale * (1 - t))
    for (let i = 0; i < 9; i++) {
      const p = x + s * Math.sin(i * 2.4) * (0.37 + 0.23 * t),
        q = y - s * (0.15 + t * 0.65 + Math.cos(i * 2.4) * 0.22)
      const r = scale * (1.7 + Math.sin(t * 9 + i)) * (1 - t)
      d.poly(
        [
          p - r,
          q,
          p - r * 0.21,
          q - r * 0.21,
          p,
          q - r * 1.7,
          p + r * 0.21,
          q - r * 0.21,
          p + r,
          q,
          p + r * 0.21,
          q + r * 0.21,
          p,
          q + r * 1.7,
          p - r * 0.21,
          q + r * 0.21,
        ],
        alpha,
      )
    }
    return
  }
  const tiers = work.progress < 0.3 ? 1 : work.progress < 0.76 ? 2 : 3
  const beam = (u: number, v: number, m: number, n: number) => {
    d.line(x + s * u, y + s * v, x + s * m, y + s * n, '#58321c', scale * 1.45)
    d.line(x + s * u, y + s * v, x + s * m, y + s * n, '#e7ae61', scale * 0.78)
  }
  for (const side of [-1, 1]) {
    const left = 0.24 * side,
      right = 0.46 * side
    beam(left, 0.06, left, -tiers * 0.21)
    beam(right, 0.02, right, -tiers * 0.21 - 0.04)
    for (let k = 0; k < tiers; k++) {
      const v = 0.04 - k * 0.21
      beam(left, v, right, v - 0.23)
      beam(left, v - 0.19, right, v - 0.04)
      beam(left - 0.04, v - 0.21, right + 0.04, v - 0.25)
    }
  }
  const u = reduced ? 0 : (now % 910) / 910
  const bx = x + s * 0.35,
    by = y + s * (0.08 - (tiers - 1) * 0.21)
  d.image(crew[10], bx, by - s * 0.12, s * 0.31, s * 0.31, 1, true)
  if (!reduced && u < 0.55)
    for (let i = 0; i < 3; i++) {
      const p = bx - s * (0.13 + u * 0.34),
        q = by - s * (0.15 + u * (0.25 + i * 0.22))
      d.line(p, q, p - scale, q - scale, '#fff495', scale * 0.7)
    }
  const v = y - s * 0.88 + 12
  d.line(x - 20, v, x + 20, v, '#142b22', 6)
  d.line(x - 19, v, x - 19 + 38 * work.progress, v, '#ffce57', 3.4)
}
