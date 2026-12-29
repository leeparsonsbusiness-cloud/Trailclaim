import * as G from 'three'
import { architecture } from './architecture'
import { settlement } from './settlement'
import { Field, project, treeTile } from './scene'
import { lightAt } from './journey'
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
  const wood = coast ? '#833f25' : '#714023'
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
  const path = (b: { x: number; y: number }, to: { x: number; y: number }) => {
    const dx = to.x - b.x,
      dz = to.y - b.y,
      len = Math.hypot(dx, dz)
    for (let i = 0; i < len * 3; i++) {
      const t = i / (len * 3),
        x = b.x + dx * t,
        z = b.y + dz * t
      part(3, x, 0.006 + rand() * 0.002, z, 0.56, 0.01, 0.55, choose(['#d3a15f', '#cea36b', '#ddb175']))
      if (i % 2 === 0) part(5, x + 0.08, 0.017, z, 0.25, 0.02, 0.16, '#eed5a7', rand() * 5)
    }
  }
  if (f.journal && !f.battle && !f.placing) {
    const seen = new Set<number>()
    for (const road of settlement(fort).roads)
      for (let i = 1; i < road.length; i++) {
        const k = road[i].x + n * road[i].y
        if (seen.has(k)) continue
        seen.add(k)
        path(road[i - 1], road[i])
      }
  } else {
    for (const b of list) if (b.id !== f.placing?.id && b.kind !== 'keep' && b.kind !== 'wall') path(b, keep)
  }
  const building = architecture(fort, light, part, rand)
  for (const b of list) {
    if (b.id === f.placing?.id || ('life' in b && Number(b.life) <= 0)) continue
    building(b)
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
        !!f.placing,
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
