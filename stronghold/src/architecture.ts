import { banners } from './campaign'
import { Building, Fort, regions } from './catalog'
import { roofs } from './journey'

// The map and the architect's table share the same unit primitives. Coordinates
// are measured at the centre of a part's base, with Y up and Z towards the gate.
export type Part = (
  shape: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  yaw?: number,
  roll?: number,
  pitch?: number,
) => void
export function architecture(
  fort: Pick<Fort, 'region' | 'banner' | 'roof' | 'weather'>,
  light: string,
  part: Part,
  rand: () => number,
) {
  const area = regions.indexOf(fort.region),
    desert = area === 2,
    autumn = area === 1,
    coast = area === 3
  const snow = fort.weather.condition === 'snow',
    night = light === 'Night',
    dusk = light === 'Sunset'
  const choose = (a: string[]) => a[Math.floor(rand() * a.length)]
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, a = 0) =>
    part(0, x, y, z, w, h, d, c, a)
  const rock = (x: number, y: number, z: number, w: number, h: number, d: number, c: string) =>
    part(2, x, y, z, w, h, d, c, rand() * 5)
  const stone = ['#adb1ab', '#d5ab74', '#bc6945', '#647782'][area]
  const stone2 = ['#667382', '#a7744b', '#8f422f', '#3a5054'][area]
  const wood = coast ? '#833f25' : '#714023',
    log = '#b56e37',
    gold = '#f5b733',
    ivory = '#ffe3a2'
  const roof = roofs[fort.roof ?? (desert || autumn ? 1 : 0)]
  const roofTrim = coast ? '#1a3945' : desert ? '#7a3426' : '#273e40'
  return (b: Building) => {
    const x = b.x,
      z = b.y,
      k = b.kind,
      lv = b.level
    const base = (w: number, h: number, c: string, y = 0.02) => box(x, y, z, w, h, w, c)
    const cap = (x: number, z: number, y: number, w: number, h: number, c = roof) => {
      if (desert) {
        box(x, y, z, w, 0.11, w, '#e09859')
        box(x, y + 0.11, z, w * 0.79, 0.13, w * 0.79, c)
        for (const dir of [-1, 1]) box(x + dir * w * 0.42, y + 0.09, z, w * 0.09, 0.24, w, c)
        return
      }
      const layers = coast ? 2 : 1
      for (let i = 0; i < layers; i++) {
        const r = w * (1 - i * 0.27),
          l = y + i * h * 0.35
        box(x, l, z, r, 0.083, r, roofTrim)
        part(4, x, l + 0.073, z, r, h * (coast ? 0.9 : 1), r, c)
        if (snow) part(4, x, l + h * 0.38, z, r * 0.66, h * 0.71, r * 0.66, '#eef8fb')
      }
    }
    const flag = (x: number, z: number, y: number) => {
      part(3, x, y, z, 0.044, 0.72, 0.044, wood)
      box(x + 0.23, y + 0.38, z, 0.46, 0.29, 0.035, fort.banner == null ? '#c93515' : banners[fort.banner])
      box(x + 0.19, y + 0.44, z, 0.09, 0.17, 0.049, gold)
      rock(x, y + 0.69, z, 0.11, 0.12, 0.11, gold)
    }
    function windowAt(x: number, z: number, y: number, w: number, h: number) {
      box(x, y, z, w + 0.06, h + 0.07, 0.055, roofTrim)
      box(x, y + 0.03, z, w, h, 0.065, night || dusk ? '#fff692' : ivory)
      box(x, y + 0.03, z, 0.025, h, 0.07, wood)
    }
    // The quartermaster marks reinforced buildings with one brass rivet
    // per upgrade. The markers stay visible on the real map and the preview.
    if (lv > 1 && k !== 'keep') {
      const front = k === 'wall' ? 0.506 : 0.595
      box(x, 0.018, z + front, 0.54, 0.105, 0.048, roofTrim)
      for (let i = 0; i < lv - 1; i++)
        box(x + (i - (lv - 2) / 2) * 0.116, 0.036, z + front + 0.025, 0.069, 0.069, 0.04, gold)
    }
    if (k === 'wall') {
      base(1, 0.23, stone2)
      base(0.91, 0.4, stone, 0.25)
      base(1, 0.095, stone2, 0.65)
      if (lv >= 2) base(0.96, 0.064, lv >= 4 ? gold : roofTrim, 0.38)
      if (lv >= 3) base(0.96, 0.064, lv >= 5 ? gold : roofTrim, 0.55)
      for (const a of [-1, 1])
        for (const c of [-1, 1]) box(x + a * 0.335, 0.72, z + c * 0.335, 0.26, 0.18, 0.26, stone)
      return
    }
    if (k === 'keep') {
      const h = 0.89 + lv * 0.17
      base(1.87, 0.2, stone2)
      base(1.72, 0.22, stone, 0.22)
      base(1.4, h, lv === 1 ? log : desert ? '#e8a363' : autumn ? '#e5b676' : '#f6dfb1', 0.42)
      base(1.53, 0.115, wood, 0.8)
      if (lv >= 3) base(1.5, 0.074, lv >= 4 ? gold : stone2, h - 0.12)
      if (lv >= 5) {
        base(1.49, 0.065, gold, 0.97)
        for (const dx of [-0.39, 0.39])
          box(
            x + dx,
            0.94,
            z + 0.72,
            0.19,
            0.41,
            0.055,
            fort.banner == null ? '#b53e29' : banners[fort.banner],
          )
      }
      for (const i of [-0.47, 0, 0.47]) windowAt(x + i, z + 0.71, h - 0.015, 0.145, 0.29)
      for (const i of [-0.55, -0.3, 0, 0.3, 0.55]) box(x + 0.71, h, z + i, 0.06, 0.29, 0.115, roofTrim)
      cap(x, z, h + 0.42, 1.73, coast ? 1.12 : 0.91)
      for (const dir of [-1, 1])
        for (const side of [-1, 1]) {
          if (lv === 1 && side === -1) continue
          const xx = x + dir * 0.746,
            zz = z + side * 0.727,
            ht = side === 1 ? h * 0.86 : h * 1.28
          const round = !desert && !coast
          part(round ? 3 : 0, xx, 0.15, zz, 0.57, ht, 0.57, lv === 1 ? wood : stone)
          part(round ? 3 : 0, xx, ht + 0.1, zz, 0.7, 0.17, 0.7, stone2)
          if (round) {
            part(1, xx, ht + 0.26, zz, 0.82, 0.67, 0.82, roof)
            rock(xx, ht + 0.86, zz, 0.12, 0.14, 0.12, gold)
          } else cap(xx, zz, ht + 0.24, 0.76, 0.57)
          windowAt(xx, zz + 0.27, ht - 0.3, 0.1, 0.19)
        }
      box(x, 0.22, z + 0.82, 0.63, 0.78, 0.2, stone2)
      box(x, 0.22, z + 0.94, 0.43, 0.62, 0.11, wood)
      for (const a of [0.39, 0.67]) box(x, a, z + 1, 0.42, 0.05, 0.04, gold)
      for (let i = 0; i < 3; i++) box(x, 0.02, z + 1 + i * 0.115, 0.69, 0.23 - i * 0.073, 0.17, stone)
      const peak = h + (desert ? 0.62 : coast ? 1.92 : 1.38)
      flag(x, z, peak - 0.05)
      if (lv >= 4)
        for (const dir of [-1, 1]) flag(x + dir * 0.74, z - 0.73, h * 1.28 + (desert ? 0.44 : 0.88))
      return
    }
    base(1.18, 0.13, stone2)
    if (k === 'quarry') {
      for (let i = 0; i < 13; i++)
        rock(
          x + rand() - 0.5,
          0.13,
          z + rand() - 0.5,
          0.48,
          0.42 + rand() * 0.55,
          0.55,
          choose([stone, stone2, '#e5dec7']),
        )
      box(x - 0.39, 0.11, z - 0.39, 0.14, 1.4, 0.14, wood)
      box(x, 1.43, z - 0.39, 1.17, 0.14, 0.14, log)
      box(x + 0.49, 0.8, z - 0.39, 0.035, 0.66, 0.035, wood)
      part(5, x + 0.48, 0.68, z - 0.39, 0.36, 0.26, 0.36, wood)
      if (lv > 1) {
        box(x, 0.15, z + 0.49, 0.97, 0.25, 0.27, wood)
        for (let i = 0; i < lv - 1; i++)
          box(x - 0.35 + 0.23 * i, 0.38, z + 0.49, 0.205, 0.17, 0.25, lv >= 4 ? gold : stone)
      }
    } else if (k === 'watch' || k === 'brazier' || k === 'bastion') {
      const h = k === 'bastion' ? 0.8 : 1.4 + lv * 0.08
      part(5, x, 0.12, z, 0.97, h, 0.97, k === 'brazier' ? '#ab4630' : stone)
      for (const a of [-1, 1])
        for (const c of [-1, 1]) box(x + 0.34 * a, 0.13, z + 0.34 * c, 0.093, h, 0.096, wood)
      base(1.14, 0.18, wood, h)
      base(1.05, 0.13, log, h + 0.18)
      if (k === 'brazier') {
        part(5, x, h + 0.31, z, 0.81, 0.36, 0.81, roofTrim)
        part(6, x, h + 0.52, z, 0.59, 0.88, 0.59, '#ff6614')
        part(6, x + 0.12, h + 0.55, z + 0.1, 0.48, 0.62, 0.49, gold)
      } else {
        for (const a of [-1, 1])
          for (const c of [-1, 1]) box(x + 0.38 * a, h + 0.27, z + 0.38 * c, 0.11, 0.44, 0.11, wood)
        cap(x, z, h + 0.71, 1.26, 0.63)
      }
    } else if (k === 'catapult') {
      for (const d of [-1, 1]) {
        box(x + d * 0.31, 0.13, z, 0.19, 0.75, 0.17, log)
        part(3, x + d * 0.46, 0.14, z, 0.58, 0.17, 0.58, wood, 0, Math.PI / 2)
      }
      part(0, x, 0.25, z, 0.17, 1.25, 0.14, wood, 0, 0, 0.69)
      rock(x, 1.28, z + 0.38, 0.63, 0.52, 0.58, stone2)
    } else if (k === 'obelisk') {
      base(0.91, 0.28, '#472a59', 0.18)
      part(6, x, 0.3, z, 0.87, 2.25, 0.87, '#341b49')
      part(6, x, 2, z, 0.39, 0.67, 0.39, '#fe6ee1')
    } else if (k === 'totem') {
      for (let i = 0; i < 5; i++)
        base(0.62, 0.34, [wood, '#298d86', log, '#468a8e', wood][i], 0.15 + i * 0.34)
      box(x, 1.25, z, 1.63, 0.23, 0.29, '#264d50')
      cap(x, z, 1.86, 0.96, 0.48)
    } else {
      const h = (k === 'hall' || k === 'vault' ? 1.14 : 0.82) + 0.066 * (lv - 1)
      if (lv > 1) base(1.1, 0.079, lv > 3 ? gold : wood, h - 0.05)
      if (lv >= 3) windowAt(x + 0.31, z + 0.52, 0.45, 0.115, 0.22)
      base(1, h, k === 'vault' ? stone : k === 'hall' ? '#eed7a1' : log, 0.15)
      for (const i of [-0.47, 0.47])
        for (const j of [-0.47, 0.47]) box(x + i, 0.15, z + j, 0.12, h, 0.12, wood)
      box(x, 0.15, z + 0.51, 0.35, 0.59, 0.065, wood)
      windowAt(x - 0.31, z + 0.52, 0.45, 0.115, 0.22)
      for (const i of [-0.24, 0.24]) box(x + 0.51, 0.48, z + i, 0.045, 0.23, 0.21, ivory)
      cap(x, z, h + 0.15, 1.39, 0.71, k === 'barracks' ? '#ae4128' : k === 'vault' ? gold : roof)
      if (k === 'mill') {
        for (let i = 0; i < 3; i++)
          part(3, x + 0.66, 0.24 + i * 0.19, z, 0.27, 0.96, 0.27, log, 0, 0, Math.PI / 2)
        box(x + 0.28, h + 0.29, z - 0.24, 0.21, 0.66, 0.21, stone2)
      }
      if (k === 'vault')
        for (let i = 0; i < 5; i++)
          rock(x + 0.32 + rand() * 0.33, 0.17, z + 0.33 + rand() * 0.34, 0.33, 0.34, 0.33, gold)
      if (k === 'hall' || k === 'barracks') flag(x, z, h + (desert ? 0.34 : 0.9))
      if (k === 'post')
        for (let i = 0; i < 5; i++)
          box(x + 0.2 * i - 0.4, 0.75, z + 0.62, 0.2, 0.09, 0.53, i % 2 ? ivory : '#ce4d22')
    }
  }
}
