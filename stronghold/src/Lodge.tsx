import React, { useState } from 'react'
import { View, Image, TextInput, ScrollView } from 'react-native'
import { useSafeAreaFrame } from 'react-native-safe-area-context'
import { ChevronRight, Check, ScanLine, MapPin, Shield } from 'lucide-react-native'
import { crew, items, ores, lodge, gemsArt, sprite } from './art'
import {
  T,
  Heading,
  Kicker,
  Btn,
  Tap,
  LineItem,
  Pic,
  Sheet,
  pine,
  cream,
  light,
  gold,
  soft,
  row,
  center,
} from './ui'
import { Save, expand, tick, trail } from './game'
import { Region, lands, regions, materials, keepLevel } from './catalog'
import {
  goldPacks,
  demoGold,
  minerals,
  register,
  craft,
  treeStage,
  steps,
  stages,
  companions,
  commanders,
  colors,
  roofs,
  recipes,
  uniqueCraft,
  quests,
  Quest,
  chest,
  buy,
  products,
  activate,
  patchList,
  retrace,
  Light,
  Exhibit,
} from './journey'
import type { Panel } from './Hub'

export type Page =
  | 'lodge'
  | 'museum'
  | 'scanner'
  | 'specimen'
  | 'forge'
  | 'tree'
  | 'outfitter'
  | 'market'
  | 'tasks'
  | 'lab'
  | 'display'
  | 'pass'
const tabs: Record<Page, string> = {
  lodge: 'Ranger lodge',
  museum: 'Natural History Museum',
  scanner: 'Rock scanner',
  specimen: 'Discovery record',
  forge: 'Geological Forge',
  tree: 'Journey Tree',
  outfitter: 'Trail Commander',
  market: 'Trail store',
  tasks: 'Daily quests',
  lab: 'Developer Playground',
  display: 'Kingdom settings',
  pass: 'Trail journal',
}
const hint = { color: soft, lineHeight: 19, fontSize: 13 }
const input = {
  backgroundColor: '#11291f',
  borderRadius: 10,
  padding: 12,
  color: cream,
  fontFamily: 'Body',
}
const wrap = { ...row, flexWrap: 'wrap' as const }
function Copy({ children }: { children: React.ReactNode }) {
  return <T style={hint}>{children}</T>
}
function Name({ name, detail }: { name: string; detail: string }) {
  return (
    <View style={{ flex: 1, gap: 3 }}>
      <T face="Strong">{name}</T>
      <Copy>{detail}</Copy>
    </View>
  )
}
function Progress({ value, max }: { value: number; max: number }) {
  return (
    <View style={{ height: 7, borderRadius: 6, backgroundColor: '#10231a' }}>
      <View
        style={{
          height: 7,
          borderRadius: 6,
          backgroundColor: gold,
          width: (100 * Math.min(value / max, 1) + '%') as any,
        }}
      />
    </View>
  )
}
type Props = {
  bridge?: import('./sync').StrongholdProps['bridge']
  s: Save
  open: (p: Panel) => void
  panel: Panel
  now: number
  update: () => void
  note: (msg: string) => void
  testing: boolean
  close: () => void
  raid: () => void
}
export default function Lodge({ bridge, s, open, panel, now, update, note, testing, close, raid }: Props) {
  const j = s.journal
  const [spec, show] = useState(''),
    [stone, pick] = useState(0),
    [active, hiking] = useState(true),
    [offline, queue] = useState(false)
  const [region, select] = useState<Region>(s.home.region),
    [choice, choose] = useState<number | null>(null)
  const [pack, selectPack] = useState<number | null>(null)
  const [tab, view] = useState('All'),
    [alias, setAlias] = useState('')
  const { width } = useSafeAreaFrame()
  if (!Object.prototype.hasOwnProperty.call(tabs, panel)) return null
  const page = panel as Page
  const stage = treeStage(j.miles),
    nx = steps[stage + 1]
  const last = j.exhibits.find((e) => e.id === spec)
  const isLocal = testing
  const pending = j.exhibits.filter((e) => e.eligibility === 'pending')
  const closeWith = (msg: string) => {
    update()
    note(msg)
  }
  function preview(e: Exhibit) {
    show(e.id)
    open('specimen')
  }
  function scan(duplicate = false) {
    const id = 'demo-' + Date.now() + '-' + Math.random()
    const copy = j.exhibits.find((v) => v.index === stone && v.amount > 0)
    tick(s, Date.now())
    const exhibit = register(
      s,
      {
        id,
        rockName: minerals[stone][0],
        captureId: duplicate && copy ? copy.captureId : id,
        onHike: active,
        region,
        at: Date.now(),
        eligibility: offline ? 'pending' : 'eligible',
      },
      Date.now(),
    )
    if (exhibit) {
      update()
      preview(exhibit)
    }
  }
  function sync() {
    for (const e of pending) register(s, { ...e, eligibility: 'eligible' }, Date.now())
    queue(false)
    closeWith('Queue processed • ' + pending.length + ' saved')
  }
  const regionPicker = (
    <View style={wrap}>
      {regions.map((r) => (
        <Btn small key={r} on={() => select(r)} tone={region === r ? 'gold' : 'quiet'}>
          {lands[r].name}
        </Btn>
      ))}
    </View>
  )
  const destinations: [Panel, string, string, any][] = [
    ['museum', 'Museum', j.exhibits.length + ' saved discoveries', ores[3]],
    ['forge', 'Geological Forge', j.wallKits + ' free walls available', ores[14]],
    ['tree', 'Journey Tree', j.miles.toFixed(1) + ' miles • ' + stages[stage], crew[13]],
    [
      'outfitter',
      'Commander & companion',
      commanders[j.commander] + ' and ' + j.petNames[j.pet],
      crew[j.commander],
    ],
    [
      'tasks',
      'Daily quests',
      j.tasks.length + ' complete • ' + (j.claimed ? 'Claimed' : 'Chest at 3'),
      items[8],
    ],
    ['pass', 'Trail journal', 'XP, patches and milestones', ores[15]],
    ['market', 'Trail store', j.gold + ' Trail Gold • Demo', ores[10]],
    ['display', 'Kingdom settings', j.mode + ' • ' + j.light, items[12]],
    ['hike', 'Trail activity', 'Hikes and travel chests', items[1]],
    ['trade', 'Caravans', 'Swap supplies with friends', sprite('post')],
    ['crew', 'Hiking crews', 'Members and donations', sprite('hall')],
    ['log', 'Raid log', 'Replays and revenge', items[11]],
  ]
  const busy = s.tutorial > 0
  const timer = (at: number) => Math.ceil((at - now) / 60000) + ' min'
  const goBack = () => (panel === 'specimen' ? open('museum') : panel === 'lodge' ? close() : open('lodge'))
  const unlock = (v: number) => {
    const keep = s.home.buildings[0]
    delete keep.finish
    keep.level = v
    expand(s, v)
    closeWith('Keep ' + v + ' • ' + s.home.size + ' × ' + s.home.size)
  }
  return (
    <Sheet
      key={page}
      title={tabs[page]}
      on={close}
      tag={
        page === 'lodge'
          ? lands[s.home.region].name.toUpperCase()
          : page === 'lab' || page === 'scanner' || page === 'market'
            ? 'LOCAL SIMULATION'
            : 'TRAILCLAIM'
      }
    >
      {page !== 'lodge' && (
        <Tap on={goBack} style={{ alignSelf: 'flex-start', paddingVertical: 3 }}>
          <T c={light} size={13}>
            ‹ {page === 'specimen' ? 'Museum' : 'Ranger lodge'}
          </T>
        </Tap>
      )}
      {page === 'lodge' && (
        <>
          {isLocal && (
            <Btn icon={<ScanLine size={21} color={pine} />} on={() => open('scanner')}>
              Simulate rock scan
            </Btn>
          )}
          {destinations.map(([p, title, desc, icon]) => (
            <LineItem key={p} on={() => open(p)}>
              <Pic size={45} source={icon} />
              <Name name={title} detail={desc} />
              <ChevronRight color={light} size={17} />
            </LineItem>
          ))}
          {isLocal && (
            <Btn tone="quiet" on={() => open('lab')}>
              Developer Playground
            </Btn>
          )}
        </>
      )}
      {page === 'scanner' && isLocal && (
        <>
          <Copy>
            Choose a sample identification. This preview uses no camera and never writes to your real
            collection.
          </Copy>
          <View
            style={{
              ...row,
              justifyContent: 'center',
              padding: 8,
              backgroundColor: '#0c2118',
              borderRadius: 17,
            }}
          >
            <Pic size={86} source={gemsArt[stone]} />
            <Name name={minerals[stone][0]} detail={minerals[stone][1]} />
          </View>
          <ScrollView horizontal contentContainerStyle={row}>
            {minerals.map(([name], i) => (
              <Tap
                key={name}
                label={name}
                on={() => pick(i)}
                style={{
                  width: 68,
                  height: 77,
                  borderRadius: 11,
                  borderWidth: 1.5,
                  borderColor: i === stone ? light : '#93a78a45',
                  backgroundColor: i === stone ? '#d4a02430' : '#12291f',
                }}
              >
                <Pic source={gemsArt[i]} size={43} />
                <T size={10}>{name}</T>
              </Tap>
            ))}
          </ScrollView>
          <View style={row}>
            {['On hike', 'Off trail'].map((v, i) => (
              <Btn
                key={v}
                small
                style={{ flex: 1 }}
                tone={active === (i === 0) ? 'gold' : 'quiet'}
                on={() => hiking(!i)}
              >
                {v}
              </Btn>
            ))}
          </View>
          <Kicker>DISCOVERY REGION</Kicker>
          {regionPicker}
          <LineItem on={() => queue(!offline)}>
            <Name
              name="Simulate offline"
              detail={offline ? 'Queue this scan until you sync it.' : 'Verify immediately in this demo.'}
            />
            <Kicker>{offline ? 'ON' : 'OFF'}</Kicker>
          </LineItem>
          <Btn on={() => scan()}>{offline ? 'Save to offline queue' : 'Save discovery'}</Btn>
          {pending.length > 0 && (
            <Btn tone="quiet" on={sync}>
              Sync {pending.length} queued
            </Btn>
          )}
          {j.exhibits.some((e) => e.index === stone && e.amount > 0) && (
            <Btn tone="quiet" small on={() => scan(true)}>
              Test duplicate photo
            </Btn>
          )}
        </>
      )}
      {page === 'specimen' && last && (
        <>
          <View style={{ ...center, gap: 7 }}>
            {bridge?.photo(last.id) ? (
              <Image
                source={{ uri: bridge.photo(last.id) }}
                style={{ height: 175, width: '100%', borderRadius: 14 }}
              />
            ) : (
              <Pic source={last.index >= 0 ? gemsArt[last.index] : items[0]} size={118} />
            )}
            <Heading>{last.rockName}</Heading>
            <Copy>
              {lands[last.region].name} • {new Date(last.at).toLocaleDateString()}
            </Copy>
            <Kicker>{last.eligibility === 'pending' ? 'WAITING FOR SYNC' : 'SAVED TO THE MUSEUM'}</Kicker>
          </View>
          <LineItem>
            <View style={{ gap: 6, flex: 1 }}>
              {last.amount > 0 ? (
                <>
                  <Heading size={20} c={light}>
                    +{last.amount} {last.stock == null ? minerals[last.index][0] : materials[last.stock]}
                  </Heading>
                  <Copy>
                    {last.amount - last.bonus}{' '}
                    {last.historical
                      ? 'historical'
                      : last.bonus
                        ? last.onHike
                          ? 'on-hike'
                          : 'off-trail'
                        : 'repeat discovery'}{' '}
                    materials
                    {last.bonus ? ' + ' + last.bonus + ' first discovery • +25 Geologist XP' : ''}
                  </Copy>
                </>
              ) : (
                <Copy>
                  {last.eligibility === 'pending'
                    ? 'Rewards are pending. Finish and sync your hike.'
                    : last.index < 0
                      ? 'No material match yet. Your discovery stays in the museum.'
                      : 'No additional payout for a duplicate or ineligible scan.'}
                </Copy>
              )}
            </View>
          </LineItem>
          {isLocal && last.eligibility === 'pending' && <Btn on={sync}>Sync queue</Btn>}
          <Btn on={() => open(last.stock != null ? 'bank' : 'forge')}>
            {last.stock != null ? 'View treasury' : 'Open forge'}
          </Btn>
          {isLocal && (
            <Btn tone="quiet" on={() => open('scanner')}>
              Another scan
            </Btn>
          )}
        </>
      )}
      {page === 'museum' && (
        <>
          <Image
            source={lodge}
            style={{ width: '100%', height: width < 500 ? 136 : 180, borderRadius: 13 }}
          />
          <Kicker>DIGITAL ROCK COLLECTION</Kicker>
          <Copy>
            {j.exhibits.length} observations • {j.geoXP / 25} rewarded types. Crafting spends only game
            materials.
          </Copy>
          {bridge && <Btn on={bridge.scanner}>Open rock scanner</Btn>}
          {isLocal && <Btn on={() => open('scanner')}>Simulate rock scan</Btn>}
          {isLocal && pending.length > 0 && (
            <Btn tone="quiet" on={sync}>
              Sync {pending.length} queued
            </Btn>
          )}
          <View style={wrap}>
            {['All', 'Crystals', 'Stone', 'Other'].map((t) => (
              <Btn key={t} small on={() => view(t)} tone={tab === t ? 'gold' : 'quiet'}>
                {t}
              </Btn>
            ))}
          </View>
          {j.exhibits
            .filter(
              (e) =>
                tab === 'All' ||
                tab ===
                  ([2, 3, 7, 8].includes(e.index)
                    ? 'Crystals'
                    : [0, 1, 6, 10, 11, 12, 13, 14].includes(e.index)
                      ? 'Stone'
                      : 'Other'),
            )
            .map((e) => (
              <LineItem key={e.id} on={() => preview(e)}>
                <Pic source={gemsArt[e.index] ?? items[0]} size={52} />
                <Name
                  name={e.rockName}
                  detail={
                    lands[e.region].name +
                    ' • ' +
                    (e.eligibility === 'pending' ? 'Pending' : new Date(e.at).toLocaleDateString())
                  }
                />
                <ChevronRight color={light} size={17} />
              </LineItem>
            ))}
          {!j.exhibits.length && <Copy>Your first saved find will appear here.</Copy>}
        </>
      )}
      {page === 'forge' && (
        <>
          <LineItem>
            <Pic source={ores[14]} size={65} />
            <Name
              name={j.wallKits + ' free wall sections'}
              detail="Craft a masonry kit, then choose Stone Wall under Build."
            />
          </LineItem>
          {isLocal && (
            <Btn small tone="quiet" on={() => open('scanner')}>
              Get materials • Demo scan
            </Btn>
          )}
          {j.wallKits > 0 && !busy && <Btn on={() => open('build')}>Build on the hill</Btn>}
          {recipes.map(([name, k, cost, desc], i) => {
            const done = uniqueCraft(i) && j.crafted.includes(i)
            return (
              <LineItem key={name}>
                <Pic source={gemsArt[k]} size={39} />
                <View style={{ flex: 1, gap: 4 }}>
                  <T face="Strong">{name}</T>
                  <Copy>{desc}</Copy>
                  <T c={light} size={12}>
                    {minerals[k][0]} {j.ore[k]} / {cost}
                  </T>
                </View>
                <Btn
                  small
                  disabled={done || j.ore[k] < cost}
                  on={() => {
                    if (craft(j, i, Date.now())) closeWith(name + ' crafted')
                  }}
                >
                  {done ? 'Made' : 'Craft'}
                </Btn>
              </LineItem>
            )
          })}
          {!j.wallKits && (
            <Btn disabled={busy} on={() => open('build')}>
              Build on the hill
            </Btn>
          )}
        </>
      )}
      {page === 'tree' && (
        <>
          <View style={{ ...center, gap: 7 }}>
            <Pic source={crew[stage < 2 ? 12 : stage < 5 ? 13 : stage < 7 ? 14 : 15]} size={162} />
            <Heading>{stages[stage]}</Heading>
            <T face="Mono">{j.miles.toFixed(1)} lifetime miles</T>
          </View>
          <Progress value={j.miles} max={nx || j.miles || 1} />
          <Copy>
            {nx ? 'Next growth at ' + nx + ' mi. ' : ''}The tree grows with hiking distance. Boosts and
            purchases never affect it.
          </Copy>
          <Kicker>YOUR MILEAGE GOAL</Kicker>
          <View style={wrap}>
            {[10, 50, 100, 250, 500, 1000].map((v) => (
              <Btn
                small
                tone={v === j.goal ? 'gold' : 'quiet'}
                key={v}
                on={() => {
                  j.goal = v
                  update()
                }}
              >
                {v} mi
              </Btn>
            ))}
          </View>
          <Progress max={j.goal} value={j.miles} />
          <Copy>{j.miles >= j.goal ? 'Goal reached!' : (j.goal - j.miles).toFixed(1) + ' miles to go'}</Copy>
          <Btn on={() => open('hike')}>Trail activity</Btn>
        </>
      )}
      {page === 'outfitter' && (
        <>
          <View
            style={{
              ...row,
              justifyContent: 'space-evenly',
              paddingVertical: 10,
              backgroundColor: '#0b231b',
              borderRadius: 16,
            }}
          >
            <Pic source={crew[j.commander]} size={113} />
            <Pic source={crew[4 + j.pet]} size={91} />
          </View>
          <Kicker>COMMANDER • {commanders[j.commander].toUpperCase()}</Kicker>
          {[0, 1].map((group) => (
            <React.Fragment key={group}>
              {group === 1 && <Kicker>COMPANION • {companions[j.pet].toUpperCase()}</Kicker>}
              <View style={row}>
                {(group ? companions : commanders).map((name, i) => (
                  <Tap
                    key={i}
                    label={name}
                    on={() => {
                      if (group) {
                        j.pet = i
                        setAlias('')
                      } else j.commander = i
                      update()
                    }}
                    style={{
                      flex: 1,
                      borderWidth: 1,
                      borderColor: (group ? j.pet : j.commander) === i ? light : '#789575',
                      borderRadius: 12,
                      padding: 5,
                    }}
                  >
                    <Pic size={48} source={crew[group * 4 + i]} />
                  </Tap>
                ))}
              </View>
            </React.Fragment>
          ))}
          <Copy>
            {j.petNames[j.pet]} the {companions[j.pet].toLowerCase()} walks with you in the settlement.
          </Copy>
          <View style={row}>
            <TextInput
              maxLength={18}
              value={alias}
              style={{ ...input, flex: 1 }}
              placeholder={j.petNames[j.pet]}
              placeholderTextColor={soft}
              onChangeText={setAlias}
            />
            <Btn
              small
              disabled={!alias.trim()}
              on={() => {
                j.petNames[j.pet] = alias.trim()
                setAlias('')
                update()
              }}
            >
              Rename
            </Btn>
          </View>
          <Kicker>ROOF FINISH</Kicker>
          <View style={wrap}>
            {colors.map((c, i) => (
              <Tap
                key={i}
                on={() => {
                  if (i > 1 && !j.owned.includes(c + ' dye')) return open('market')
                  s.home.roof = j.roof = i
                  update()
                }}
                style={{
                  backgroundColor: roofs[i],
                  padding: 10,
                  borderRadius: 11,
                  borderColor: j.roof === i ? light : 'transparent',
                  borderWidth: 1,
                }}
              >
                <T size={12}>
                  {c}
                  {i > 1 && !j.owned.includes(c + ' dye') ? ' • Shop' : ''}
                </T>
              </Tap>
            ))}
          </View>
        </>
      )}
      {page === 'tasks' && (
        <>
          <LineItem>
            <Pic source={items[8]} size={63} />
            <Name
              name={Math.min(3, j.tasks.length) + ' of 3 • Daily chest'}
              detail="Complete any three today for 50 Trail Gold. Resets at midnight UTC."
            />
          </LineItem>
          <Btn
            disabled={j.claimed || j.tasks.length < 3}
            on={() => {
              if (chest(j, Date.now())) closeWith('+50 Trail Gold')
            }}
          >
            {j.claimed ? 'Claimed today' : 'Open daily chest'}
          </Btn>
          {(Object.keys(quests) as Quest[]).map((k) => (
            <LineItem key={k}>
              <Name
                name={quests[k][0]}
                detail={'+' + quests[k][1] * (j.xpUntil > now ? 2 : 1) + ' Stronghold XP'}
              />
              {j.tasks.includes(k) ? (
                <Check color={light} />
              ) : (
                <T c={soft} size={12}>
                  Open
                </T>
              )}
            </LineItem>
          ))}
          <Btn tone="quiet" on={() => open('pass')}>
            View achievements
          </Btn>
        </>
      )}
      {page === 'pass' && (
        <>
          {(
            [
              ['Explorer', j.explorerXP, 1000],
              ['Stronghold', j.gameXP, 500],
              ['Geologist', j.geoXP, 100],
            ] as const
          ).map(([name, xp, max]) => (
            <View key={name} style={{ gap: 7 }}>
              <View style={row}>
                <T face="Strong" style={{ flex: 1 }}>
                  {name} · Level {1 + Math.floor(xp / max)}
                </T>
                <T face="Mono" c={light}>
                  {xp} XP
                </T>
              </View>
              <Progress value={xp % max} max={max} />
            </View>
          ))}
          <Kicker>REGIONAL PASSPORT</Kicker>
          {regions.map((r) => (
            <View style={row} key={r}>
              <MapPin color={j.visits.includes(r) ? light : soft} size={15} />
              <T c={j.visits.includes(r) ? light : soft}>
                {lands[r].name} {j.visits.includes(r) ? '✓' : ''}
              </T>
            </View>
          ))}
          <Kicker>ACHIEVEMENT PATCHES</Kicker>
          {patchList(s).map(([name, ok, detail]) => (
            <LineItem key={name}>
              {ok ? <Pic source={items[11]} size={34} /> : <Shield color={soft} />}
              <Name name={name} detail={detail} />
              {ok && <Check size={18} color={light} />}
            </LineItem>
          ))}
          <Kicker>RECENT MILESTONES</Kicker>
          {j.history.slice(0, 30).map((r, i) => (
            <Copy key={i}>
              {new Date(r.at).toLocaleDateString()} • {r.label}
            </Copy>
          ))}
        </>
      )}
      {page === 'market' && (
        <>
          <LineItem>
            <Pic size={51} source={ores[10]} />
            <Name
              name={j.gold + ' Trail Gold'}
              detail="Test currency only. No payment or subscription will be charged."
            />
          </LineItem>
          {products.map(([name, cost, desc], i) => (
            <LineItem
              key={name}
              active={choice === i}
              on={() => {
                choose(i)
                selectPack(null)
              }}
            >
              <Pic source={[ores[11], ores[2], ores[3], items[1]][i]} />
              <Name name={name} detail={desc} />
              <T face="Strong" c={light}>
                {j.owned.includes(name) ? 'Owned' : cost + ' G'}
              </T>
            </LineItem>
          ))}
          {choice != null ? (
            <>
              <Copy>
                {j.gold >= products[choice][1]
                  ? j.gold - products[choice][1] + ' Trail Gold after purchase'
                  : products[choice][1] - j.gold + ' more Trail Gold needed'}
              </Copy>
              <Btn
                disabled={j.owned.includes(products[choice][0]) || j.gold < products[choice][1]}
                on={() => {
                  tick(s, Date.now())
                  if (buy(j, choice, 'local-' + now + '-' + j.receipts.length, Date.now())) {
                    s.home.roof = j.roof
                    choose(null)
                    closeWith('Demo purchase complete')
                  }
                }}
              >
                Spend {products[choice][1]} Gold • {products[choice][0]}
              </Btn>
            </>
          ) : (
            <Copy>Choose an item to preview its price. Earn more gold through quests and crafting.</Copy>
          )}
          {j.boosts > 0 && (
            <Btn
              on={() => {
                activate(j, Date.now())
                update()
              }}
            >
              Activate double XP ({j.boosts})
            </Btn>
          )}
          {j.xpUntil > now && <Copy>Double Stronghold XP • {timer(j.xpUntil)} remaining</Copy>}
          {j.harvestUntil > now && <Copy>Double harvest • {timer(j.harvestUntil)} remaining</Copy>}
          <Btn tone="quiet" on={() => open('tasks')}>
            Earn Trail Gold
          </Btn>
          {isLocal && (
            <>
              <Kicker>TRAIL GOLD PACKS • SIMULATION</Kicker>
              <Copy>Choose a test pack to preview the price. No money will be spent.</Copy>
              <View style={wrap}>
                {goldPacks.map(([qty, price], i) => (
                  <Btn
                    key={qty}
                    small
                    tone={pack === i ? 'gold' : 'quiet'}
                    on={() => {
                      choose(null)
                      selectPack(i)
                    }}
                  >
                    {qty} G · {price}
                  </Btn>
                ))}
              </View>
              {pack != null && (
                <>
                  <Copy>
                    Demo only • {j.gold} → {j.gold + goldPacks[pack][0]} Trail Gold
                  </Copy>
                  <Btn
                    on={() => {
                      if (demoGold(j, pack, 'demo-gold-' + now + '-' + j.receipts.length, Date.now())) {
                        selectPack(null)
                        closeWith('Test pack credited')
                      }
                    }}
                  >
                    Simulate pack • No charge
                  </Btn>
                </>
              )}
            </>
          )}
        </>
      )}
      {page === 'display' && (
        <>
          <Kicker>PLAY STYLE</Kicker>
          <Copy>
            Adventure protects your stores. Conquest allows incoming raids, with a 15% loss cap on uncollected
            stock and a 12-hour shield.
          </Copy>
          <View style={row}>
            {(['Adventure', 'Conquest'] as const).map((mode) => (
              <Btn
                key={mode}
                small
                tone={j.mode === mode ? 'gold' : 'quiet'}
                on={() => {
                  j.mode = mode
                  s.home.conquest = mode === 'Conquest'
                  if (s.home.conquest && !s.raidDue) s.raidDue = Date.now() + 90000
                  update()
                }}
              >
                {mode}
              </Btn>
            ))}
          </View>
          <Kicker>LIGHTING</Kicker>
          <View style={wrap}>
            {(['Automatic', 'Day', 'Sunset', 'Night'] as Light[]).map((v) => (
              <Btn
                small
                key={v}
                tone={j.light === v ? 'gold' : 'quiet'}
                on={() => {
                  j.light = v
                  update()
                }}
              >
                {v}
              </Btn>
            ))}
          </View>
          <LineItem
            on={() => {
              j.efficient = !j.efficient
              update()
            }}
          >
            <Name name="Battery saver" detail="Use illustrated terrain and fewer frames." />
            <T>{j.efficient ? 'On' : 'Off'}</T>
          </LineItem>
          <LineItem
            on={() => {
              j.reduceMotion = !j.reduceMotion
              update()
            }}
          >
            <Name
              name="Reduce motion"
              detail="Pause village and weather effects. Battles and timers keep running."
            />
            <T>{j.reduceMotion ? 'On' : 'System'}</T>
          </LineItem>
          <Btn tone="quiet" on={() => open('weather')}>
            Weather
          </Btn>
          <Kicker>LAYOUT SNAPSHOT</Kicker>
          <Copy>Save one set of positions. New buildings stay where they are when you restore.</Copy>
          <View style={row}>
            <Btn
              small
              on={() => {
                j.layout = s.home.buildings.map(({ id, x, y }) => ({ id, x, y }))
                closeWith('Layout saved')
              }}
            >
              Save layout
            </Btn>
            <Btn
              small
              disabled={!j.layout.length || busy}
              on={() => (retrace(s) ? closeWith('Layout restored') : note('Clear overlapping tiles first'))}
            >
              Restore
            </Btn>
          </View>
        </>
      )}
      {page === 'lab' && isLocal && (
        <>
          <Copy>
            These controls change only this local demo save. No live inventory or payment services are
            connected.
          </Copy>
          <Kicker>REGION & TERRAIN</Kicker>
          {regionPicker}
          <Btn
            tone="quiet"
            on={() => {
              s.home.region = region
              s.home.weather = { ...lands[region].weather }
              s.home.roof = j.roof = region === 'ohio_appalachia' || region === 'desert_sw' ? 1 : 0
              update()
              close()
            }}
          >
            Preview {lands[region].name}
          </Btn>
          <Btn on={() => open('scanner')}>Simulate rock scan</Btn>
          <View style={wrap}>
            {[4, 50, 500].map((v) => (
              <Btn
                small
                key={v}
                on={() => {
                  trail(s, { id: 'demo-' + Date.now(), region, type: 'hike', miles: v }, Date.now())
                  closeWith('+' + v + ' demo miles')
                }}
              >
                +{v} mi
              </Btn>
            ))}
          </View>
          <Btn
            tone="quiet"
            on={() => {
              s.bank = s.bank.map((n) => n + 500)
              j.ore = j.ore.map((n) => n + 250)
              j.gold += 500
              closeWith('Test supplies and gold added')
            }}
          >
            Grant test supplies
          </Btn>
          <Btn
            tone="quiet"
            disabled={busy || keepLevel(s.home) >= 5}
            on={() => unlock(keepLevel(s.home) + 1)}
          >
            Expand one Keep level
          </Btn>
          <Btn tone="quiet" on={() => open('display')}>
            Lighting, mode & layouts
          </Btn>
          <Btn tone="quiet" on={() => open('market')}>
            Try store
          </Btn>
          <Btn tone="raid" disabled={busy} on={raid}>
            Challenge the guardian
          </Btn>
          <Btn tone="quiet" on={() => open('reset')}>
            Reset local game
          </Btn>
        </>
      )}
    </Sheet>
  )
}
