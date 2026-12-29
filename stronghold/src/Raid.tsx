import { useState, useRef } from 'react'
import { View, ScrollView } from 'react-native'
import { useSafeAreaInsets, useSafeAreaFrame } from 'react-native-safe-area-context'
import { Flag, Pause, Play, ArrowLeft, Clock } from 'lucide-react-native'
import { Fort, Tile, short, lands } from './catalog'
import { Battle, record, ring } from './battle'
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
export type Mission = { fort: Fort; replay?: Report; scouting?: boolean }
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
  const [battle] = useState(() => new Battle(replay?.log || record(fort, Date.now() >>> 0)))
  const [selected, select] = useState(
    Math.max(
      0,
      s.army.findIndex((n) => n > 0),
    ),
  )
  const [speed, setSpeed] = useState(1),
    [paused, pause] = useState(false),
    [started, begin] = useState(!!replay)
  const [surrender, confirm] = useState(false),
    [ended, end] = useState(false)
  const [tip, message] = useState(''),
    [, repaint] = useState(0)
  const force = () => repaint((v) => v + 1)
  const timer = useRef<any>(0)
  function notify(text: string) {
    message(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => message(''), 1650)
  }
  const b = battle,
    army = s.army.slice()
  let champs = 0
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
    if (selected === -1) {
      if (Math.min(p.x, p.y, b.size - 1 - p.x, b.size - 1 - p.y) < 0)
        return notify('Target a tile inside the hilltop.')
      activate('barrage', p.x, p.y)
      select(
        Math.max(
          0,
          army.findIndex((v) => v > 0),
        ),
      )
      return
    }
    if (!ring(p, b.size)) return notify('Tap a gold tile on the outer edge.')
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
  const title =
    tip ||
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
  const bottom = scouting ? 119 : replay ? 87 : small ? 113 : 158
  const cards = s.army.map((_, i) => i).filter((i) => s.army[i])
  const size = small ? 54 : wide ? 78 : Math.max(51, Math.min(64, Math.floor((w - 57) / 6)))
  return (
    <View style={fill}>
      <Board
        efficient={s.journal.efficient}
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
          label={replay || scouting ? 'Back' : 'End raid'}
          size={40}
          on={() => (replay || scouting || !started ? exit() : confirm(true))}
        >
          {replay || scouting ? <ArrowLeft color={cream} size={19} /> : <Flag color={cream} size={19} />}
        </Round>
        <View style={{ flex: 1 }}>
          <Kicker size={9}>
            {replay ? 'REPLAY' : scouting ? 'SCOUTING' : lands[fort.region].name.toUpperCase()}
          </Kicker>
          <T face="Display" size={wide ? 25 : 17} style={shadow} lines={1}>
            {fort.name}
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
              <Stars n={b.stars} size={17} />
              <T face="Mono" size={16} style={shadow}>
                {b.percent}%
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
        <Sheet title="End the raid?" on={() => confirm(false)}>
          <T>Bank the loot earned so far. Deployed troops will leave your squad.</T>
          <Btn
            tone="raid"
            on={() => {
              b.log.endTick = b.tick
              done(b)
            }}
          >
            End raid
          </Btn>
          <Btn tone="quiet" on={() => confirm(false)}>
            Keep fighting
          </Btn>
        </Sheet>
      )}
    </View>
  )
}
