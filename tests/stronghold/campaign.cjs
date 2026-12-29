const assert = require('node:assert/strict')
const test = require('node:test')
const { buildSync } = require('esbuild')
const code = buildSync({
  stdin: {
    contents: ['game', 'battle', 'campaign', 'catalog']
      .map((name) => 'export * from "./' + name + '"')
      .join('\n'),
    resolveDir: process.cwd() + '/stronghold/src',
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
}).outputFiles[0].text
const lib = { exports: {} }
new Function('module', 'exports', code)(lib, lib.exports)
const {
  start,
  place,
  collect,
  finish,
  muster,
  upgrade,
  tick,
  skipIntro,
  chapter,
  suggested,
  restoreStory,
  countWalls,
  Battle,
  HZ,
  record,
  invasion,
  secondWaveAt,
  counterattackAt,
  regions,
  rival,
  build,
} = lib.exports
const now = 1800000000000
function foundation(region) {
  const s = start(region, now)
  assert.equal(chapter(s).current.action, 'tower')
  assert.ok(place(s, 'watch', { x: 8, y: 6 }))
  assert.equal(chapter(s).current.action, 'collect')
  collect(s, 0)
  assert.equal(chapter(s).current.action, 'raid')
  return s
}
function outpost(s, side, win = true) {
  const log = record(rival(s.home.region, 0), 12)
  const troops = win ? (side ? [2, 1, 0, 0, 0, 0, 1, 1] : [1, 1, 0, 0, 0, 0, 1, 1]) : [0]
  troops.forEach((unitType, i) =>
    log.drops.push({ unitType, tick: i < 2 ? 0 : (i - 1) * 10, gridX: side, gridY: 5 + (i % 2) }),
  )
  log.orders = [{ tick: 29, target: 1 }]
  log.abilities.push({ tick: 40, kind: 'horn', gridX: 5, gridY: 5 })
  const b = new Battle(log)
  assert.equal(b.guardsLeft, 2)
  return b.run()
}
function fortify(s) {
  assert.equal(chapter(s).current.action, 'barracks')
  assert.equal(muster(s), false)
  assert.ok(place(s, 'barracks', suggested(s.home, 'barracks')))
  assert.equal(chapter(s).current.action, 'guard')
  assert.ok(muster(s))
  assert.equal(muster(s), false)
  for (let i = 0; i < 5; i++) {
    assert.equal(chapter(s).current.action, 'wall')
    assert.equal(countWalls(s.home), i)
    assert.ok(place(s, 'wall', suggested(s.home, 'wall')))
  }
  assert.equal(chapter(s).current.action, 'defend')
}
for (const region of regions) {
  test(region + ' • raid from either flank, defend, replay and expand', () => {
    const s = foundation(region)
    const squad = [...s.army]
    for (const side of [0, 11]) {
      const b = outpost(s, side)
      assert.ok(b.recovered)
      assert.ok(b.tick > counterattackAt)
      assert.equal(new Battle(structuredClone(b.log)).run().percent, b.percent)
      if (!side) finish(s, b, now + 1)
    }
    assert.deepEqual(s.army, squad)
    assert.equal(s.tutorial, 0)
    const bank = [...s.bank]
    finish(s, outpost(s, 0), now + 2)
    assert.deepEqual(s.bank, bank)
    fortify(s)
    const home = structuredClone(s.home),
      gold = s.journal.gold,
      xp = s.journal.gameXP
    const log = invasion(s.home, 7)
    log.abilities.push(
      { kind: 'horn', tick: secondWaveAt, gridX: 5, gridY: 5 },
      { kind: 'barrage', tick: secondWaveAt + 2 * HZ, gridX: 9, gridY: 5 },
    )
    const battle = new Battle(log).run()
    assert.ok(battle.held)
    assert.equal(new Battle(structuredClone(log)).run().keep.life, battle.keep.life)
    const result = finish(s, battle, now + 3)
    assert.ok(result.defense && result.stars > 0)
    assert.deepEqual(s.home, home)
    assert.deepEqual(s.army, squad)
    assert.equal(s.home.conquest, false)
    assert.equal(s.raidDue, 0)
    assert.equal(s.journal.gold, gold + 100)
    assert.equal(s.journal.gameXP, xp + 150)
    finish(s, battle, now + 4)
    assert.equal(s.journal.gold, gold + 100)
    const saved = JSON.parse(JSON.stringify(s))
    restoreStory(saved)
    assert.equal(chapter(saved).current.action, 'upgrade')
    assert.ok(upgrade(saved, saved.home.buildings[0], now + 5))
    tick(saved, now + 13000)
    assert.equal(chapter(saved).current.rank, 1)
    for (let rank = 1; rank <= 3; rank++) saved.campaign.victories.push(rival(region, rank).id)
    assert.equal(chapter(saved).current.action, 'daily')
    saved.journal.claimed = true
    assert.equal(chapter(saved).current.action, 'explore')
  })
}
test('Failed raid and aborted defense give no rewards and preserve retries', () => {
  const s = foundation('sierra_ca')
  const startBank = [...s.bank],
    army = [...s.army]
  const failed = outpost(s, 0, false)
  assert.equal(failed.recovered, false)
  assert.equal(finish(s, failed, now).stars, 0)
  assert.equal(s.tutorial, 3)
  assert.deepEqual(s.bank, startBank)
  assert.equal(s.campaign.retries, 1)
  finish(s, outpost(s, 0), now + 1)
  fortify(s)
  const attack = invasion(s.home, 44)
  attack.endTick = 15
  const before = structuredClone([s.home, s.bank, s.journal.gold])
  const defense = finish(s, new Battle(attack).run(), now + 2)
  assert.equal(defense.stars, 0)
  assert.equal(chapter(s).current.action, 'defend')
  assert.deepEqual([s.home, s.bank, s.journal.gold], before)
  assert.deepEqual(s.army, army)
  const retry = new Battle(invasion(s.home, 44, true))
  assert.equal(retry.guardsLeft, 5)
  assert.ok(retry.run().held)
})
test('Old kingdoms keep their existing structures, discoveries and progress', () => {
  const s = foundation('desert_sw')
  s.tutorial = 0
  s.home.buildings.push(build(7, 'barracks', 2, 5), build(8, 'wall', 1, 1))
  s.journal.ore[0] = 275
  delete s.campaign
  const old = structuredClone(s)
  restoreStory(s)
  assert.equal(chapter(s).current.action, 'guard')
  assert.equal(countWalls(s.home), 1)
  const { campaign, ...unchanged } = s
  assert.deepEqual(unchanged, old)
  const fresh = start('pnw_coastal', now)
  assert.ok(skipIntro(fresh))
  assert.equal(fresh.tutorial, 0)
  assert.equal(chapter(fresh).current.action, 'raid')
  assert.equal(fresh.campaign.compact, true)
})

test('East gate patrol engages the remaining archer after the Keep falls', () => {
  const s = foundation('sierra_ca')
  for (let seed = 0; seed < 20; seed++) {
    const log = record(rival(s.home.region, 0), seed)
    log.drops = [2, 1, 0, 0, 0, 0].map((unitType, i) => ({
      unitType,
      gridX: 11,
      gridY: 5 + (i % 2),
      tick: i < 2 ? 0 : i * 2,
    }))
    log.abilities.push({ tick: 15, kind: 'horn', gridX: 5, gridY: 5 })
    const b = new Battle(log).run()
    assert.ok(b.recovered, 'seed ' + seed)
  }
})
