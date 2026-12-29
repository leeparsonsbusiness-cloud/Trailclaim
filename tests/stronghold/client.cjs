const assert = require('node:assert/strict')
const test = require('node:test')
const { buildSync } = require('esbuild')
const { randomUUID } = require('node:crypto')
const fs = require('node:fs')
function load(path) {
  const src = buildSync({
    entryPoints: [path],
    platform: 'node',
    bundle: true,
    write: false,
    format: 'cjs',
  }).outputFiles[0].text
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', src)(mod, mod.exports, require)
  return mod.exports
}
const { identity, reconcile, snapshot, homecoming } = load('stronghold/receipts.ts')
const { start, place } = load('stronghold/src/game.ts')
const { craft } = load('stronghold/src/journey.ts')
const { createSession } = load('stronghold/save.ts')
const now = Date.now(),
  owner = randomUUID(),
  region = 'sierra_ca'
const book = {
  owner,
  region,
  receipts: [
    { id: owner, type: 'founder', amount: 40, region, miles: 10, trails: 3, gain: 200 },
    { id: '1', type: 'scan', at: now, region, index: 0, amount: 250, bonus: 150, onHike: true },
    { id: '2', type: 'hike', at: now, region: 'desert_sw', miles: 4, amount: 144 },
    { id: '3', type: 'hike', at: now, region: 'ohio_appalachia', miles: 10, amount: 0, history: true },
  ],
  museum: [{ id: '1', rockName: 'Cobblestone', at: now, index: 0, pending: false }],
}
const fresh = () => start(region, now, identity(book, 'Tester'))
test('server receipt survives spending and restores with no remint or private exhibit data', () => {
  const s = fresh()
  assert.equal(reconcile(s, book, now), 2)
  assert.equal(s.journal.miles, 14)
  assert.equal(s.firstBonus, 40)
  assert.equal(s.bank[4], 144)
  assert.equal(s.journal.ore[0], 250)
  assert.equal(s.journal.exhibits[0].rockName, 'Cobblestone')
  assert.ok(craft(s.journal, 0, now))
  assert.ok(place(s, 'wall', { x: 0, y: 0 }))
  const saved = structuredClone(snapshot(s))
  assert.equal(saved.journal.exhibits.length, 0)
  assert.equal(reconcile(saved, book, now), 0)
  assert.equal(saved.journal.ore[0], 150)
  assert.equal(saved.journal.wallKits, 3)
  reconcile(saved, { ...book, museum: [] }, now)
  assert.equal(saved.journal.exhibits.length, 0)
  assert.equal(saved.journal.ore[0], 150)
  assert.throws(() => reconcile(saved, { ...book, owner: 'wrong' }, now))
})
test('return summary reads only unseen rewards and never changes the wallet', () => {
  const s = fresh()
  assert.equal(homecoming(s, book, now), undefined)
  s.tutorial = 0
  const before = structuredClone(s)
  const digest = homecoming(s, book, now)
  assert.deepEqual(digest.arrivals, ['+250 Cobblestone', '+144 Red Sandstone', '+156 Volcanic Obsidian'])
  assert.equal(digest.scans, 1)
  assert.deepEqual(s, before)
  reconcile(s, book, now)
  assert.equal(homecoming(s, book, now + 1000), undefined)
  s.home.buildings[0].finish = now + 5000
  const later = homecoming(s, book, now + 3600000)
  assert.deepEqual(later.arrivals, [])
  assert.deepEqual(later.completed, ['Stronghold Keep reached level 2'])
  assert.equal(homecoming(s, { ...book, owner: 'someone-else' }, now + 3600000), undefined)
})
function fake() {
  let stored = null,
    server = { ...book, state: null, revision: 0, token: null },
    status,
    offline = false,
    lose = false
  const ports = {
    read: async () => structuredClone(stored),
    write: async (v) => {
      stored = structuredClone(v)
    },
    open: async () => {
      if (offline) throw Error()
      return structuredClone(server)
    },
    push: async (rev, token, state) => {
      if (offline) throw Error()
      if (server.revision !== rev) return { conflict: true }
      server = { ...server, revision: rev + 1, token, state }
      if (lose) {
        lose = false
        throw Error('lost response')
      }
      return { revision: server.revision, token }
    },
    id: randomUUID,
    signal: (k) => (status = k),
  }
  return {
    session: (id = owner, overrides = {}) => createSession(id, { ...ports, ...overrides }),
    push: ports.push,
    server: () => server,
    offline: (v) => (offline = v),
    status: () => status,
    lose: () => (lose = true),
    stored: () => stored,
  }
}
test('a quick return from Rocks waits for both the in-flight and final Castle saves', async () => {
  const api = fake()
  const waiting = Promise.withResolvers()
  const release = Promise.withResolvers()
  const first = api.session(owner, {
    push: async (...args) => {
      waiting.resolve()
      await release.promise
      return api.push(...args)
    },
  })
  await first.load()
  const state = fresh()
  reconcile(state, book, now)
  await first.save(JSON.stringify(state))
  const writing = first.flush()
  await waiting.promise
  const closing = first.close()
  // React unmounts the parent just before the child submits its last snapshot.
  state.home.name = 'After building'
  const finalSave = first.save(JSON.stringify(state))
  const next = api.session()
  const opening = next.load()
  await finalSave
  assert.equal(api.stored().state.home.name, 'After building')
  release.resolve()
  await Promise.all([closing, writing])
  const restored = await opening
  assert.equal(restored.state.home.name, 'After building')
  assert.equal(restored.revision, 2)
  assert.equal(restored.pending, null)
  assert.equal(reconcile(restored.state, book, now), 0)
  assert.equal(restored.state.journal.ore[0], 250)
  assert.equal(api.status(), 'Saved')
})
test('offline edits survive restart and one lost acknowledgement', async () => {
  const api = fake(),
    s = api.session()
  await s.load()
  api.offline(true)
  await s.save(JSON.stringify(fresh()))
  await s.flush()
  assert.equal(api.status(), 'Offline')
  const next = api.session()
  const read = await next.load()
  assert.equal(read.state.home.id, owner)
  api.offline(false)
  api.lose()
  await next.flush()
  assert.equal(api.server().revision, 1)
  const recovered = await api.session().load()
  assert.equal(recovered.pending, null)
  assert.equal(api.status(), 'Saved')
  assert.equal(api.server().revision, 1)
  await assert.rejects(api.session(randomUUID()).load())
})
test('two device conflict requires an explicit decision', async () => {
  const api = fake(),
    s = api.session(),
    other = api.session()
  await s.load()
  await other.load()
  const mine = fresh(),
    theirs = fresh()
  mine.home.name = 'A'
  theirs.home.name = 'B'
  await s.save(JSON.stringify(mine))
  await s.flush()
  await other.save(JSON.stringify(theirs))
  await other.flush()
  assert.equal(api.status(), 'Conflict')
  assert.equal(api.server().state.home.name, 'A')
  assert.equal((await other.resolve(true)).state.home.name, 'A')
})
test('an offline account cannot bootstrap from an unrelated device cache', async () => {
  const api = fake()
  api.offline(true)
  await assert.rejects(api.session().load())
})
test('deployed scanner handler accepts legacy requests and only attests matching new requests', async () => {
  let handler, proof
  const code = fs
    .readFileSync('supabase/functions/identify-rock/index.ts', 'utf8')
    .replace(/^import .+$/gm, '')
  const js = require('esbuild').transformSync(code, { loader: 'ts', format: 'cjs' }).code
  const deno = { serve: (cb) => (handler = cb), env: { get: () => 'test' } }
  const client = () => ({
    auth: { getUser: async () => ({ data: { user: { id: owner } } }) },
    rpc: async (name, args) => {
      proof = { name, args }
      return { error: null }
    },
  })
  const answer = { is_rock: true, rock_name: 'Quartz', confidence: 90 }
  const fetch = async () =>
    Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] })
  new Function('Deno', 'createClient', 'fetch', js)(deno, client, fetch)
  const run = (fields) =>
    handler(
      new Request('https://example.invalid', {
        method: 'POST',
        body: JSON.stringify({ photo_base64: '/9j/AAAA', ...fields }),
      }),
    )
  assert.equal((await run({})).status, 200)
  assert.equal(proof, undefined)
  assert.equal((await run({ owner_id: 'other' })).status, 403)
  const id = randomUUID()
  const response = await run({ owner_id: owner, capture_id: id, captured_at: now })
  assert.equal(response.status, 200)
  assert.equal(proof.name, 'stronghold_attest')
  assert.equal(proof.args.p_owner, owner)
  assert.equal(proof.args.p_capture, id)
  assert.equal(proof.args.p_hash.length, 64)
  assert.ok(!JSON.stringify(await response.json()).includes(proof.args.p_hash))
})
