import * as G from 'three'
import { banners } from './campaign'
import { Field, project, treeTile } from './scene'
import { lightAt, roofs } from './journey'
import { regions } from './catalog'

// All primitives have unit dimensions. Batch by shape so a forest costs the
// same number of draw calls as the first pine. Height is measured from ground.
function landscape(f: Field, light: string) {
  const group = new G.Group(),
    fort = f.fort,
    n = fort.size || 12,
    m = (n - 1) / 2
  const area = regions.indexOf(fort.region),
    desert = area === 2,
    autumn = area === 1,
    coast = area === 3
  const snow = fort.weather.condition === 'snow',
    night = light === 'Night',
    dusk = light === 'Sunset'
  let seed = 1948 + area
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const choose = (a: string[]) => a[Math.floor(rand() * a.length)]
  const shapes = [
    new G.BoxGeometry(),
    new G.ConeGeometry(0.5, 1, 9),
    new G.DodecahedronGeometry(0.5),
    new G.CylinderGeometry(0.5, 0.5, 1, 10),
    new G.ConeGeometry(0.707, 1, 4).rotateY(Math.PI / 4),
    new G.CylinderGeometry(0.39, 0.5, 1, 7),
    new G.OctahedronGeometry(0.5),
    new G.CylinderGeometry(0.5, 0.5, 1, 3).rotateZ(Math.PI / 2).rotateY(Math.PI / 2),
  ]
  const entries = shapes.map(() => [] as [G.Matrix4, G.Color][])
  const aux = new G.Object3D()
  function part(
    i: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: string,
    turn = 0,
    tilt = 0,
    pitch = 0,
  ) {
    aux.position.set(x, y + h / 2, z)
    aux.rotation.set(pitch, turn, tilt, 'YXZ')
    aux.scale.set(w, h, d)
    aux.updateMatrix()
    entries[i].push([aux.matrix.clone(), new G.Color(tint)])
  }
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, a = 0) =>
    part(0, x, y, z, w, h, d, c, a)
  const rock = (x: number, y: number, z: number, w: number, h: number, d: number, c: string) =>
    part(2, x, y, z, w, h, d, c, rand() * 5)
  const water = night ? '#1e576a' : desert ? '#469da2' : '#36a2aa'
  const soil = snow ? '#c7d9d7' : ['#89ae50', '#b3a548', '#dfa660', '#699966'][area]
  const stone = ['#adb1ab', '#d5ab74', '#bc6945', '#647782'][area]
  const stone2 = ['#667382', '#a7744b', '#8f422f', '#3a5054'][area]
  const wood = coast ? '#833f25' : '#714023',
    log = '#b56e37',
    gold = '#f5b733',
    ivory = '#ffe3a2'
  const roof = roofs[fort.roof ?? (desert || autumn ? 1 : 0)]
  const roofTrim = coast ? '#1a3945' : desert ? '#7a3426' : '#273e40'
  const lawn = snow
    ? ['#f7faff', '#a8c5ca', '#e2eeeb']
    : desert
      ? ['#dc8742', '#f4c582', '#c57938']
      : autumn
        ? ['#bfad52', '#e2bb55', '#948039']
        : coast
          ? ['#4f8051', '#769d45', '#547741']
          : ['#a7c95b', '#789742', '#99b946', '#a6ba4e']
  const list = f.battle?.blocks || fort.buildings
  const keep = fort.buildings.find((b) => b.kind === 'keep')!
  const tree = treeTile(fort)
  function vegetation(x: number, z: number, h: number, y = 0) {
    if (desert) {
      const c = choose(['#608043', '#4a8057', '#698455'])
      part(3, x, y, z, h * 0.17, h, h * 0.17, c)
      for (const dir of [-1, 1]) {
        box(x + dir * h * 0.13, y + h * (dir === 1 ? 0.35 : 0.52), z, 0.31 * h, 0.13 * h, 0.12 * h, c)
        part(3, x + dir * h * 0.23, y + h * (dir === 1 ? 0.35 : 0.52), z, h * 0.13, h * 0.32, h * 0.13, c)
      }
      rock(x, y + h * 0.95, z, h * 0.14, h * 0.12, h * 0.14, '#f57838')
      return
    }
    part(3, x, y, z, h * 0.105, h * 0.64, h * 0.105, wood)
    if (autumn) {
      const leaf = choose(['#ca4721', '#e77622', '#f99b28', '#ecb526', '#b04222'])
      rock(x, y + h * 0.38, z, 0.74 * h, 0.72 * h, 0.73 * h, leaf)
      rock(x + h * 0.14, y + h * 0.27, z - h * 0.12, 0.55 * h, 0.6 * h, 0.53 * h, leaf)
      if (snow) rock(x, y + 0.89 * h, z, 0.56 * h, 0.21 * h, 0.57 * h, '#f8ffff')
    } else {
      const palette = rand() > 0.5 ? ['#144437', '#1b6846', '#348453'] : ['#1b513b', '#377044', '#568a44']
      for (let i = 0; i < 3; i++) {
        const w = h * (0.64 - i * 0.115)
        part(1, x, y + (0.14 + i * 0.209) * h, z, w, 0.5 * h, w, palette[i])
        if (snow) part(1, x, y + (0.24 + i * 0.209) * h, z, w * 0.82, 0.42 * h, w * 0.82, '#eefbff')
      }
    }
  }
  // Raised plateau, surrounding river and rocky foothills.
  box(m, -4.2, m, 160, 0.2, 160, water)
  box(m, -3.8, m, n + 1.95, 3.56, n + 1.95, stone2)
  box(m, -0.28, m, n + 2, 0.28, n + 2, soil)
  for (let edge = 0; edge < 4; edge++)
    for (let i = -1; i < n + 1; i++) {
      const x = edge % 2 ? (edge === 1 ? -1.33 : n + 0.33) : i,
        z = edge % 2 ? i : edge === 0 ? -1.33 : n + 0.33
      const spill = edge === 2 && i === Math.floor(m)
      if (spill) {
        box(x, -4, z + 0.48, 1.05, 4.02, 0.44, '#67dfe5')
        box(x, 0.005, z, 1.05, 0.025, 1.1, '#74e5dd')
        for (let a = 0; a < 7; a++)
          rock(x + rand() * 1.4 - 0.7, -4, z + 0.86 + rand() * 0.45, 0.69, 0.46, 0.72, '#cbf8e6')
      } else {
        part(5, x, -4, z, 1.9 + rand(), 3.6 + rand() * 0.3, 1.9, choose([stone, stone2, '#786454']))
        rock(x, -0.22, z, 1.2 + rand(), 0.3, 1.4, soil)
        if (rand() > 0.24) vegetation(x, z, 0.7 + rand() * 1.7)
      }
    }
  for (let i = 0; i < 420; i++) {
    const a = rand() * 6.283,
      r = (n * 0.5 + 6 + rand() * 23) / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)))
    const x = m + Math.sin(a) * r,
      z = m + Math.cos(a) * r,
      h = rand() * 4
    part(5, x, -5, z, 3.4, h + 1, 3.9, choose([stone, stone2, '#756455']))
    rock(x, h - 4.4, z, 3.1, 0.67, 3, soil)
    vegetation(x, z, 1.4 + rand() * 2.4, h - 4.1)
  }
  for (let i = 0; i < 170; i++) {
    const x = m + (rand() - 0.5) * (n + 13),
      z = m + (rand() - 0.5) * (n + 13)
    box(x, -4, z, rand() * 0.85 + 0.15, 0.013, 0.067, choose(['#6ad7ce', '#a8eee8', '#5cc0c0']))
  }
  for (let i = 0; i < n * n * 3; i++) {
    const x = rand() * (n + 1) - 1,
      z = rand() * (n + 1) - 1
    const size = 0.06 + rand() ** 4 * 0.81
    part(3, x, 0.0001 + i * 0.000001, z, size, 0.004, size * 0.62, choose(lawn), rand() * Math.PI)
    if (i % 4 === 0) {
      const flower = rand() > 0.66
      part(1, x, 0.003, z, 0.08, 0.14, 0.06, desert ? '#bf6b25' : '#4c7e32')
      if (flower) rock(x, 0.1, z, 0.12, 0.09, 0.12, choose(['#ffcc31', '#fff5c9', '#ed8e4c']))
    }
  }
  for (let i = 0; i < n * n * 0.55; i++) {
    const x = rand() * (n + 0.8) - 0.9,
      z = rand() * (n + 0.8) - 0.9,
      d = Math.hypot(x - m, z - m)
    if (
      d < 3.6 ||
      list.some((b) => Math.hypot(x - b.x, z - b.y) < 1.65) ||
      (tree && Math.hypot(x - tree.x, z - tree.y) < 1.35)
    )
      continue
    if (d > 5.75 && rand() > 0.34) vegetation(x, z, (0.55 + rand() * 1.28) * (coast ? 1.35 : 1))
    else if (d > 4.2) {
      const sz = 0.23 + rand() * 0.54
      rock(x, -0.07, z, sz, sz * 0.69, sz, choose([stone, ...lawn, desert ? '#bc6f45' : '#518436']))
    }
  }
  // Dirt tracks and stepping stones.
  for (const b of list) {
    if (b.id === f.placing?.id || b.kind === 'keep' || b.kind === 'wall') continue
    const dx = keep.x - b.x,
      dz = keep.y - b.y,
      len = Math.hypot(dx, dz)
    for (let i = 0; i < len * 3; i++) {
      const t = i / (len * 3),
        x = b.x + dx * t,
        z = b.y + dz * t
      part(3, x, 0.006 + rand() * 0.002, z, 0.56, 0.01, 0.55, choose(['#d3a15f', '#cea36b', '#ddb175']))
      if (i % 2 === 0) part(5, x + 0.08, 0.017, z, 0.25, 0.02, 0.16, '#eed5a7', rand() * 5)
    }
  }
  for (const b of list) {
    if (b.id === f.placing?.id || ('life' in b && Number(b.life) <= 0)) continue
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
    if (k === 'wall') {
      base(1, 0.23, stone2)
      base(0.91, 0.4, stone, 0.25)
      base(1, 0.095, stone2, 0.65)
      for (const a of [-1, 1])
        for (const c of [-1, 1]) box(x + a * 0.335, 0.72, z + c * 0.335, 0.26, 0.18, 0.26, stone)
      continue
    }
    if (k === 'keep') {
      const h = 0.89 + lv * 0.17
      base(1.87, 0.2, stone2)
      base(1.72, 0.22, stone, 0.22)
      base(1.4, h, lv === 1 ? log : desert ? '#e8a363' : autumn ? '#e5b676' : '#f6dfb1', 0.42)
      base(1.53, 0.115, wood, 0.8)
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
      continue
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
      const h = k === 'hall' || k === 'vault' ? 1.14 : 0.82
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
  const mat = new G.MeshLambertMaterial({ flatShading: true })
  const batches = shapes.map((shape, i) => {
    const mesh = new G.InstancedMesh(shape, mat, entries[i].length)
    entries[i].forEach(([matrix, color], a) => {
      mesh.setMatrixAt(a, matrix)
      mesh.setColorAt(a, color)
    })
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  })
  const sky = new G.HemisphereLight(
    night ? '#899cee' : dusk ? '#ffc0ae' : '#fff8ea',
    night ? '#494a80' : '#a4b97e',
    night ? 1.48 : 1.96,
  )
  const sun = new G.DirectionalLight(
    night ? '#8abbff' : dusk ? '#ff9b43' : '#fff5d9',
    night ? 1.32 : dusk ? 3.2 : 2.43,
  )
  sun.position.set(m - 11, dusk ? 7 : 17, m + 7)
  sun.target.position.set(m, 0, m)
  sun.castShadow = true
  const radius = n * 0.75 + 4
  Object.assign(sun.shadow.camera, {
    left: -radius,
    right: radius,
    top: radius,
    bottom: -radius,
    near: 0.1,
    far: 64,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -0.00045
  sun.shadow.normalBias = 0.035
  group.add(sky, sun, sun.target)
  return {
    group,
    dispose() {
      batches.forEach((b) => b.dispose())
      shapes.forEach((s) => s.dispose())
      mat.dispose()
      sun.shadow.dispose()
    },
  }
}

export function createWorld(scene: G.Scene, gl: G.WebGLRenderer, camera: G.OrthographicCamera) {
  let world: ReturnType<typeof landscape> | undefined
  let geometryKey = '',
    cameraKey = ''
  gl.shadowMap.enabled = true
  gl.shadowMap.type = G.PCFSoftShadowMap
  gl.shadowMap.autoUpdate = false
  return {
    render(f: Field) {
      const light = lightAt(f.journal?.light || 'Day', Date.now()),
        condition = f.fort.weather.condition
      const key = JSON.stringify([
        f.fort.region,
        f.fort.size,
        f.fort.roof,
        f.fort.banner,
        condition,
        f.fort.buildings,
        light,
        f.placing?.id,
        f.battle?.blocks.filter((b) => b.life <= 0).map((b) => b.id),
      ])
      if (geometryKey !== key) {
        if (world) {
          scene.remove(world.group)
          world.dispose()
        }
        world = landscape(f, light)
        scene.add(world.group)
        geometryKey = key
        cameraKey = ''
        const haze = condition === 'mist' || condition === 'rain'
        const bg = new G.Color(
          light === 'Night' ? '#142642' : light === 'Sunset' ? '#e49662' : haze ? '#8dabb4' : '#8fb9b2',
        )
        scene.background = bg
        scene.fog = new G.Fog(bg, haze ? 35 : 42, haze ? 65 : 84)
        gl.shadowMap.needsUpdate = true
      }
      const { w, h } = f,
        { cx, cy, theta, scale, m, rise, half } = project(f)
      const next = [cx, cy, theta, scale, m, w, h].join()
      if (next === cameraKey) return
      const angle = Math.asin(rise / half),
        dist = 42
      camera.position.set(
        m + Math.sin(theta) * dist * Math.cos(angle),
        dist * Math.sin(angle),
        m + Math.cos(theta) * dist * Math.cos(angle),
      )
      camera.lookAt(m, 0, m)
      Object.assign(camera, {
        left: -cx / scale,
        right: (w - cx) / scale,
        top: cy / scale,
        bottom: (cy - h) / scale,
        zoom: 1,
        near: 0.1,
        far: 125,
      })
      camera.updateProjectionMatrix()
      gl.render(scene, camera)
      cameraKey = next
    },
    dispose() {
      if (world) {
        scene.remove(world.group)
        world.dispose()
      }
    },
  }
}
