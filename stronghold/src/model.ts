import { architecture, Part } from './architecture'
import type { Building, Fort } from './catalog'

type V = [number, number, number]
type Face = { points: V[]; normal: V; color: string }
type Branch = { plane: Face; same: Face[]; back?: Branch; front?: Branch }
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const epsilon = 1e-6

// Split intersecting surfaces once, in model space. Every camera angle can then
// traverse the same binary space partition from back to front without a GPU.
function partition(faces: Face[]): Branch | undefined {
  if (!faces.length) return
  // Prefer planes that keep faces intact. The first plane of a tower could
  // otherwise slice every distant tree into dozens of SVG paths.
  if (faces.length > 8) {
    let best = Infinity,
      chosen = 0
    for (let i = 0; i < faces.length; i += Math.ceil(faces.length / 10)) {
      const n = faces[i].normal,
        d = dot(n, faces[i].points[0])
      let balance = 0,
        cuts = 0
      for (const f of faces) {
        let a = false,
          b = false
        for (const p of f.points) {
          const dist = dot(p, n) - d
          if (dist > epsilon) a = true
          if (dist < -epsilon) b = true
        }
        if (a && b) cuts++
        else if (a) balance++
        else if (b) balance--
      }
      const score = cuts * 10 + Math.abs(balance)
      if (score < best) {
        chosen = i
        best = score
      }
    }
    const first = faces[chosen]
    faces[chosen] = faces[0]
    faces[0] = first
  }
  const plane = faces[0],
    n = plane.normal,
    offset = dot(plane.points[0], n)
  const back: Face[] = [],
    front: Face[] = [],
    same: Face[] = [plane]
  for (let i = 1; i < faces.length; i++) {
    const face = faces[i],
      ps = face.points
    const ds = ps.map((p) => dot(p, n) - offset)
    const a = ds.some((d) => d > epsilon),
      b = ds.some((d) => d < -epsilon)
    if (!a || !b) {
      ;(a ? front : b ? back : same).push(face)
      continue
    }
    const near: V[] = [],
      far: V[] = []
    ps.forEach((p, k) => {
      const j = (k + 1) % ps.length,
        d = ds[k],
        next = ds[j]
      if (d >= -epsilon) near.push(p)
      if (d <= epsilon) far.push(p)
      if ((d > epsilon && next < -epsilon) || (d < -epsilon && next > epsilon)) {
        const u = d / (d - next)
        const point = p.map((v, t) => v + u * (ps[j][t] - v)) as V
        near.push(point)
        far.push(point)
      }
    })
    front.push({ ...face, points: near })
    back.push({ ...face, points: far })
  }
  return { plane, same, back: partition(back), front: partition(front) }
}

function shade(hex: string, n: V) {
  const v = parseInt(hex.slice(1), 16)
  const gain = 0.68 + 0.49 * Math.max(0, dot(n, [-0.55, 0.73, 0.41])) + 0.08 * n[1]
  return (
    '#' +
    [16, 8, 0]
      .map((shift, i) =>
        Math.min(255, Math.round(((v >> shift) & 255) * gain + [3, 5, 8][i]))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

export function miniature(fort: Fort, b: Building, light: string) {
  let seed = 73
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const faces: Face[] = []
  const part: Part = (kind, x, y, z, w, h, d, c, yaw = 0, roll = 0, pitch = 0) => {
    const sides = [4, 9, 6, 10, 4, 7, 4][kind]
    const radius = sides === 4 && kind !== 6 ? Math.SQRT1_2 : 0.5
    const transform = (a: number, b: number, f: number): V => {
      const l = a * w * Math.cos(roll) - b * h * Math.sin(roll),
        r = a * w * Math.sin(roll) + b * h * Math.cos(roll)
      const j = r * Math.sin(pitch) + f * d * Math.cos(pitch)
      return [
        x + l * Math.cos(yaw) + j * Math.sin(yaw),
        y + h * 0.5 + r * Math.cos(pitch) - f * d * Math.sin(pitch),
        z + j * Math.cos(yaw) - l * Math.sin(yaw),
      ]
    }
    function facet(points: V[]) {
      const [u, v, t] = points
      const [a, b, c1] = sub(v, u),
        [e, f, g] = sub(t, u)
      const cross: V = [b * g - f * c1, e * c1 - a * g, a * f - b * e]
      const len = Math.hypot(...cross)
      if (len < epsilon) return
      const n = cross.map((k) => k / len) as V
      // Fixed elevated camera. Undersides that face straight down cannot appear.
      if (n[1] < -0.9999) return
      faces.push({ points, normal: n, color: shade(c, n) })
    }
    const ring = (height: number, r: number) =>
      Array.from({ length: sides }, (_, i) => {
        const angle = (2 * Math.PI * (i + 0.5)) / sides
        return transform(Math.sin(angle) * r, height, Math.cos(angle) * r)
      })
    const belt = ring(kind === 6 ? 0 : kind === 2 ? -0.18 : -0.5, radius)
    const top = ring(0.5, kind === 5 ? 0.39 : kind === 2 ? 0.27 : radius)
    const peak = transform(0, 0.5, 0),
      bottom = transform(0, -0.5, 0)
    const pointed = kind === 1 || kind === 4 || kind === 6
    if (!pointed) facet(top)
    if (kind !== 6 && kind !== 2) facet([...belt].reverse())
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      facet(pointed ? [belt[i], belt[j], peak] : [belt[i], belt[j], top[j], top[i]])
      if (kind === 6 || kind === 2) facet([belt[j], belt[i], bottom])
    }
  }
  architecture(fort, light, part, rand)({ ...b, x: 0, y: 0 })
  const keep = b.kind === 'keep'
  const extent = keep ? 1.94 : 1.48
  const snow = fort.weather.condition === 'snow'
  const desert = fort.region === 'desert_sw'
  const autumn = fort.region === 'ohio_appalachia'
  const soil = snow ? '#d2e9ec' : desert ? '#d9985f' : autumn ? '#c29c4c' : '#83a957'
  // A footpath, rock outcrops and a few trees provide scale on the display base.
  for (let i = 0; i < 4; i++)
    part(0, 0, 0.002, 0.54 * extent + i * extent * 0.12, 0.48, 0.018, 0.12, '#edd09c', 0.11 * Math.sin(i * 4))
  for (const a of [-1.36, 1.77, -2.78, 2.65]) {
    const x = Math.sin(a) * extent * 0.82,
      z = Math.cos(a) * extent * 0.82
    const height = 0.59 + 0.41 * rand()
    part(3, x, 0, z, 0.086, height * 0.73, 0.086, '#7a4931')
    if (desert) {
      part(5, x, 0.05, z, 0.19, height, 0.19, '#598454')
      part(0, x + 0.12, height * 0.39, z, 0.24, 0.12, 0.12, '#598454')
      part(5, x + 0.19, height * 0.43, z, 0.12, 0.27, 0.12, '#789e53')
    } else
      for (let i = 0; i < 3; i++) {
        const wide = height * (0.53 - i * 0.11)
        part(
          1,
          x,
          height * (0.16 + i * 0.195),
          z,
          wide,
          height * 0.53,
          wide,
          (autumn ? ['#ab4621', '#d66e21', '#f4a73a'] : ['#164f40', '#227456', '#57a159'])[i],
        )
        if (snow) part(1, x, height * (0.28 + i * 0.195), z, wide * 0.84, height * 0.46, wide, '#f5ffff')
      }
  }
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.4 + 0.51,
      r = extent * (0.79 + 0.12 * rand()),
      w = 0.13 + 0.18 * rand()
    if (Math.cos(angle) > 0.92) continue
    part(
      2,
      r * Math.sin(angle),
      -0.04,
      r * Math.cos(angle),
      w,
      w * 0.8,
      w * 0.83,
      i % 2 ? '#aaafa2' : desert ? '#a14c27' : '#577e41',
      angle,
    )
  }
  const height = Math.max(...faces.flatMap((f) => f.points.map((p) => p[1])))
  const scale = Math.min(115 / extent, 164 / (height + 0.12))
  return { root: partition(faces), scale, radius: extent * scale, soil }
}

export function view(model: ReturnType<typeof miniature>, degrees: number) {
  const yaw = (degrees * Math.PI) / 180,
    s = Math.sin(yaw),
    c = Math.cos(yaw)
  const tilt = 0.345,
    k = Math.sqrt(1 - tilt * tilt)
  const eye: V = [s * k, tilt, c * k]
  const paths: { fill: string; d: string }[] = []
  function visit(branch?: Branch) {
    if (!branch) return
    const front = dot(eye, branch.plane.normal) > 0
    visit(front ? branch.back : branch.front)
    for (const f of branch.same) {
      if (dot(eye, f.normal) <= 0.0001) continue
      const path =
        'M' +
        f.points
          .map(([x, y, z]) => {
            const u = 160 + (c * x - s * z) * model.scale
            const v = 174 + ((s * x + c * z) * tilt - y * k) * model.scale
            return u.toFixed(1) + ',' + v.toFixed(1)
          })
          .join('L') +
        'Z'
      const last = paths[paths.length - 1]
      if (last?.fill === f.color) last.d += path
      else paths.push({ fill: f.color, d: path })
    }
    visit(front ? branch.front : branch.back)
  }
  visit(model.root)
  return paths
}
