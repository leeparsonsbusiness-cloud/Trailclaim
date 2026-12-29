import { PGlite } from '@electric-sql/pglite'
import { postgis } from '@electric-sql/pglite-postgis'
import { readFileSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = 'supabase/migrations/'
const migration = readFileSync(
  dir + readdirSync(dir).find((n) => n.endsWith('_stronghold_phase_two.sql')),
  'utf8',
)
const db = new PGlite({ extensions: { postgis } })
const a = crypto.randomUUID(),
  b = crypto.randomUUID(),
  h = crypto.randomUUID(),
  r = crypto.randomUUID(),
  h2 = crypto.randomUUID()
const line = "ST_GeogFromText('LINESTRING(-81 41,-81.02 41)')"
const point = "ST_GeogFromText('POINT(-81.01 41)')"
const sql = async (q, values = []) => (await db.query(q, values)).rows
const actor = async (role, u) =>
  db.exec(
    'reset role; set role ' +
      role +
      ';set request.jwt.claims=\'{"role":"' +
      role +
      '","sub":"' +
      u +
      '"}\'',
  )
const open = async (u = a) => (await sql('select public.stronghold_open($1) as game', [u]))[0].game
const save = async (rev, token, state) =>
  (
    await sql('select public.stronghold_save($1,$2,$3,$4) result', [
      a,
      rev,
      token,
      JSON.stringify(state),
    ])
  )[0].result
const attest = async (id, fingerprint, live = true) =>
  sql(
    "select public.stronghold_attest($1,$2,$3,now()-interval '10 minutes',array['Cobblestone'],90,$4)",
    [a, id, fingerprint.repeat(64), live],
  )
const rock = async (id, location = point, name = 'Cobblestone') =>
  sql(
    "insert into real_rock_collection values ($1,$2,null,$3,now()-interval '10 minutes','private://photo',92," +
      location +
      ')',
    [id, a, name],
  )
const hike = async (id, when) =>
  sql(
    "insert into hikes values ($1,$2,'t',now()-interval '" +
      when +
      "',1,100,1800," +
      line +
      ",3,true,false,'verified')",
    [id, a],
  )
try {
  await db.exec(`
 create extension postgis;
 create role anon; create role authenticated; create role service_role;
 create schema auth;
 create function auth.jwt() returns jsonb language sql as $$select current_setting('request.jwt.claims',true)::jsonb$$;
 create function auth.uid() returns uuid language sql as $$select (auth.jwt()->>'sub')::uuid$$;
 create table auth.users(id uuid primary key);
 create table profiles(id uuid primary key,active_park_id text);
 create table game_inventory(user_id uuid,item_code text,quantity integer,primary key(user_id,item_code));
 create table hikes(id uuid primary key,user_id uuid,trail_id text,completed_at timestamptz,distance_mi numeric,elevation_gain_ft int,duration_sec int,track geography,max_speed_mph numeric,gps_verified bool,is_custom bool,status text);
 create table trails(id text primary key,park_id text,distance_mi numeric,elevation_gain_ft int,route geography,is_summit bool,summit_point geography);
 create table real_rock_collection(id uuid primary key,user_id uuid,trail_id text,rock_name text,observed_at timestamptz,photo_path text,confidence numeric,exact_point geography);
 insert into auth.users values ('${a}'),('${b}');
 insert into profiles values ('${a}','joshua-tree'),('${b}','angeles');
 insert into trails values ('t','cuyahoga',1.1,110,${line},false,null);
 `)
  await hike(h, '3 days')
  await rock(r, point, 'Quartz')
  await sql("update real_rock_collection set observed_at=now()-interval '3 days 10 minutes'")
  await db.exec(migration)
  await actor('anon', a)
  await assert.rejects(open(), /permission denied/)
  await actor('authenticated', a)
  await assert.rejects(open(b), /insufficient|permission|privilege|42501/i)
  await assert.rejects(sql('select * from stronghold_private.receipt'), /permission denied/)
  await assert.rejects(attest(r, '1'), /permission denied/)
  let game = await open()
  assert.equal(game.region, 'desert_sw')
  assert.equal(game.receipts.find((v) => v.type === 'founder').amount, 9)
  assert.equal(game.receipts.find((v) => v.id === r).amount, 25)
  const id = crypto.randomUUID(),
    dup = crypto.randomUUID(),
    far = crypto.randomUUID(),
    manual = crypto.randomUUID()
  await db.exec('reset role')
  for (const rid of [id, dup, manual]) await rock(rid)
  await rock(far, "ST_GeogFromText('POINT(-80 40)')")
  await actor('service_role', a)
  await attest(id, 'a')
  await attest(far, 'b', false)
  await actor('authenticated', a)
  game = await open()
  assert.equal(game.museum.find((v) => v.id === id).pending, true)
  assert.ok(!game.receipts.some((v) => v.id === id || v.id === manual))
  assert.equal(game.receipts.find((v) => v.id === far).amount, 175)
  await db.exec('reset role')
  await hike(h2, '1 minute')
  await actor('authenticated', a)
  game = await open()
  let paid = game.receipts.find((v) => v.id === id)
  assert.equal(paid.amount, 50)
  assert.equal(paid.region, 'ohio_appalachia')
  assert.ok(paid.onHike)
  await actor('service_role', a)
  await attest(dup, 'a')
  await actor('authenticated', a)
  const again = await open()
  assert.deepEqual(again.receipts, game.receipts)
  assert.equal(again.museum.length, 5)
  assert.doesNotMatch(
    JSON.stringify(again),
    /geography|POINT|private:|fingerprint|photo_path|exact_point/,
  )
  const snapshot = {
    home: { id: a, region: 'desert_sw', buildings: [{}] },
    bank: [],
    journal: { exhibits: [], ore: [] },
  }
  const key = crypto.randomUUID()
  assert.equal((await save(0, key, snapshot)).revision, 1)
  assert.equal((await save(0, key, snapshot)).revision, 1)
  assert.equal((await save(0, crypto.randomUUID(), snapshot)).conflict, true)
  await assert.rejects(save(1, crypto.randomUUID(), { ...snapshot, home: { id: b } }), /Invalid/)
  await actor('authenticated', b)
  assert.equal((await open(b)).museum.length, 0)
  await assert.rejects(save(1, crypto.randomUUID(), snapshot))
  await db.exec('reset role')
  assert.equal(
    (await sql("select quantity from game_inventory where item_code='stronghold.earned.ore.0'"))[0]
      .quantity,
    225,
  )
  console.log(
    'Passed PostGIS migration, privileges, historical credit, delayed hike, deduplication, privacy, account isolation, CAS and retry checks.',
  )
} catch (e) {
  console.error(e.message, e.where || '', e.detail || '', e.position || '', e.stack?.slice(0, 380))
  process.exitCode = 1
} finally {
  await db.close()
}
