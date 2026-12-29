import { useState, useRef, useEffect } from 'react'
import { View, ScrollView } from 'react-native'
import { useSafeAreaInsets, useSafeAreaFrame } from 'react-native-safe-area-context'
import { Flag, Pause, Play, ArrowLeft, Clock } from 'lucide-react-native'
import { Fort, Tile, short, lands } from './catalog'
import { Battle, record, ring, loanedPatrol, invasion, HZ, secondWaveAt, counterattackAt } from './battle'
import { Save, Report } from './game'
import { items, units } from './art'
import {
  T,
  Kicker,
  Tap,
  Round,
  Btn,
  Pic,
  Sheet,
  Card,
  Fade,
  Stars,
  Heading,
  Climate,
  cream,
  pine,
  dark,
  light,
  row,
  fill,
  shadow,
  prefs,
} from './ui'
import Board from './Board'
import { pulse } from './device'
export type Mission = { fort: Fort; defense?: boolean; replay?: Report; scouting?: boolean }
export function Raid({
  mission,
  s,
  done,
  exit,
  launch,
  train,
}: {
  mission: Mission
  s: Save
  done: (b: Battle) => void
  exit: () => void
  launch: () => void
  train: () => void
}) {
  const { width: w, height: h } = useSafeAreaFrame(),
    inset = useSafeAreaInsets()
  const { fort, replay, scouting } = mission
  const small = h < 600,
    wide = w > 740
  const [battle] = useState(() => {
    if (replay) return new Battle(replay.log)
    const seed = Date.now() >>> 0
    if (mission.defense) return new Battle(invasion(fort, seed, s.campaign.retries > 0))
    const log = record(fort, seed)
    if (log.encounter) log.assist = s.campaign.retries > 0
    return new Battle(log)
  })
  const outpost = battle.log.encounter === 'outpost',
    defending = battle.defending
  const [patrol] = useState(() => (outpost ? loanedPatrol : s.army.slice()))
  const [selected, select] = useState(Math.max(0, outpost ? 1 : patrol.findIndex((n) => n > 0)))
  const [speed, setSpeed] = useState(1),
    [paused, pause] = useState(false),
    [started, begin] = useState(!!replay || defending)
  const [surrender, confirm] = useState(false),
    [ended, end] = useState(false)
  const [tip, message] = useState(''),
    [, repaint] = useState(0)
  const force = () => repaint((v) => v + 1)
  const timer = useRef<any>(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  function notify(text: string) {
    message(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => message(''), 1650)
  }
  const b = battle,
    army = patrol.slice()
  let champs = 0
  if (!defending)
    b.log.drops.forEach((d) => {
      army[d.unitType]--
      if (d.unitType >= 5) champs++
    })
  const used = (k: string) => b.log.abilities.some((e) => e.kind === k)
  function activate(k: 'horn' | 'barrage', x = 5, y = 5) {
    if (used(k) || b.over) return
    b.log.abilities.push({ tick: b.tick, kind: k, gridX: x, gridY: y })
    begin(true)
    if (!prefs.muted) pulse(true)
    force()
  }
  function tap(p: Tile) {
    if (replay || scouting || b.over || surrender) return
    if (outpost && !started) {
      if (ring(p, b.size)) approach(p.x >= b.size / 2)
      return
    }
    if (selected === -1) {
      if (Math.min(p.x, p.y, b.size - 1 - p.x, b.size - 1 - p.y) < 0)
        return notify('Target a tile inside the hilltop.')
      if (
        defending &&
        !b.actors.some((a) => !a.guard && a.life > 0 && Math.hypot(p.x - a.x, p.y - a.y) <= 2.12)
      )
        return notify('Aim closer to a red marker.')
      message('')
      activate('barrage', p.x, p.y)
      select(
        Math.max(
          0,
          army.findIndex((v) => v > 0),
        ),
      )
      return
    }
    if (defending) return notify('Select Volley, then tap the raiders.')
    if (!ring(p, b.size)) {
      const target = b.blocks.find((t) => t.x === p.x && t.y === p.y && t.life > 0)
      if (started && target) {
        ;(b.log.orders ??= []).push({ tick: b.tick, target: target.id })
        return notify('Target marked. Nearby guards fight back.')
      }
      return notify('Tap the gold edge to deploy.')
    }
    if (army[selected] < 1) return notify('Choose another unit.')
    if (selected >= 5 && champs >= 2) return notify('Two champions per raid.')
    if (!prefs.muted) pulse()
    begin(true)
    message('')
    b.log.drops.push({ tick: b.tick, unitType: selected, gridX: p.x, gridY: p.y })
    if (army[selected] === 1 || (selected >= 5 && champs === 1)) {
      const j = army.findIndex(
        (v, i) => v > 0 && i !== selected && (i < 5 || champs + (selected >= 5 ? 1 : 0) < 2),
      )
      if (j >= 0) select(j)
    }
    force()
  }
  const [flank, setFlank] = useState(0)
  function approach(east: boolean) {
    if (b.tick || b.log.drops.length || replay || !outpost) return
    const x = east ? b.size - 1 : 0
    setFlank(x)
    for (const [i, type] of (east ? [2, 1] : [1, 1]).entries()) {
      b.log.drops.push({ tick: 0, unitType: type, gridX: x, gridY: 5 + i })
    }
    select(0)
    begin(true)
  }
  const second = b.tick >= secondWaveAt
  const raiders = b.actors.filter((a) => !a.guard && a.life > 0)
  const ram = raiders.find((a) => a.type === 2)
  const waveAlert = defending ? second : outpost && b.tick >= counterattackAt
  useEffect(() => {
    if (waveAlert && !replay && !prefs.muted) pulse(true)
  }, [waveAlert, replay])
  function guidance() {
    if (defending) {
      if (selected === -1) return 'Aim at a red marker to fire a volley'
      if (!second)
        return 'Second wave in ' + Math.ceil((secondWaveAt - b.tick) / HZ) + 's  •  Hold the river pass'
      if (!used('horn')) return 'Second wave! Call your reserves now.'
      if (ram && !used('barrage')) return 'Use Volley to stop the ram!'
      return 'Hold the line! Protect the Keep.'
    }
    if (!outpost || !started || selected === -1) return
    if (b.tick > 0 && !raiders.length && army.some(Boolean))
      return 'Your patrol needs help. Send ' + short[selected] + '.'
    if (b.tick < counterattackAt) {
      if (army[0] === 5) return 'Send Rangers behind your Axemen.'
      return 'Reserves in ' + Math.ceil((counterattackAt - b.tick) / HZ) + 's  •  Tap a gold edge to deploy'
    }
    if (b.tick < counterattackAt + HZ * 3 && b.guardsLeft)
      return used('horn') ? 'Bandit reinforcements!' : 'Reinforcements! Rally your patrol.'
    if (!b.keep.life) return 'Defeat the remaining guards'
    return b.focus === b.keep.id
      ? 'Keep targeted  •  Send reinforcements'
      : 'Tap the Keep to focus your squad.'
  }
  const title =
    tip ||
    guidance() ||
    (selected === -1
      ? 'Tap a target for Boulder Barrage'
      : !started
        ? 'Deploy on the gold perimeter to start'
        : b.rally > b.tick
          ? 'Rally Horn active  ·  +25% speed'
          : 'Tap gold tiles to deploy')
  const complete = () => {
    if (replay) end(true)
    else done(b)
  }
  const bottom = scouting
    ? 119
    : replay
      ? 87
      : defending
        ? 128
        : outpost
          ? small
            ? 160
            : 193
          : small
            ? 113
            : 158
  const cards = patrol.map((_, i) => i).filter((i) => patrol[i])
  const size = small ? 54 : wide ? 78 : Math.max(51, Math.min(64, Math.floor((w - 57) / 6)))
  return (
    <View style={fill}>
      <Board
        efficient={s.journal.efficient}
        reduceMotion={s.journal.reduceMotion}
        fort={fort}
        top={inset.top + (small ? 48 : 88)}
        bottom={bottom + inset.bottom}
        battle={scouting ? undefined : b}
        speed={paused || !started || surrender ? 0 : speed}
        onUpdate={force}
        onFinish={complete}
        aim={selected === -1}
        onTap={tap}
      />
      <Fade colors={['#092418df', '#14291b00']} style={{ height: 155, bottom: undefined }} />
      <Fade colors={['#0e211700', '#0e241cec']} style={{ height: bottom + 60, top: undefined }} />
      <View
        style={{
          position: 'absolute',
          top: inset.top + 10,
          left: 12,
          right: 12,
          ...row,
          justifyContent: 'space-between',
        }}
      >
        <Round
          label={replay || scouting ? 'Back' : defending ? 'Leave defense' : 'End raid'}
          size={40}
          on={() => (replay || scouting || !started ? exit() : confirm(true))}
        >
          {replay || scouting ? <ArrowLeft color={cream} size={19} /> : <Flag color={cream} size={19} />}
        </Round>
        <View style={{ flex: 1 }}>
          <Kicker size={9}>
            {replay
              ? 'REPLAY'
              : defending
                ? second
                  ? 'WAVE 2 / 2'
                  : 'WAVE 1 / 2'
                : outpost
                  ? 'STOLEN SUPPLIES'
                  : scouting
                    ? 'SCOUTING'
                    : lands[fort.region].name.toUpperCase()}
          </Kicker>
          <T face="Display" size={wide ? 25 : 17} style={shadow} lines={1}>
            {defending ? 'River pass' : fort.name}
          </T>
        </View>
        {!scouting ? (
          <>
            <View style={{ ...row, gap: 5, padding: 10, borderRadius: 20, backgroundColor: pine }}>
              <Clock size={16} color={light} />
              <T face="Mono" size={16}>
                {Math.floor(b.seconds / 60)}:{String(b.seconds % 60).padStart(2, '0')}
              </T>
            </View>
            <View style={{ alignItems: 'center', gap: 2 }}>
              {defending || outpost ? <Kicker size={9}>KEEP</Kicker> : <Stars n={b.stars} size={17} />}
              <T face="Mono" size={16} c={defending && b.keep.life < b.keep.max / 2 ? '#ffb07f' : cream}>
                {defending || outpost ? Math.ceil((100 * b.keep.life) / b.keep.max) : b.percent}%
              </T>
            </View>
          </>
        ) : (
          <Climate weather={fort.weather} />
        )}
      </View>
      <View
        style={{
          alignItems: 'center',
          gap: 7,
          position: 'absolute',
          bottom: inset.bottom + (small ? 5 : 14),
          left: 0,
          right: 0,
        }}
      >
        {scouting ? (
          <Card style={{ ...row, width: '94%', maxWidth: 490 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Heading size={19}>{fort.buildings.length} buildings</Heading>
              <T size={12}>{fort.guards.length} crew defenders</T>
            </View>
            <Btn tone="raid" on={s.army.some(Boolean) ? launch : train}>
              {s.army.some(Boolean) ? 'Raid now' : 'Train units'}
            </Btn>
          </Card>
        ) : replay ? (
          <Card style={{ ...row, padding: 10 }}>
            <Round size={38} on={() => pause(!paused)} label="Pause replay" disabled={ended}>
              {paused ? <Play color={cream} size={18} /> : <Pause color={cream} size={18} />}
            </Round>
            <Btn small tone="quiet" on={() => setSpeed(speed === 1 ? 2 : 1)}>
              {speed}×
            </Btn>
            <T>{ended ? 'Replay complete' : 'Watching raid'}</T>
            <Btn small on={exit}>
              Done
            </Btn>
          </Card>
        ) : defending ? (
          <Card style={{ width: '95%', maxWidth: 480, padding: 12, gap: 9 }}>
            <T face="Strong" c={light} size={13} align="center">
              {title}
            </T>
            <View style={row}>
              <Btn
                small
                style={{ flex: 1 }}
                disabled={used('horn')}
                on={() => {
                  activate('horn', b.keep.x, b.keep.y)
                  select(0)
                }}
              >
                Call reserves
              </Btn>
              <Btn
                small
                style={{ flex: 1 }}
                tone="raid"
                disabled={used('barrage') || (!raiders.length && selected !== -1)}
                on={() => {
                  message('')
                  select(selected === -1 ? 0 : -1)
                }}
              >
                {selected === -1 ? 'Cancel aim' : 'Volley'}
              </Btn>
            </View>
            {selected === -1 && ram ? (
              <Btn small tone="quiet" on={() => tap({ x: Math.round(ram.x), y: Math.round(ram.y) })}>
                Fire at ram
              </Btn>
            ) : (
              <T size={11} align="center">
                {b.guardsLeft} guards · Hold your Keep until time runs out
              </T>
            )}
          </Card>
        ) : outpost && !started ? (
          <Card style={{ width: '95%', maxWidth: 460, gap: 9, padding: 12 }}>
            <Kicker size={9}>RANGER ROWAN / CHOOSE YOUR APPROACH</Kicker>
            <T size={13} style={{ lineHeight: 18 }}>
              Destroy the Keep and defeat its guards. Sneak around the walls with two Axemen or bring a Ram to
              the east gate.
            </T>
            <View style={row}>
              <Btn small style={{ flex: 1 }} on={() => approach(false)}>
                West path
              </Btn>
              <Btn tone="raid" small style={{ flex: 1 }} on={() => approach(true)}>
                East gate
              </Btn>
            </View>
          </Card>
        ) : (
          <>
            <View
              style={{
                paddingVertical: 6,
                paddingHorizontal: 12,
                borderRadius: 21,
                backgroundColor: '#102c21ed',
              }}
            >
              <T size={small ? 11 : 13} c={light}>
                {title}
              </T>
            </View>
            {outpost && (
              <View style={{ ...row, paddingHorizontal: 10 }}>
                {selected !== -1 && army[selected] > 0 && (
                  <Btn small on={() => tap({ x: flank, y: 5 + (b.log.drops.length % 2) })}>
                    {'Send ' + short[selected]}
                  </Btn>
                )}
                <Btn
                  small
                  tone="quiet"
                  style={{ backgroundColor: pine }}
                  disabled={!b.keep.life || selected === -1}
                  on={() => tap(b.keep)}
                >
                  Target Keep
                </Btn>
              </View>
            )}
            <ScrollView
              horizontal
              style={{
                maxWidth: w,
                backgroundColor: pine,
                borderRadius: 19,
                borderWidth: 1,
                borderColor: '#c5ac6c',
              }}
              contentContainerStyle={{
                ...row,
                padding: small ? 5 : 9,
                gap: 6,
                justifyContent: 'flex-start',
              }}
              showsHorizontalScrollIndicator={false}
            >
              {cards.map((i) => (
                <Tap
                  key={i}
                  label={short[i]}
                  on={() => {
                    select(i)
                    message('')
                  }}
                  disabled={!army[i] || (i >= 5 && champs >= 2)}
                  style={{
                    gap: 1,
                    width: size,
                    height: size + 14,
                    borderWidth: 1.6,
                    borderColor: selected === i ? light : '#7895815e',
                    borderRadius: 11,
                    backgroundColor: selected === i ? '#807039' : '#294536',
                  }}
                >
                  <Pic source={units[i]} size={size * 0.77} />
                  <T face="Strong" size={10}>
                    {short[i]}
                  </T>
                  <View
                    style={{
                      position: 'absolute',
                      right: 1,
                      top: 1,
                      backgroundColor: dark,
                      borderRadius: 9,
                      paddingHorizontal: 4,
                      paddingVertical: 1,
                    }}
                  >
                    <T size={12} face="Mono">
                      ×{army[i]}
                    </T>
                  </View>
                </Tap>
              ))}
              <View style={{ height: size, width: 1, backgroundColor: '#e4ce9155' }} />
              {[14, 15].map((n, j) => (
                <Tap
                  key={n}
                  label={j ? 'Boulder Barrage' : 'Rally Horn'}
                  disabled={used(j ? 'barrage' : 'horn')}
                  on={() => (j ? select(-1) : activate('horn'))}
                  style={{
                    width: size * 0.94,
                    height: size + 14,
                    borderWidth: 1.4,
                    borderColor: j && selected === -1 ? light : '#bc8957',
                    backgroundColor: '#563d27',
                    borderRadius: 11,
                  }}
                >
                  <Pic source={items[n]} size={size * 0.75} />
                  <T face="Strong" size={10}>
                    {j ? 'Barrage' : 'Rally'}
                  </T>
                </Tap>
              ))}
            </ScrollView>
          </>
        )}
      </View>
      {surrender && (
        <Sheet title={defending ? 'Leave the pass?' : 'End the raid?'} on={() => confirm(false)}>
          <T>
            {b.log.encounter
              ? 'Keep all your troops and supplies. Retry this mission for free.'
              : 'Bank the loot earned so far. Deployed troops will leave your squad.'}
          </T>
          <Btn
            tone="raid"
            on={() => {
              b.log.endTick = b.tick
              done(b)
            }}
          >
            {defending ? 'Leave defense' : 'End raid'}
          </Btn>
          <Btn tone="quiet" on={() => confirm(false)}>
            Keep fighting
          </Btn>
        </Sheet>
      )}
    </View>
  )
}
