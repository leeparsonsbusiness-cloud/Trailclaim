import React, { useEffect, useRef, useState } from 'react'
import { View, TextInput, Platform, AppState, BackHandler } from 'react-native'
import { SafeAreaProvider, useSafeAreaFrame } from 'react-native-safe-area-context'
import Storage from '@react-native-async-storage/async-storage'
import {
  ArrowLeftRight,
  ChevronRight,
  Move,
  Box,
  Swords,
  Mountain,
  Trees,
  Flame,
  Sun,
  Footprints,
  Clock,
  Eye,
  BookOpen,
  Volume2,
  VolumeX,
} from 'lucide-react-native'
import { Battle } from './battle'
import { chapter, restoreStory, suggested, ready as defenseReady } from './campaign'
import { Founding, OrdersSheet, Debrief } from './CampaignUI'
import {
  Region,
  Weather,
  Fort,
  Kind,
  Building,
  regions,
  lands,
  climates,
  ages,
  structures,
  territory,
  kinds,
  materials,
  primary,
  keepLevel,
  bname,
  hp,
  perks,
  tower,
  troops,
  free,
  rival,
  rivals,
  friends,
} from './catalog'
import {
  Save,
  Report,
  Player,
  Mail,
  start,
  demoKingdom,
  muster,
  skipIntro,
  tick,
  trail,
  collect,
  price,
  trainPrice,
  taskCost,
  spend,
  place,
  train,
  upgrade,
  duration,
  finish,
  receive,
  total,
  capacity,
  cap,
  rate,
  reward,
} from './game'
import Lodge from './Lodge'
import { Welcome } from './Welcome'
import { reconcile, homecoming } from '../receipts'
import { StrongholdProps } from './sync'
import { Placement } from './scene'
import { construction } from './settlement'
import Architect from './Architect'
import { lightAt } from './journey'
import { Opening, World } from './Atlas'
import { Raid, Mission } from './Raid'
import Hub, { Panel } from './Hub'
import { items, sprite, units } from './art'
import {
  T,
  Heading,
  Kicker,
  Round,
  Btn,
  Pic,
  Sheet,
  Card,
  LineItem,
  Cost,
  Stars,
  Climate,
  cream,
  pine,
  dark,
  gold,
  light,
  soft,
  center,
  row,
  shade,
  prefs,
} from './ui'
import { useType } from './device'

const blank: Panel = 'none'
const defaults = ['Summit Club', 'Fern Patrol', 'Canyon Walkers']
const icons = [Mountain, Trees, Sun, Flame]
const basicTroops = troops.slice(0, 5)
function Copy({ children }: { children: React.ReactNode }) {
  return (
    <T size={13} style={{ lineHeight: 20 }} c="#d7dfd2">
      {children}
    </T>
  )
}
export function Stronghold(props: StrongholdProps = {}) {
  const namespace = props.profile
    ? 'account/' + encodeURIComponent(props.profile.id)
    : props.exchange
      ? 'room'
      : props.playground
        ? 'demo'
        : 'local'
  const id = namespace + '/' + (props.storageKey || 'solo')
  return (
    <SafeAreaProvider>
      <View nativeID="trailclaim-game" style={{ flex: 1, overflow: 'hidden' }}>
        <Game key={id} {...props} storageKey={'@trailclaim/stronghold/2/' + id} />
      </View>
    </SafeAreaProvider>
  )
}
function Game({
  bridge,
  playground,
  profile,
  weather,
  events,
  exchange,
  onChange,
  storageKey: key,
}: StrongholdProps) {
  const testing = !!playground && !profile && !exchange
  const [welcome, setWelcome] = useState(true)
  const typeReady = useType()
  const [loaded, ready] = useState(false)
  const ref = useRef<Save | null>(null)
  const [now, setNow] = useState(Date.now)
  const [, paint] = useState(0)
  const [panel, open] = useState<Panel>('none')
  const [map, world] = useState(false),
    [mission, setMission] = useState<Mission>()
  const [selection, select] = useState<number>(1),
    [placement, setPlace] = useState<Placement>()
  const [target, pick] = useState<Fort>(rivals[0]),
    [result, showResult] = useState<Report>()
  const [toast, setToast] = useState(''),
    timer = useRef<any>(0)
  const [roster, setRoster] = useState<Player[]>([]),
    [online, connect] = useState(false)
  const [region, choose] = useState<Region>(profile?.homeRegion || 'sierra_ca')
  const [give, setGive] = useState(0),
    [take, setTake] = useState(0),
    [bundle, setBundle] = useState(30)
  const [crewName, nameCrew] = useState(''),
    [emblem, brand] = useState(0)
  const [callsign, namePlayer] = useState(''),
    [to, setTo] = useState<Fort>(friends[0]),
    [donor, setDonor] = useState(0),
    [qty, setQty] = useState(1)
  const [digest, showDigest] = useState<ReturnType<typeof homecoming>>()
  const [storageError, warn] = useState(false)
  const { width: w, height: h } = useSafeAreaFrame()
  const close = () => open(blank)
  function note(msg: string) {
    clearTimeout(timer.current)
    setToast(msg)
    timer.current = setTimeout(() => setToast(''), 2350)
  }
  const redraw = () => paint((i) => i + 1)
  const queue = useRef(Promise.resolve())
  function save() {
    if (!ref.current) return
    const data = JSON.stringify(ref.current)
    // The account bridge owns its disk queue. Hand it the unmount snapshot
    // synchronously so the next Castle screen waits for that save.
    if (bridge) void bridge.write(data).catch(() => warn(true))
    else queue.current = queue.current.then(() => Storage.setItem(key!, data)).catch(() => warn(true))
    onChange?.({ fort: JSON.parse(JSON.stringify(ref.current.home)), trophies: ref.current.cups })
  }
  const requestSync = useRef<() => void>(() => {})
  function update() {
    redraw()
    save()
    requestSync.current()
  }
  useEffect(() => {
    let active = true
    const source = bridge
      ? Promise.resolve(bridge.initial ? JSON.stringify(bridge.initial) : null)
      : Storage.getItem(key!)
    source
      .then((raw) => {
        if (!active) return
        if (raw) {
          const s = JSON.parse(raw) as Save
          restoreStory(s)
          const at = Date.now()
          const summary = homecoming(s, bridge?.book, at)
          tick(s, at, !exchange)
          if (summary) {
            showDigest(summary)
            open('homecoming')
          }
          prefs.muted = s.muted
          ref.current = s
          if (s.tutorial === 1 && !s.home.settlement) open('starter')
          if (s.tutorial === 1) setPlace({ kind: 'watch', tile: { x: 8, y: 6 } })
        }
      })
      .catch(() => warn(true))
      .finally(() => {
        if (active) ready(true)
      })
    let n = 0
    const clock = setInterval(() => {
      const t = Date.now(),
        s = ref.current
      if (!s) return
      const length = s.log.length
      const completed = s.home.buildings.filter((b) => b.finish && b.finish <= t && t - b.finish < 2000)
      tick(s, t, !exchange)
      setNow(t)
      if (length !== s.log.length) {
        note('Defense recorded. Raid shield active for 12h.')
        save()
      } else if (completed.length) {
        const b = completed[0]
        note(
          completed.length > 1
            ? completed.length + ' upgrades complete'
            : bname(b) + ' • Level ' + b.level + ' complete',
        )
        save()
      } else if (++n % 15 === 0) save()
    }, 1000)
    const appState = AppState.addEventListener('change', (status) => {
      if (status !== 'active') save()
    })
    return () => {
      active = false
      clearInterval(clock)
      clearTimeout(timer.current)
      appState.remove()
      save()
    }
  }, [])
  const hasSave = !!ref.current
  useEffect(() => {
    const s = ref.current
    if (!s) return
    const t = Date.now()
    tick(s, t, !exchange)
    const changedWeather =
      weather && (weather.condition !== s.home.weather.condition || weather.tempF !== s.home.weather.tempF)
    if (changedWeather) s.home.weather = { ...weather }
    let minted = bridge ? reconcile(s, bridge.book, t) : 0
    for (const e of events || []) if (trail(s, e, t)) minted++
    if (minted && panel !== 'homecoming') note('Trail journal updated')
    if (minted || changedWeather) update()
    else if (bridge) redraw()
  }, [hasSave, events, weather?.tempF, weather?.condition])
  useEffect(() => {
    if (!exchange || !hasSave) return
    let busy = false,
      active = true
    async function sync() {
      const s = ref.current
      if (!s || busy) return
      busy = true
      try {
        const outbox = s.outbox.slice()
        const player = {
          fort: s.home,
          shield: s.shield,
          crew: s.crew,
          emblem: s.emblem,
          miles: s.miles,
          week: s.week,
        }
        const data = await exchange!(JSON.parse(JSON.stringify({ player, outbox, ack: s.seen })))
        if (!active || ref.current !== s) return
        s.outbox = s.outbox.filter((e) => !outbox.includes(e))
        for (const mail of data.inbox) receive(s, mail, Date.now())
        setRoster(data.roster.filter((p) => p.fort.id !== s.home.id))
        connect(true)
        if (outbox.length || data.inbox.length) update()
        if (data.inbox.length) note('Campfire updated')
      } catch {
        if (active) connect(false)
      } finally {
        busy = false
      }
    }
    // Publish changes promptly. Poll for incoming actions even when idle.
    let debounce: ReturnType<typeof setTimeout>
    requestSync.current = () => {
      clearTimeout(debounce)
      debounce = setTimeout(sync, 275)
    }
    sync()
    const handle = setInterval(sync, 4000)
    return () => {
      active = false
      clearInterval(handle)
      clearTimeout(debounce)
      requestSync.current = () => {}
    }
  }, [hasSave, exchange])
  useEffect(() => {
    if (Platform.OS !== 'android') return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (panel === 'starter') return true
      if (panel === 'model') {
        open('inspect')
        return true
      }
      if (panel !== blank) {
        close()
        return true
      }
      if (mission) return true
      if (map) {
        world(false)
        return true
      }
      if (placement && !ref.current?.tutorial) {
        setPlace(undefined)
        return true
      }
      return false
    })
    return () => sub.remove()
  }, [panel, map, mission, placement])
  function plant(r: Region) {
    const s = start(r, Date.now(), profile, weather)
    if (bridge) {
      s.journal.light = 'Automatic'
      reconcile(s, bridge.book, Date.now())
    }
    s.muted = prefs.muted
    ref.current = s
    choose(r)
    setPlace({ kind: 'watch', tile: { x: 8, y: 6 } })
    update()
    open('starter')
  }
  function reset() {
    setWelcome(true)
    setToast('')
    ref.current = null
    setMission(undefined)
    world(false)
    setPlace(undefined)
    showResult(undefined)
    setRoster([])
    close()
    queue.current = queue.current.then(() => Storage.removeItem(key!)).catch(() => warn(true))
    redraw()
  }
  const s = ref.current
  if (!loaded || !typeReady)
    return (
      <View style={{ flex: 1, ...center, backgroundColor: pine }}>
        <Heading size={36}>Stronghold</Heading>
      </View>
    )
  const settings =
    panel === 'settings' ? (
      <Sheet title="Trail settings" tag="TRAILCLAIM   /   STRONGHOLD" on={close}>
        {s && (
          <LineItem
            on={() => {
              namePlayer(s.home.name)
              open('edit')
            }}
          >
            <Pic source={sprite('keep', keepLevel(s.home))} />
            <View style={{ flex: 1 }}>
              <Heading size={19}>{s.home.name}</Heading>
              <Copy>{lands[s.home.region].name}</Copy>
            </View>
            <ChevronRight color={light} />
          </LineItem>
        )}
        <LineItem
          on={() => {
            prefs.muted = !prefs.muted
            if (s) {
              s.muted = prefs.muted
              update()
            }
            redraw()
          }}
        >
          {prefs.muted ? <VolumeX size={20} color={light} /> : <Volume2 size={20} color={light} />}
          <T style={{ flex: 1 }}>{Platform.OS === 'web' ? 'Sound effects' : 'Haptic feedback'}</T>
          <Kicker>{prefs.muted ? 'OFF' : 'ON'}</Kicker>
        </LineItem>
        <Btn tone="quiet" icon={<BookOpen color={light} size={18} />} on={() => open('help')}>
          Field guide
        </Btn>
        {s && (
          <>
            {s.tutorial > 0 && (
              <Btn
                on={() => {
                  if (skipIntro(s)) {
                    setPlace(undefined)
                    update()
                    close()
                  }
                }}
              >
                Skip guidance
              </Btn>
            )}
            {!s.tutorial && (
              <Btn tone="quiet" on={() => open('campaign')}>
                What should I do next?
              </Btn>
            )}
            {!s.tutorial && <Btn on={() => open('lodge')}>Ranger lodge</Btn>}
            <Btn tone="quiet" on={() => open('display')}>
              Kingdom settings
            </Btn>
            {testing && (
              <Btn tone="quiet" on={() => open('lab')}>
                Developer Playground
              </Btn>
            )}
            <Btn tone="quiet" on={() => open('hike')}>
              Trail activity
            </Btn>
            <Btn tone="quiet" on={() => open('weather')}>
              Weather
            </Btn>
            <Copy>
              {exchange
                ? online
                  ? 'Campfire connected'
                  : 'Connecting to Campfire…'
                : bridge
                  ? 'Castle progress syncs to your Trailclaim account.'
                  : 'Solo play with local Campfire companions. Progress saves on this device.'}
            </Copy>
            {!profile && (
              <Btn tone="quiet" small on={() => open('reset')}>
                Start over
              </Btn>
            )}
          </>
        )}
      </Sheet>
    ) : panel === 'help' ? (
      <Sheet title="Field guide" on={() => open('settings')}>
        <Heading size={19}>Build on the hill</Heading>
        <Copy>
          Tap a building to inspect it. Tap a supply bubble to collect it. Pinch or use + and − to zoom, then
          drag to explore. When placing a building, tap a tile or drag the preview. Green means the tile is
          open.
        </Copy>
        <Heading size={19}>Bring resources home</Heading>
        <Copy>
          Collect stone and supplies from the quarry and mill. Banked materials are safe. Collect foreign
          materials by raiding, trading or hiking in another region. Your Rock Museum is always separate.
        </Copy>
        <Heading size={19}>From scan to castle</Heading>
        <Copy>
          Visit the museum in the Lodge. A first on-hike cobblestone discovery earns 250 stones. Spend 100 at
          the forge, then place four free walls under Build. The discovery stays in the museum.
        </Copy>
        <Heading size={19}>Deploy on the gold edge</Heading>
        <Copy>
          Pick a unit, then tap the perimeter for each deployment. Rally grants +25% movement and attack speed
          for 6 seconds. Aim the barrage anywhere for area damage. Each ability works once per raid.
        </Copy>
        <Copy>
          At the Bandit Outpost, break the Keep and defeat its guards. Your patrol returns for free. Hold the
          river pass against two waves to earn 100 Trail Gold. Tap the mission card to see Rowan’s advice.
        </Copy>
        <Copy>
          In regular raids, earn one star at 50% destruction, two for the Keep, and three for clearing the
          hill. Deployed troops leave your squad. Train new ones at the barracks.
        </Copy>
        <Copy>
          Adventure is peaceful. In Conquest, defenders lose at most 15% of uncollected stock, keep every
          building, and gain a 12-hour shield. Open the raid log for replays and revenge.
        </Copy>
      </Sheet>
    ) : null
  if (!s && testing && welcome)
    return (
      <View style={{ flex: 1 }}>
        <Welcome
          start={() => setWelcome(false)}
          settings={() => open('settings')}
          demo={() => {
            const demo = demoKingdom(Date.now())
            demo.muted = prefs.muted
            ref.current = demo
            choose(demo.home.region)
            update()
            close()
          }}
        />
        {settings}
      </View>
    )
  if (!s)
    return (
      <View style={{ flex: 1 }}>
        <Opening
          initial={profile?.homeRegion || region}
          locked={!!profile}
          plant={plant}
          settings={() => open('settings')}
        />
        {settings}
      </View>
    )
  const home = s.home,
    regionId = home.region,
    base = primary(regionId),
    lv = keepLevel(home)
  const n = home.size || 12
  const building = home.buildings.find((b) => b.id === selection) || home.buildings[0]
  const contacts = exchange
    ? roster.map((p) => ({ ...p.fort, friend: true, remote: true }))
    : friends.map((f) => ({
        ...f,
        guards: s.donations[f.id] || [],
        buildings: s.donations[f.id]?.length
          ? [...f.buildings, { kind: 'hall' as Kind, id: 90, x: 5, y: 3, level: 1 }]
          : f.buildings,
      }))
  const shield = (id: string) =>
    roster.some((p) => p.fort.id === id && (p.shield > now || !p.fort.conquest || !home.conquest))
  const has = (k: Kind) => home.buildings.some((b) => b.kind === k)
  const scout = (f: Fort) => {
    pick(f)
    open('scout')
  }
  const inspect = (b: Building) => {
    select(b.id)
    open('inspect')
  }
  const harvest = (i: number) => {
    const n = collect(s, i)
    if (!n) return note('More supplies are on the way.')
    update()
    close()
    note('+' + n + '  ' + materials[base + i])
  }
  const shortage = () => note('Gather more materials in your treasury.')
  function beginPlacement(kind: Kind, b?: Building) {
    if (s!.tutorial) return note('Complete the first steps to edit your hilltop.')
    let tile = b ? { x: b.x, y: b.y } : { x: 7, y: 7 }
    if (!b) {
      const cells = Array.from({ length: n * n }, (_, i) => ({ x: i % n, y: (i / n) | 0 })).filter((t) =>
        free(home, t),
      )
      if (!cells.length) return note('Upgrade the Keep to unlock more space.')
      const lastWall = [...home.buildings].reverse().find((v) => v.kind === 'wall')
      function desirability(t: { x: number; y: number }) {
        if (kind === 'wall' && lastWall) return -Math.hypot(t.x - lastWall.x, t.y - lastWall.y)
        const nearest = Math.min(
          ...home.buildings.map((b) => Math.hypot(t.x - b.x - t.y + b.y, (t.x - b.x + t.y - b.y) * 0.57)),
        )
        return Math.min(nearest, 3.65) - Math.hypot(t.x - (n - 1) / 2, t.y - (n - 1) / 2) * 0.08
      }
      tile = cells.sort((a, b) => desirability(b) - desirability(a))[0]
    }
    setToast('')
    if (!b && chapter(s!).number === 2) tile = suggested(home, kind) || tile
    setPlace({ kind, id: b?.id, tile })
    world(false)
    close()
  }
  function commit() {
    if (!placement) return
    const action = chapter(s!).current.action
    if (!place(s!, placement.kind, placement.tile, placement.id)) {
      if (!placement.id && (action === 'barracks' || action === 'wall')) {
        setPlace(undefined)
        open('bank')
      }
      return shortage()
    }
    setPlace(undefined)
    update()
    if (!placement.id && action === placement.kind) {
      if (
        chapter(s!).current.action === 'wall' &&
        action === 'wall' &&
        (s!.journal.wallKits > 0 || price(s!, 'wall').every(([i, c]) => s!.bank[i] >= c))
      )
        beginPlacement('wall')
      else open('campaign')
    } else if (!s!.tutorial) note(structures[placement.kind][0] + (placement.id ? ' moved' : ' built'))
  }
  const run = (fort: Fort, scouting = false, replay?: Report) => {
    if (!replay && !scouting) {
      if (shield(fort.id)) return note('This keep has a raid shield.')
      if (fort.rank !== 0 && !total(s.army)) {
        pick(fort)
        open('train')
        return
      }
    }
    setToast('')
    setMission({ fort, scouting, replay })
    close()
  }
  const watch = (r: Report) => run(r.log.defenderLayoutSnapshot, false, r)
  const leave = () => {
    setMission(undefined)
    if (mission?.replay) open('log')
    else if (mission?.scouting) open('scout')
  }
  const resolve = (b: Battle) => {
    const entry = finish(s, b, Date.now(), !exchange)
    update()
    showResult(entry)
    setMission(undefined)
    world(false)
    open('result')
  }
  const offer = (f: Fort) => {
    pick(f)
    setGive(0)
    setTake(0)
    setBundle(30)
    open('caravan')
  }
  function sendMail(mail: Mail) {
    s!.outbox.push(mail)
  }
  function messageID() {
    return home.id + '-' + Date.now() + '-' + Math.floor(Math.random() * 1e6)
  }
  const trading = panel === 'trade' || panel === 'caravan'
  const donate = panel === 'donate'
  const groups = exchange ? [...new Set(roster.map((p) => p.crew).filter(Boolean))] : defaults
  const members = exchange
    ? roster.filter((p) => p.crew === s.crew).map((p) => ({ ...p.fort, remote: true, friend: true }))
    : contacts
  const miles =
    s.miles +
    (exchange
      ? roster.filter((p) => p.crew === s.crew && p.week === s.week).reduce((a, p) => a + p.miles, 0)
      : 38)
  const crewCount = members.length + 1
  const controls = { ...row, justifyContent: 'space-between' as const, flexWrap: 'wrap' as const }
  const inputStyle = {
    color: cream,
    fontFamily: 'Body',
    padding: 14,
    borderColor: '#809779',
    borderWidth: 1,
    borderRadius: 12,
  }
  const gates = (k: Kind) => {
    close()
    beginPlacement(k)
  }
  const back = () => {
    world(false)
    close()
  }
  const pay = (list: [number, number][]) => list.every(([i, c]) => s.bank[i] >= c)

  function followOrders() {
    const game = s!
    const goal = chapter(game).current
    setToast('')
    switch (goal.action) {
      case 'tower':
        close()
        setPlace({ kind: 'watch', tile: { x: 8, y: 6 } })
        break
      case 'collect':
        harvest(0)
        break
      case 'raid':
        run(rival(regionId, 0))
        break
      case 'barracks':
      case 'wall':
        if ((goal.action === 'wall' && game.journal.wallKits) || pay(price(game, goal.action)))
          beginPlacement(goal.action)
        else open('bank')
        break
      case 'guard':
        if (muster(game)) {
          update()
          open('campaign')
        } else open('bank')
        break
      case 'defend':
        if (!defenseReady(game)) return
        close()
        // Freeze the defended layout so pending construction cannot alter this replay.
        setMission({ fort: JSON.parse(JSON.stringify(home)) as Fort, defense: true })
        break
      case 'upgrade':
        inspect(home.buildings.find((b) => b.kind === 'keep')!)
        break
      case 'frontier':
        scout(rival(regionId, goal.rank!))
        break
      case 'daily':
        open('tasks')
        break
      case 'explore':
        close()
        world(true)
        break
    }
  }
  const buildingCost = price(s, building.kind, taskCost(building))
  const work = construction(building, Date.now())
  const buildingMax = building.kind === 'keep' ? 5 : lv
  const infusable = building.kind !== 'wall' && building.kind !== 'totem'
  const buildOrder = (kind: Kind) => {
    const def = structures[kind]
    if (def[6] != null) return 1
    return home.buildings.filter((b) => b.kind === kind).length >= def[5] ? 2 : 0
  }
  const regionSelect = (
    <View style={{ ...row, flexWrap: 'wrap' }}>
      {regions.map((r) => (
        <Btn key={r} small tone={region === r ? 'gold' : 'quiet'} on={() => choose(r)}>
          {lands[r].name}
        </Btn>
      ))}
    </View>
  )
  return (
    <View style={{ flex: 1, backgroundColor: pine }}>
      {mission ? (
        <Raid
          key={mission.fort.id + '-' + !!mission.scouting + '-' + !!mission.replay}
          mission={mission}
          s={s}
          done={resolve}
          exit={leave}
          launch={() => run(mission.fort)}
          train={() => open('train')}
        />
      ) : map ? (
        <World home={home} contacts={contacts} back={back} scout={scout} shield={shield} />
      ) : (
        <Hub
          paused={panel === 'model'}
          testing={testing}
          s={s}
          now={now}
          open={open}
          place={placement}
          position={(tile) => setPlace((p) => p && { ...p, tile })}
          cancel={() => setPlace(undefined)}
          commit={commit}
          inspect={inspect}
          collect={harvest}
          world={() => world(true)}
          raid={followOrders}
          toggle={() => {
            s.campaign.compact = !s.campaign.compact
            update()
          }}
        />
      )}
      {settings}
      <Lodge
        bridge={bridge}
        s={s}
        panel={panel}
        open={open}
        close={close}
        now={now}
        update={update}
        note={note}
        testing={testing}
        raid={() => {
          const guardian = rival(home.region, 3)
          guardian.id = 'guardian-' + home.region
          guardian.name = ['Granite King', 'Ember Ranger', 'Obsidian Huntress', 'Cedar Guardian'][
            regions.indexOf(home.region)
          ]
          guardian.guards = [5 + regions.indexOf(home.region), 1, 0]
          run(guardian)
        }}
      />
      {panel === 'reset' && (
        <Sheet title="Start over?" on={close}>
          <Copy>
            This removes the local castle, inventory and raid history on this device. It cannot be undone.
          </Copy>
          <Btn tone="raid" on={reset}>
            Erase local game
          </Btn>
          <Btn tone="quiet" on={close}>
            Keep playing
          </Btn>
        </Sheet>
      )}
      {panel === 'homecoming' && digest && (
        <Sheet
          title="While you were away"
          tag={(home.settlement || lands[regionId].name).toUpperCase()}
          on={close}
        >
          {digest.arrivals.length > 0 && (
            <>
              <Kicker>TRAIL REWARDS BANKED</Kicker>
              {digest.arrivals.map((line) => (
                <T key={line} c={light}>
                  {line}
                </T>
              ))}
              {digest.scans > 0 && (
                <Copy>Your original finds are in the Museum. Crafting only uses the materials.</Copy>
              )}
            </>
          )}
          {digest.completed.map((line) => (
            <T key={line}>{line}</T>
          ))}
          {s.pending.some((n) => n >= 1) && (
            <>
              <Kicker>READY TO COLLECT</Kicker>
              {[0, 1].map((i) => (
                <View style={row} key={i}>
                  <Pic source={items[base + i]} size={26} />
                  <T>
                    {Math.floor(s.pending[i])} {materials[base + i]}
                  </T>
                </View>
              ))}
              <Btn
                on={() => {
                  collect(s, 0)
                  collect(s, 1)
                  update()
                  close()
                }}
              >
                Collect all
              </Btn>
            </>
          )}
          {digest.scans > 0 && (
            <Btn tone="quiet" on={() => open('museum')}>
              See my finds
            </Btn>
          )}
          <Btn tone="quiet" on={() => open('campaign')}>
            Next mission
          </Btn>
        </Sheet>
      )}
      {panel === 'campaign' && (
        <OrdersSheet
          s={s}
          close={close}
          act={followOrders}
          bank={() => open('bank')}
          scanner={bridge?.scanner || (testing ? () => open('scanner') : undefined)}
          forge={() => open('forge')}
        />
      )}
      {panel === 'edit' && (
        <Sheet title="Your trail name" on={close}>
          <TextInput style={inputStyle} value={callsign} onChangeText={namePlayer} maxLength={20} />
          <Btn
            disabled={!callsign.trim()}
            on={() => {
              home.name = callsign.trim()
              update()
              close()
            }}
          >
            Save name
          </Btn>
        </Sheet>
      )}
      {panel === 'starter' && (
        <Founding
          s={s}
          done={(skip) => {
            if (skip && skipIntro(s)) setPlace(undefined)
            close()
            update()
          }}
        />
      )}
      {panel === 'buildings' && (
        <Sheet title={ages[lv - 1]} tag={'KEEP LEVEL ' + lv} on={close}>
          <Copy>
            {home.buildings.length} buildings • {n} × {n} open tiles
          </Copy>
          {home.buildings.map((b) => (
            <LineItem key={b.id} on={() => inspect(b)}>
              <Pic source={sprite(b.kind, b.level)} />
              <View style={{ flex: 1 }}>
                <T face="Strong">{bname(b)}</T>
                <Copy>
                  Level {b.level} · Tile {b.x + 1}, {b.y + 1}
                </Copy>
              </View>
              <ChevronRight color={light} size={18} />
            </LineItem>
          ))}
        </Sheet>
      )}
      {panel === 'bank' && (
        <Sheet title="Treasury" tag={lands[regionId].name.toUpperCase()} on={close}>
          <Copy>All banked supplies are safe from raids. Only uncollected stock is at risk.</Copy>
          {[0, 1].map((i) => (
            <LineItem key={i}>
              <Pic size={46} source={sprite(i ? 'mill' : 'quarry')} />
              <View style={{ flex: 1 }}>
                <T face="Strong">{i ? 'Timber Mill' : 'Regional Quarry'}</T>
                <Copy>
                  {Math.floor(s.pending[i])} / {cap(s)} ·{' '}
                  {Math.round(60 * rate(s, i) * (s.surge > now ? 3 : s.journal.harvestUntil > now ? 2 : 1))}{' '}
                  per min
                </Copy>
              </View>
              <Btn small on={() => harvest(i)}>
                Collect
              </Btn>
            </LineItem>
          ))}
          <Btn tone="quiet" on={() => open('forge')}>
            Open geological forge
          </Btn>
          <Kicker>BANKED MATERIALS</Kicker>
          {materials.map((m, i) => (
            <View key={m} style={row}>
              <Pic size={32} source={items[i]} />
              <T style={{ flex: 1 }}>{m}</T>
              {(i === base || i === base + 1) && <Kicker size={8}>NATIVE</Kicker>}
              <T face="Mono" c={light}>
                {s.bank[i]}
              </T>
            </View>
          ))}
          <Btn tone="quiet" on={() => open('hike')}>
            Trail activity & chests
          </Btn>
        </Sheet>
      )}
      {panel === 'build' && (
        <Sheet title="Build on the hill" tag={'KEEP LEVEL ' + lv} on={close}>
          {kinds
            .slice(1)
            .sort((a, b) => buildOrder(a) - buildOrder(b))
            .map((k) => {
              const [title, desc, , , level, max, ore] = structures[k],
                n = home.buildings.filter((b) => b.kind === k).length,
                c = k === 'wall' && s.journal.wallKits ? [] : price(s, k)
              const existing = home.buildings.find((b) => b.kind === k)
              return (
                <React.Fragment key={k}>
                  {k === 'bastion' && (
                    <>
                      <Kicker>REGIONAL SIGNATURES</Kicker>
                      <Copy>
                        Each defense uses imported materials. Your home signature draws from your largest
                        foreign stock.
                      </Copy>
                    </>
                  )}
                  {k === 'quarry' && <Kicker>ON YOUR HILLTOP</Kicker>}
                  <LineItem>
                    <Pic source={sprite(k)} size={w < 395 ? 44 : 57} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <T face="Strong" size={14}>
                        {title}
                      </T>
                      <Copy>{n === max ? 'Built • ' + n + ' / ' + max : desc}</Copy>
                      {ore !== undefined && n < max && (
                        <T size={11} c={light}>
                          {materials[ore]} + {materials[c[1][0]]}
                        </T>
                      )}
                      {n < max &&
                        (c.length ? (
                          <Cost cost={c} bank={s.bank} />
                        ) : (
                          <T size={12} c={light}>
                            {s.journal.wallKits} free wall sections
                          </T>
                        ))}
                    </View>
                    {n >= max && existing ? (
                      <Round on={() => inspect(existing)} label={'Inspect ' + title} size={34}>
                        <ChevronRight color={light} size={16} />
                      </Round>
                    ) : (
                      <Btn
                        small
                        disabled={level > lv}
                        tone={pay(c) ? 'gold' : 'quiet'}
                        on={() => (pay(c) ? beginPlacement(k) : shortage())}
                      >
                        {level > lv ? 'Lv ' + level : 'Build'}
                      </Btn>
                    )}
                  </LineItem>
                </React.Fragment>
              )
            })}
        </Sheet>
      )}
      {panel === 'model' && (
        <Architect
          key={building.level}
          fort={home}
          building={building}
          lighting={lightAt(s.journal.light, now)}
          back={() => open('inspect')}
        />
      )}
      {panel === 'inspect' && (
        <Sheet
          title={bname(building)}
          tag={'LEVEL ' + building.level + '   /   ' + hp(building) + ' HP'}
          on={close}
        >
          <View style={row}>
            <Pic source={sprite(building.kind, building.level)} size={89} />
            <View style={{ flex: 1, gap: 6 }}>
              <Copy>{structures[building.kind][1]}</Copy>
              {building.infusion != null && <T c={light}>{perks[building.infusion]}</T>}
              {building.kind === 'keep' && building.level < 5 && (
                <T c={light} size={13}>
                  Next • {ages[building.level]} • {territory(building.level + 1)} ×{' '}
                  {territory(building.level + 1)} territory
                </T>
              )}
            </View>
          </View>
          <Btn small tone="quiet" icon={<Box size={17} color={light} />} on={() => open('model')}>
            View 3D model
          </Btn>
          {['mill', 'quarry'].includes(building.kind) && (
            <Btn on={() => harvest(building.kind === 'mill' ? 1 : 0)}>
              Collect {Math.floor(s.pending[building.kind === 'mill' ? 1 : 0])}
            </Btn>
          )}
          {(['barracks', 'post', 'hall', 'vault'] as Kind[]).includes(building.kind) && (
            <Btn
              on={() =>
                open(
                  building.kind === 'barracks'
                    ? 'train'
                    : building.kind === 'post'
                      ? 'trade'
                      : building.kind === 'hall'
                        ? 'crew'
                        : 'bank',
                )
              }
            >
              Open {structures[building.kind][0]}
            </Btn>
          )}
          {work ? (
            <LineItem>
              <Clock color={light} size={19} />
              <View style={{ flex: 1, gap: 7 }}>
                <T>
                  {work.phase} • Level {building.level + 1} in {work.seconds}s
                </T>
                <View style={{ height: 6, borderRadius: 4, backgroundColor: '#0a231c' }}>
                  <View
                    style={{
                      height: 6,
                      borderRadius: 4,
                      width: `${work.progress * 100}%`,
                      backgroundColor: light,
                    }}
                  />
                </View>
              </View>
            </LineItem>
          ) : building.level < buildingMax ? (
            <LineItem style={controls}>
              <Cost cost={buildingCost} bank={s.bank} />
              <Btn
                small
                on={() => {
                  if (upgrade(s, building, Date.now())) {
                    update()
                    note('Upgrade started')
                  } else shortage()
                }}
              >
                Upgrade · {duration(building, s)}s
              </Btn>
            </LineItem>
          ) : (
            <Copy>
              {building.level === 5
                ? 'Maximum level reached.'
                : 'Upgrade the Keep to raise this building’s level.'}
            </Copy>
          )}
          <View style={row}>
            <Btn
              tone="quiet"
              style={{ flex: 1 }}
              icon={<Move color={light} size={16} />}
              on={() => beginPlacement(building.kind, building)}
            >
              Move
            </Btn>
            {infusable && (
              <Btn tone="quiet" style={{ flex: 1 }} on={() => open('infuse')}>
                Infuse
              </Btn>
            )}
          </View>
        </Sheet>
      )}
      {panel === 'infuse' && (
        <Sheet title="Material infusion" tag={bname(building).toUpperCase()} on={() => open('inspect')}>
          <Copy>Spend 30 foreign materials to replace the current infusion.</Copy>
          {materials.map(
            (m, i) =>
              i !== base &&
              i !== base + 1 &&
              (![3, 5].includes(i) || tower(building.kind)) && (
                <LineItem key={m}>
                  <Pic source={items[i]} />
                  <View style={{ flex: 1 }}>
                    <T face="Strong">{m}</T>
                    <Copy>
                      {perks[i]} • {s.bank[i]} owned
                    </Copy>
                  </View>
                  <Btn
                    small
                    disabled={building.infusion === i}
                    on={() => {
                      if (!spend(s, [[i, 30]])) return shortage()
                      building.infusion = i
                      update()
                      open('inspect')
                    }}
                  >
                    {building.infusion === i ? 'Active' : 'Infuse'}
                  </Btn>
                </LineItem>
              ),
          )}
        </Sheet>
      )}
      {panel === 'train' && (
        <Sheet title="Ranger Barracks" tag={'SQUAD   ' + total(s.army) + ' / ' + capacity(s)} on={close}>
          {!has('barracks') ? (
            <>
              <Copy>
                Build a post to train your own troops. Rowan lends you a patrol for the Bandit Outpost.
              </Copy>
              <Btn on={() => beginPlacement('barracks')}>Place barracks</Btn>
            </>
          ) : (
            <Copy>Train instantly with game materials. Bring up to two champions per raid.</Copy>
          )}
          {troops.map(([title, desc, , , , , , level, ore], i) => {
            const cost = trainPrice(s, i)
            return (
              <React.Fragment key={i}>
                {i === 5 && <Kicker>REGIONAL CHAMPIONS</Kicker>}
                <LineItem>
                  <Pic source={units[i]} size={w < 390 ? 44 : 54} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <T face="Strong">
                      {title} ×{s.army[i]}
                    </T>
                    <Copy>{desc}</Copy>
                    {ore !== undefined && (
                      <T size={11} c={light}>
                        {materials[ore]}
                      </T>
                    )}
                    <Cost cost={cost} bank={s.bank} />
                  </View>
                  <Btn
                    small
                    disabled={!has('barracks') || lv < level || total(s.army) >= capacity(s)}
                    on={() => {
                      if (train(s, i)) update()
                      else shortage()
                    }}
                  >
                    {lv < level ? 'Lv ' + level : 'Train'}
                  </Btn>
                </LineItem>
              </React.Fragment>
            )
          })}
        </Sheet>
      )}
      {panel === 'scout' && (
        <Sheet title={target.name} tag={lands[target.region].name.toUpperCase()} on={close}>
          <LineItem>
            <Pic source={sprite('keep', keepLevel(target))} size={79} />
            <View style={{ flex: 1, gap: 4 }}>
              <Heading size={19}>
                {target.friend ? 'Campfire friend' : ['Training', 'Easy', 'Medium', 'Hard'][target.rank]}
              </Heading>
              <Climate weather={target.weather} />
              <Copy>{climates[target.weather.condition]}</Copy>
            </View>
          </LineItem>
          <Kicker>FULL CLEAR LOOT</Kicker>
          {reward(target, 100, 3).map((n, i) => (
            <View key={i} style={row}>
              <Pic source={items[primary(target.region) + i]} size={33} />
              <T style={{ flex: 1 }}>{materials[primary(target.region) + i]}</T>
              <T face="Mono" c={light}>
                {n}
              </T>
            </View>
          ))}
          <View style={row}>
            <Btn
              style={{ flex: 1 }}
              tone="quiet"
              icon={<Eye size={18} color={cream} />}
              on={() => run(target, true)}
            >
              Scout
            </Btn>
            <Btn
              style={{ flex: 1 }}
              tone="raid"
              disabled={shield(target.id)}
              icon={<Swords size={18} color={cream} />}
              on={() => run(target)}
            >
              {shield(target.id) ? 'Shielded' : total(s.army) ? 'Raid' : 'Train'}
            </Btn>
          </View>
          {target.friend && (
            <Btn tone="quiet" on={() => offer(target)}>
              Send Trade Caravan
            </Btn>
          )}
        </Sheet>
      )}
      {panel === 'result' && result?.log.encounter && (
        <Debrief s={s} result={result} close={close} replay={() => watch(result)} act={followOrders} />
      )}
      {panel === 'result' && result && !result.log.encounter && (
        <Sheet
          title={result.stars ? 'Victory at ' + result.opponent.name : 'Raid complete'}
          tag={result.percent + '% DESTRUCTION'}
          on={close}
        >
          <View style={{ ...center, gap: 13 }}>
            <Stars n={result.stars} size={42} />
            <Pic source={items[result.stars ? 8 : 12]} size={Math.min(123, h * 0.18)} />
            <Heading size={18}>{result.stars ? 'Regional chest credited' : 'Supplies recovered'}</Heading>
            <Cost
              cost={[
                [primary(result.opponent.region), result.loot[0]],
                [primary(result.opponent.region) + 1, result.loot[1]],
                [11, result.cups],
              ]}
            />
          </View>
          <Btn on={() => open('campaign')}>Next mission</Btn>
          <Btn tone="quiet" on={close}>
            Return home
          </Btn>
          <Btn tone="quiet" on={() => watch(result)}>
            Watch Replay
          </Btn>
        </Sheet>
      )}
      {panel === 'log' && (
        <Sheet
          title="Raid log"
          tag={
            s.shield > now
              ? 'SHIELDED FOR ' + Math.ceil((s.shield - now) / 60000) + ' MIN'
              : 'STRONGHOLD HISTORY'
          }
          on={close}
        >
          {s.log.length === 0 && <Copy>Attack a regional outpost to start your raid history.</Copy>}
          {s.log.map((r) => {
            const idx = primary(r.log.defenderLayoutSnapshot.region)
            return (
              <Card
                key={r.id}
                style={{
                  gap: 9,
                  backgroundColor: '#f7efd90a',
                  padding: 12,
                  borderRadius: 16,
                  borderColor: '#d8c79944',
                }}
              >
                <View style={controls}>
                  <Kicker>
                    {r.log.encounter === 'defense'
                      ? r.stars
                        ? 'PASS HELD'
                        : 'REGROUPED'
                      : (r.defense ? 'DEFENSE' : 'ATTACK') + ' • ' + r.percent + '%'}
                  </Kicker>
                  <Stars n={r.stars} size={17} />
                </View>
                <Heading size={18}>{r.opponent.name}</Heading>
                <Copy>
                  {new Date(r.time).toLocaleString()} · {lands[r.opponent.region].name}
                </Copy>
                <View style={controls}>
                  <Copy>{r.defense ? 'Attacker haul' : 'Loot'}</Copy>
                  <Cost
                    cost={[
                      [idx, r.loot[0]],
                      [idx + 1, r.loot[1]],
                      [11, r.cups],
                    ]}
                  />
                </View>
                {r.defense && (
                  <Copy>
                    Lost {r.lost[0]} {materials[base]} and {r.lost[1]} {materials[base + 1]} from uncollected
                    stock.
                  </Copy>
                )}
                <View style={row}>
                  <Btn small tone="quiet" style={{ flex: 1 }} on={() => watch(r)}>
                    Watch Replay
                  </Btn>
                  {r.defense && !r.log.encounter && (
                    <Btn
                      small
                      tone="raid"
                      disabled={shield(r.opponent.id)}
                      on={() => run(contacts.find((f) => r.opponent.id === f.id) ?? r.opponent)}
                    >
                      {shield(r.opponent.id) ? 'Shielded' : 'Revenge'}
                    </Btn>
                  )}
                </View>
              </Card>
            )
          })}
        </Sheet>
      )}
      {panel === 'weather' && (
        <Sheet title="Hilltop weather" tag={lands[regionId].name.toUpperCase()} on={close}>
          <Climate weather={home.weather} />
          <Copy>{climates[home.weather.condition]}</Copy>
          {!weather && (
            <>
              <Kicker>PREVIEW LOCAL CONDITIONS</Kicker>
              {(Object.keys(climates) as Weather['condition'][]).map((condition, i) => (
                <LineItem
                  active={condition === home.weather.condition}
                  key={condition}
                  on={() => {
                    tick(s, Date.now(), !exchange)
                    home.weather = { condition, tempF: [72, 28, 58, 51][i] }
                    update()
                    close()
                  }}
                >
                  <T face="Strong" style={{ width: 60, textTransform: 'capitalize' }}>
                    {condition}
                  </T>
                  <View style={{ flex: 1 }}>
                    <Copy>{climates[condition]}</Copy>
                  </View>
                </LineItem>
              ))}
            </>
          )}
        </Sheet>
      )}
      {panel === 'hike' && (
        <Sheet title="Trail activity" tag="HIKE & ROCK SCAN REWARDS" on={close}>
          <LineItem>
            <Footprints size={26} color={light} />
            <View style={{ flex: 1, gap: 3 }}>
              <T face="Strong">{s.miles.toFixed(1)} miles this week</T>
              <Copy>
                {s.surge > now
                  ? '3× harvest for ' + Math.ceil((s.surge - now) / 60000) + ' more minutes'
                  : 'Hikes and scans boost production for 15 minutes.'}
              </Copy>
            </View>
          </LineItem>
          <Copy>
            Hikes and scans mint game materials. Your Rock Museum collection stays separate and cannot be
            spent, traded or raided.
          </Copy>
          {s.chests.map((r, i) => (
            <LineItem key={i}>
              <Pic source={items[8]} size={50} />
              <View style={{ flex: 1 }}>
                <T face="Strong">Traveler’s Chest</T>
                <Copy>{lands[r].name}</Copy>
              </View>
              <Btn
                small
                on={() => {
                  s.bank[primary(r)] += 80
                  s.bank[primary(r) + 1] += 80
                  s.chests.splice(i, 1)
                  update()
                  note('80 of each regional material credited')
                }}
              >
                Open
              </Btn>
            </LineItem>
          ))}
          {testing && (
            <>
              <Kicker>TRY A DEMO TRAIL EVENT</Kicker>
              <Copy>Simulated activity affects this local save. Choose a region to try travel rewards.</Copy>
              {regionSelect}
              <View style={row}>
                {(['hike', 'scan'] as const).map((type) => (
                  <Btn
                    key={type}
                    small
                    style={{ flex: 1 }}
                    on={() => {
                      if (type === 'scan') return open('scanner')
                      tick(s, Date.now())
                      trail(s, { id: messageID(), type, region, miles: type === 'hike' ? 4 : 0 }, Date.now())
                      update()
                      note('3× harvest • supplies credited')
                    }}
                  >
                    {type === 'hike' ? '4-mile hike' : 'Rock scan'}
                  </Btn>
                ))}
              </View>
            </>
          )}
          <Btn tone="quiet" on={() => open('bank')}>
            View treasury
          </Btn>
        </Sheet>
      )}
      {trading && (
        <Sheet
          title={panel === 'caravan' ? 'Trade with ' + target.name : 'Caravan Post'}
          tag="FRIENDLY TRADE   /   1 FOR 1"
          on={close}
        >
          {!has('post') ? (
            <>
              <Copy>Build a Caravan Post to send and receive materials with Campfire friends.</Copy>
              <Cost cost={price(s, 'post')} bank={s.bank} />
              <Btn on={() => (pay(price(s, 'post')) ? gates('post') : shortage())}>Place Caravan Post</Btn>
            </>
          ) : panel === 'trade' ? (
            <>
              {s.inbox.slice(-3).map((m, i) => (
                <Copy key={i}>{m}</Copy>
              ))}
              {s.trades.map((o, i) => (
                <Card key={i}>
                  <T>
                    {o.name} offers {o.amount} {materials[o.give]} for {o.amount} {materials[o.take]}.
                  </T>
                  <View style={row}>
                    <Btn
                      small
                      on={() => {
                        if (!spend(s, [[o.take, o.amount]])) return shortage()
                        s.bank[o.give] += o.amount
                        sendMail({
                          id: messageID(),
                          type: 'delivery',
                          to: o.from,
                          item: o.take,
                          amount: o.amount,
                        })
                        s.trades.splice(i, 1)
                        update()
                        note('Trade complete')
                      }}
                    >
                      Accept
                    </Btn>
                    <Btn
                      small
                      tone="quiet"
                      on={() => {
                        sendMail({
                          id: messageID(),
                          type: 'delivery',
                          to: o.from,
                          item: o.give,
                          amount: o.amount,
                        })
                        s.trades.splice(i, 1)
                        update()
                      }}
                    >
                      Decline
                    </Btn>
                  </View>
                </Card>
              ))}
              <Copy>
                {exchange
                  ? 'Choose a friend in your shared room.'
                  : 'Local companions accept equal trades immediately.'}
              </Copy>
              {contacts.length === 0 && <Copy>No Campfire friends in this room yet.</Copy>}
              {contacts.map((f) => (
                <LineItem key={f.id} on={() => offer(f)}>
                  <Pic source={items[primary(f.region)]} />
                  <View style={{ flex: 1 }}>
                    <T face="Strong">{f.name}</T>
                    <Copy>{lands[f.region].name}</Copy>
                  </View>
                  <ArrowLeftRight color={light} size={18} />
                </LineItem>
              ))}
            </>
          ) : (
            <>
              <Kicker>SEND FROM YOUR TREASURY</Kicker>
              {[0, 1].map((i) => (
                <LineItem key={i} on={() => setGive(i)} active={give === i}>
                  <Pic source={items[base + i]} size={33} />
                  <T style={{ flex: 1 }}>{materials[base + i]}</T>
                  <T face="Mono">{s.bank[base + i]}</T>
                </LineItem>
              ))}
              <Kicker>REQUEST FROM {target.name.toUpperCase()}</Kicker>
              {[0, 1].map((i) => (
                <LineItem key={i} on={() => setTake(i)} active={take === i}>
                  <Pic source={items[primary(target.region) + i]} size={33} />
                  <T>{materials[primary(target.region) + i]}</T>
                </LineItem>
              ))}
              <View style={row}>
                {[10, 30, 75].map((n) => (
                  <Btn key={n} small tone={bundle === n ? 'gold' : 'quiet'} on={() => setBundle(n)}>
                    {n} units
                  </Btn>
                ))}
              </View>
              {target.remote && (
                <Copy>Your supplies travel with the caravan. A declined offer returns them.</Copy>
              )}
              <Btn
                disabled={base + give === primary(target.region) + take}
                on={() => {
                  if (!spend(s, [[base + give, bundle]])) return shortage()
                  if (target.remote)
                    sendMail({
                      type: 'trade',
                      id: messageID(),
                      to: target.id,
                      offer: {
                        from: home.id,
                        name: home.name,
                        give: base + give,
                        take: primary(target.region) + take,
                        amount: bundle,
                      },
                    })
                  else s.bank[primary(target.region) + take] += bundle
                  update()
                  close()
                  note(
                    target.remote
                      ? 'Caravan queued'
                      : 'Received ' + bundle + ' ' + materials[primary(target.region) + take],
                  )
                }}
              >
                Send Trade Caravan
              </Btn>
            </>
          )}
        </Sheet>
      )}
      {panel === 'crew' && (
        <Sheet title={s.crew || 'Hiking crews'} tag="CREW HALL   /   5–20 HIKERS" on={close}>
          {!has('hall') ? (
            <>
              <Copy>Build a Crew Hall to join hikers, share defenders and unlock a weekly miles chest.</Copy>
              <Cost cost={price(s, 'hall')} bank={s.bank} />
              <Btn on={() => (pay(price(s, 'hall')) ? gates('hall') : shortage())}>Place Crew Hall</Btn>
            </>
          ) : !s.crew ? (
            <>
              {groups.map((g, i) => {
                const people = roster.filter((p) => p.crew === g)
                const Icon = icons[people[0]?.emblem ?? i % 4]
                return (
                  <LineItem key={g}>
                    <Icon size={24} color={light} />
                    <View style={{ flex: 1 }}>
                      <T face="Strong">{g}</T>
                      <Copy>{exchange ? people.length : 4} hikers</Copy>
                    </View>
                    <Btn
                      small
                      disabled={people.length >= 20}
                      on={() => {
                        s.crew = g
                        s.emblem = people[0]?.emblem ?? i % 4
                        update()
                      }}
                    >
                      Join
                    </Btn>
                  </LineItem>
                )
              })}
              <Kicker>CREATE A CREW</Kicker>
              <TextInput
                placeholder="Crew name"
                placeholderTextColor={soft}
                maxLength={24}
                style={inputStyle}
                value={crewName}
                onChangeText={nameCrew}
              />
              <View style={row}>
                {icons.map((Icon, i) => (
                  <Round
                    key={i}
                    label={'Emblem ' + (i + 1)}
                    on={() => brand(i)}
                    style={{ backgroundColor: emblem === i ? gold : pine }}
                  >
                    <Icon size={20} color={cream} />
                  </Round>
                ))}
              </View>
              <Btn
                disabled={crewName.trim().length < 2 || groups.includes(crewName.trim())}
                on={() => {
                  s.crew = crewName.trim()
                  s.emblem = emblem
                  update()
                }}
              >
                Create crew
              </Btn>
            </>
          ) : (
            <>
              <LineItem>
                {React.createElement(icons[s.emblem], { size: 28, color: light })}
                <View style={{ flex: 1 }}>
                  <T face="Strong">{crewCount} / 20 hikers</T>
                  <Copy>{home.guards.length} / 3 defenders at home</Copy>
                </View>
                <Pic source={items[8]} size={48} />
              </LineItem>
              <Kicker>WEEKLY CREW MILES CHEST</Kicker>
              <T face="Mono">{miles.toFixed(1)} / 50 mi</T>
              <View style={{ height: 8, backgroundColor: dark, borderRadius: 6 }}>
                <View
                  style={{
                    width: (Math.min(miles * 2, 100) + '%') as any,
                    height: 8,
                    borderRadius: 6,
                    backgroundColor: gold,
                  }}
                />
              </View>
              <Copy>
                {exchange
                  ? 'Five hikers unlock shared weekly rewards.'
                  : 'Four local companions contribute 38 miles. Add your own trail miles to reach 50.'}{' '}
                Resets Monday UTC.
              </Copy>
              <Btn
                disabled={miles < 50 || crewCount < 5 || s.claimed}
                on={() => {
                  s.claimed = true
                  s.bank[base] += 125
                  s.bank[base + 1] += 125
                  update()
                  note('125 of each native material credited')
                }}
              >
                {s.claimed ? 'Chest claimed' : 'Claim weekly chest'}
              </Btn>
              {members.map((f) => (
                <LineItem key={f.id}>
                  <View style={{ flex: 1 }}>
                    <T face="Strong">{f.name}</T>
                    <Copy>
                      {lands[f.region].name} • {f.guards.length} guards
                    </Copy>
                  </View>
                  <Btn
                    small
                    disabled={
                      f.guards.length >= 3 || (!!f.remote && !f.buildings.some((b) => b.kind === 'hall'))
                    }
                    on={() => {
                      setTo(f)
                      setQty(1)
                      setDonor(0)
                      open('donate')
                    }}
                  >
                    Donate
                  </Btn>
                </LineItem>
              ))}
              <Btn
                tone="quiet"
                small
                on={() => {
                  s.crew = ''
                  update()
                }}
              >
                Leave crew
              </Btn>
            </>
          )}
        </Sheet>
      )}
      {donate && (
        <Sheet title={'Defend ' + to.name} on={() => open('crew')}>
          <Copy>Send up to three trained units. They deploy from the Crew Hall during the next attack.</Copy>
          {basicTroops.map((_, i) => (
            <LineItem key={i} active={donor === i} on={() => setDonor(i)}>
              <Pic source={units[i]} size={36} />
              <T style={{ flex: 1 }}>{troops[i][0]}</T>
              <T face="Mono">×{s.army[i]}</T>
            </LineItem>
          ))}
          <View style={row}>
            {[1, 2, 3].map((n) => (
              <Btn
                key={n}
                tone={n === qty ? 'gold' : 'quiet'}
                small
                disabled={n + to.guards.length > 3}
                on={() => setQty(n)}
              >
                {n}
              </Btn>
            ))}
          </View>
          <Btn
            disabled={s.army[donor] < qty || qty + to.guards.length > 3}
            on={() => {
              const squad = Array(qty).fill(donor)
              s.army[donor] -= qty
              if (to.remote) sendMail({ id: messageID(), to: to.id, type: 'guards', squad })
              else {
                s.donations[to.id] = to.guards.concat(squad)
                home.guards = home.guards.concat(Array(qty).fill(0)).slice(0, 3)
              }
              update()
              open('crew')
              note(to.remote ? 'Defenders sent' : 'Defenders exchanged with ' + to.name)
            }}
          >
            Donate defenders
          </Btn>
        </Sheet>
      )}
      {(toast || storageError) && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: panel === blank ? (placement || s.tutorial ? 180 : 178) : Math.max(20, h * 0.04),
            left: 10,
            right: 10,
            alignItems: 'center',
            zIndex: 50,
          }}
        >
          <View
            style={{
              backgroundColor: cream,
              borderRadius: 18,
              paddingVertical: 11,
              paddingHorizontal: 17,
              ...shade,
            }}
          >
            <T c={pine} face="Strong" size={13}>
              {storageError ? 'Local storage unavailable. Progress may not save.' : toast}
            </T>
          </View>
        </View>
      )}
    </View>
  )
}
