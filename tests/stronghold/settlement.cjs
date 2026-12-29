const assert = require('node:assert/strict')
const test = require('node:test')
const { buildSync } = require('esbuild')
const lib = { exports: {} }
const code = buildSync({
  stdin: {
    contents: ['catalog', 'game', 'settlement', 'model']
      .map((name) => 'export * from "./' + name + '"')
      .join('\n'),
    resolveDir: process.cwd() + '/stronghold/src',
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
}).outputFiles[0].text
new Function('module', 'exports', code)(lib, lib.exports)
const {
  start,
  settlement,
  treeTile,
  position,
  primary,
  build,
  upgrade,
  construction,
  place,
  tick,
  regions,
  kinds,
  lands,
  miniature,
  view,
  territory,
} = lib.exports
const at = Date.UTC(2026, 11, 29, 14)

test('village paths respect obstacles, collect local cargo only on the way back and never mint materials', () => {
  for (const region of regions) {
    const s = start(region, at)
    const before = JSON.stringify(s)
    const f = s.home
    const plan = settlement(f)
    assert.equal(settlement(f), plan)
    const spot = treeTile(f)
    const obstacles = [...f.buildings, spot]
    for (const trip of plan.trips) {
      trip.path.forEach((t, i) => {
        assert(!obstacles.some((p) => p.x === t.x && p.y === t.y))
        assert(t.x >= 0 && t.y >= 0 && t.x < f.size && t.y < f.size)
        const q = trip.path[i - 1] || f.buildings[0]
        assert.equal(Math.abs(t.x - q.x) + Math.abs(t.y - q.y), 1)
      })
    }
    for (const role of ['logger', 'miner']) {
      const trip = plan.trips.find((t) => t.role === role)
      const cargo = primary(region) + (role === 'logger' ? 1 : 0)
      const samples = Array.from({ length: 240 }, (_, i) => position(trip, i * 100))
      assert(samples.some((t) => t.cargo === cargo && t.moving))
      assert(samples.some((t) => t.cargo === undefined && t.moving))
      assert(samples.some((t) => t.working && !t.moving))
    }
    assert.equal(JSON.stringify(s), before)
  }
})

test('sealed sites stop traffic, relocation and expansion invalidate the route cache', () => {
  const s = start('sierra_ca', at)
  const f = s.home
  const original = settlement(f)
  const mine = f.buildings.find((b) => b.kind === 'quarry')
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    f.buildings.push(build(1 + f.buildings.length, 'wall', mine.x + dx, mine.y + dy))
  const sealed = settlement(f)
  assert.notEqual(original, sealed)
  assert(!sealed.trips.some((t) => t.role === 'miner'))
  assert(place(s, 'wall', { x: 0, y: 0 }, f.buildings.at(-1).id))
  const moved = settlement(f)
  assert(moved.trips.some((t) => t.role === 'miner'))
  assert(upgrade(s, f.buildings[0], at))
  tick(s, at + 12000)
  assert.notEqual(settlement(f), moved)
  assert.equal(f.size, territory(2))
  assert.deepEqual(settlement(f).roads[0][0], { x: 7, y: 7 })
})

test('construction phases survive reload, older saves and long absences without replaying completion', () => {
  const s = start('sierra_ca', at)
  const keep = s.home.buildings[0]
  s.journal.crafted.push(4)
  assert(upgrade(s, keep, at))
  const saved = JSON.parse(JSON.stringify(s))
  const b = saved.home.buildings[0]
  assert.deepEqual(construction(b, at), { seconds: 10, progress: 0, phase: 'Foundation' })
  assert.equal(construction(b, at + 4000).phase, 'Framing')
  assert.equal(construction(b, at + 8200).phase, 'Finishing')
  assert.equal(construction(b, at + 12000).seconds, 0)
  delete b.startedAt
  assert.equal(construction(b, at + 8000).seconds, 2)
  tick(saved, at + 86400000)
  tick(saved, at + 86402000)
  assert.equal(b.level, 2)
  assert.equal(b.completedAt, at + 10000)
  assert.equal(b.startedAt, undefined)
  assert.equal(construction(b, at + 86402000), undefined)
  assert.deepEqual(saved.bank, s.bank)
})

test('every regional model is finite and rotatable, with a read-only level preview', () => {
  for (const region of regions) {
    const s = start(region, at)
    s.home.banner = 2
    s.home.weather = lands[region].weather
    const before = JSON.stringify(s)
    for (const kind of kinds) {
      const angles = [0, 30, 90, 195, 270]
      const current = miniature(s.home, build(1, kind, 5, 5, 1), 'Night')
      const future = miniature(s.home, build(1, kind, 5, 5, 2), 'Night')
      const paths = angles.map((a) => view(current, a))
      assert.notDeepEqual(paths[1], view(future, 30))
      assert.notDeepEqual(paths[0], paths[1])
      for (const frame of paths) {
        assert(frame.length > 0)
        assert(!frame.some((p) => /NaN|Infinity/.test(p.d) || !/^#[a-f0-9]{6}$/.test(p.fill)))
      }
    }
    assert.equal(JSON.stringify(s), before)
  }
})
