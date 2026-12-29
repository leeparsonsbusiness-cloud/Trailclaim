import { View } from 'react-native'
import { useSafeAreaInsets, useSafeAreaFrame } from 'react-native-safe-area-context'
import {
  Settings,
  Map as WorldIcon,
  Hammer,
  ScrollText,
  ScanLine,
  Users,
  Shield,
  X,
  Footprints,
  Tent,
} from 'lucide-react-native'
import { Save, price } from './game'
import { chapter, countWalls } from './campaign'
import { Orders } from './CampaignUI'
import { Building, Tile, primary, lands, structures, keepLevel, free, materials } from './catalog'
import type { Page } from './Lodge'
import { sprite, items, crew, ores } from './art'
import {
  T,
  Kicker,
  Tap,
  Round,
  Btn,
  Pic,
  Card,
  Fade,
  Heading,
  Climate,
  cream,
  pine,
  light,
  soft,
  fire,
  row,
  fill,
  shade,
} from './ui'
import { Placement } from './scene'
import Board from './Board'
export type Panel =
  | Page
  | 'homecoming'
  | 'campaign'
  | 'settings'
  | 'bank'
  | 'build'
  | 'inspect'
  | 'model'
  | 'infuse'
  | 'train'
  | 'trade'
  | 'crew'
  | 'log'
  | 'scout'
  | 'result'
  | 'weather'
  | 'starter'
  | 'reset'
  | 'hike'
  | 'caravan'
  | 'help'
  | 'donate'
  | 'chest'
  | 'buildings'
  | 'edit'
  | 'none'
export type HubProps = {
  paused: boolean
  testing: boolean
  s: Save
  open: (p: Panel) => void
  world: () => void
  raid: () => void
  toggle: () => void
  inspect: (b: Building) => void
  collect: (i: number) => void
  place?: Placement
  position: (t: Tile) => void
  commit: () => void
  cancel: () => void
  now: number
}
export default function Hub({
  paused,
  testing,
  s,
  open,
  world,
  raid,
  toggle,
  inspect,
  collect,
  place,
  position,
  commit,
  cancel,
  now,
}: HubProps) {
  const { width: w, height: h } = useSafeAreaFrame(),
    inset = useSafeAreaInsets()
  const wide = w >= 760,
    small = h < 580
  const reg = s.home.region,
    idx = primary(reg),
    lv = keepLevel(s.home),
    guide = s.tutorial
  const goal = chapter(s).current

  const quote =
    place && !place.id && !guide
      ? place.kind === 'wall' && s.journal.wallKits > 0
        ? 'Masonry kit · 1 free section'
        : price(s, place.kind)
            .map(([id, qty]) => qty + ' ' + materials[id])
            .join('  ·  ')
      : ''
  const valid = place && free(s.home, place.tile, place.id)
  const top = inset.top + (small ? 48 : wide ? 95 : 115),
    bottom =
      inset.bottom + (guide || place ? (small ? 110 : 162) : small ? 128 : s.campaign.compact ? 144 : 168)
  const onTap = (t: Tile, b?: Building) => {
    if (place) {
      if (Math.min(t.x, t.y, (s.home.size || 12) - 1 - t.x, (s.home.size || 12) - 1 - t.y) >= 0) position(t)
      return
    }
    if (guide) {
      if (guide === 2 && b?.kind === 'quarry') collect(0)
      return
    }
    if (!b) return
    inspect(b)
  }
  const iconSize = wide ? 27 : 22
  const nav = [
    { Icon: Hammer, name: 'Build', on: () => open('build') },
    { Icon: Tent, name: 'Squad', on: () => open('train') },
    { Icon: WorldIcon, name: 'World map', on: world },
    { Icon: ScrollText, name: 'Quests', on: () => open('tasks') },
    { Icon: Users, name: 'Lodge', on: () => open('lodge') },
  ]

  return (
    <View style={fill}>
      <Board
        paused={paused}
        onTree={() => open('tree')}
        onCollect={collect}
        fort={s.home}
        journal={s.journal}
        pending={s.pending}
        guide={guide}
        placing={place}
        speed={1}
        onUpdate={() => {}}
        onFinish={() => {}}
        onTap={onTap}
        top={top}
        bottom={bottom}
      />
      <Fade colors={['#081f19bf', '#0e241c00']} style={{ height: top + 75, bottom: undefined }} />
      <Fade colors={['#0e241c00', '#081f19c9']} style={{ height: bottom + 56, top: undefined }} />
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: inset.top + (small ? 5 : 15),
          left: wide ? 22 : 10,
          right: wide ? 22 : 10,
          gap: 8,
        }}
      >
        <View style={{ ...row, justifyContent: 'space-between', gap: 6 }}>
          <Tap
            on={() => open('buildings')}
            label="Stronghold buildings"
            style={{
              ...row,
              ...shade,
              borderWidth: 1,
              borderColor: '#caaa6d',
              borderRadius: 16,
              backgroundColor: pine,
              padding: small ? 5 : 8,
              paddingRight: wide ? 18 : 11,
            }}
          >
            <Pic source={crew[s.journal.commander]} size={wide ? 48 : 31} />
            <View style={{ gap: 2 }}>
              <Kicker size={wide ? 10 : 8}>KEEP LV {lv}</Kicker>
              <T
                face="Display"
                lines={1}
                size={wide ? 18 : 13}
                style={{ maxWidth: wide ? 192 : w < 365 ? 91 : 134 }}
              >
                {s.home.settlement || lands[reg].name}
              </T>
            </View>
          </Tap>
          <View style={{ flex: 1 }} />
          {wide && (
            <Tap
              on={() => open('weather')}
              style={{ ...row, padding: 12, borderRadius: 18, backgroundColor: pine }}
            >
              <Climate weather={s.home.weather} />
            </Tap>
          )}
          {wide &&
            [idx, idx + 1].map((i) => (
              <Tap
                key={i}
                label={materials[i]}
                on={() => open('bank')}
                style={{
                  ...row,
                  ...shade,
                  backgroundColor: pine,
                  borderRadius: 16,
                  padding: 10,
                  paddingRight: 17,
                }}
              >
                <Pic source={items[i]} size={33} />
                <T face="Mono" size={16}>
                  {s.bank[i]}
                </T>
              </Tap>
            ))}
          <Tap
            on={() => open('bank')}
            label="Treasury"
            style={{ ...row, gap: 5, padding: 8, borderRadius: 15, backgroundColor: pine }}
          >
            <Pic source={items[11]} size={26} />
            <T face="Mono" c={light} size={15}>
              {s.cups}
            </T>
          </Tap>
          <Round on={() => open('settings')} label="Settings" size={40}>
            <Settings size={19} color={cream} />
          </Round>
        </View>
        <View style={{ ...row, gap: 7 }}>
          {!wide && (
            <>
              <Tap on={() => open('weather')} style={{ padding: 8, borderRadius: 13, backgroundColor: pine }}>
                <Climate weather={s.home.weather} />
              </Tap>
              {[idx, idx + 1].map((i) => (
                <Tap
                  key={i}
                  label={materials[i]}
                  on={() => open('bank')}
                  style={{
                    ...row,
                    gap: 4,
                    ...shade,
                    backgroundColor: pine,
                    borderRadius: 13,
                    padding: 6,
                    paddingHorizontal: 9,
                  }}
                >
                  <Pic source={items[i]} size={23} />
                  <T face="Mono" size={13}>
                    {s.bank[i]}
                  </T>
                </Tap>
              ))}
            </>
          )}
          {s.shield > now && (
            <Tap
              on={() => open('log')}
              style={{ ...row, gap: 3, borderRadius: 13, backgroundColor: pine, padding: 8 }}
            >
              <Shield color="#b2dada" size={16} />
              <T size={11}>{Math.ceil((s.shield - now) / 3600000)}h</T>
            </Tap>
          )}
          {s.surge > now && (
            <Tap
              on={() => open('bank')}
              style={{ ...row, gap: 3, borderRadius: 13, backgroundColor: pine, padding: 8 }}
            >
              <Footprints color={light} size={15} />
              <T size={11}>3×</T>
            </Tap>
          )}
        </View>
      </View>
      {testing && !guide && !place && !small && (
        <Tap
          on={() => open('scanner')}
          label="Demo scan"
          style={{
            position: 'absolute',
            right: wide ? 24 : 12,
            top: inset.top + (wide ? 95 : w < 435 ? 119 : 71),
            ...row,
            gap: 5,
            backgroundColor: light,
            borderRadius: 18,
            paddingHorizontal: 10,
            height: 38,
            ...shade,
          }}
        >
          <ScanLine size={17} color={pine} />
          <T face="Strong" size={12} c={pine}>
            Demo scan
          </T>
        </Tap>
      )}
      {!guide && !place && !small && s.campaign.held && (
        <View style={{ position: 'absolute', left: wide ? 22 : 12, bottom: bottom + 14, gap: 10 }}>
          {(
            [
              ['museum', 'Museum', 3],
              ['forge', 'Geological Forge', 14],
              ['market', 'Trail store', 10],
            ] as const
          ).map(([page, name, i]) => (
            <Round key={page} label={name} on={() => open(page)} size={47}>
              <Pic size={37} source={ores[i]} />
            </Round>
          ))}
        </View>
      )}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          bottom: inset.bottom + (small ? 5 : wide ? 23 : 13),
          left: 8,
          right: 8,
          alignItems: 'center',
        }}
      >
        {!guide && !place && (
          <View style={{ width: '100%', maxWidth: 506, marginBottom: 7 }}>
            <Orders s={s} short={h < 480} details={() => open('campaign')} toggle={toggle} />
          </View>
        )}
        {guide || place ? (
          <Card style={{ width: '100%', maxWidth: 540, gap: 10, padding: small ? 9 : 15 }}>
            <View style={{ ...row, gap: 10 }}>
              {!small && (
                <Pic
                  size={wide ? 65 : 48}
                  source={place ? sprite(place.kind) : guide === 2 ? sprite('quarry') : items[12]}
                />
              )}
              <View style={{ flex: 1, gap: 3 }}>
                {!small && (
                  <Kicker size={9}>
                    {guide
                      ? 'CHAPTER 1   •   ' + guide + ' / 3'
                      : place?.id
                        ? 'MOVE BUILDING'
                        : place?.kind === 'wall' && goal.action === 'wall'
                          ? 'RIVER WALL   •   ' + (countWalls(s.home) + 1) + ' / 5'
                          : 'NEW BUILDING'}
                  </Kicker>
                )}
                <Heading size={wide ? 22 : 17}>
                  {place ? (guide ? 'Place your Watchtower' : structures[place.kind][0]) : goal.title}
                </Heading>
                {!!quote && (
                  <T c={light} size={11}>
                    {quote}
                  </T>
                )}
                {(!small || h > 455) && (
                  <T size={small ? 11 : 12} c={soft}>
                    {place
                      ? !valid
                        ? 'Tile unavailable. Pick an open tile.'
                        : guide
                          ? goal.tip
                          : place.kind === 'wall' && goal.action === 'wall'
                            ? 'Block the river path. Tap to adjust, then confirm.'
                            : 'Tap or drag to choose an open tile.'
                      : goal.tip}
                  </T>
                )}
              </View>
              {!guide && (
                <Round label="Cancel" on={cancel} size={34}>
                  <X size={17} color={cream} />
                </Round>
              )}
              {wide && (
                <Btn
                  small
                  disabled={!!place && !valid}
                  tone={guide === 3 ? 'raid' : 'gold'}
                  on={place ? commit : guide === 2 ? () => collect(0) : raid}
                >
                  {place ? 'Place here' : guide === 2 ? 'Collect' : goal.button}
                </Btn>
              )}
            </View>
            {!wide && (
              <Btn
                small
                disabled={!!place && !valid}
                tone={guide === 3 ? 'raid' : 'gold'}
                on={place ? commit : guide === 2 ? () => collect(0) : raid}
              >
                {place ? 'Place here' : guide === 2 ? 'Collect' : goal.button}
              </Btn>
            )}
          </Card>
        ) : (
          <Card
            style={{
              ...row,
              padding: small ? 5 : 9,
              gap: 3,
              width: '100%',
              maxWidth: 650,
              justifyContent: 'space-around',
            }}
          >
            {nav.map(({ Icon, name, on }, i) => (
              <Tap
                key={name}
                on={on}
                label={name}
                style={{
                  gap: 5,
                  backgroundColor: i === 2 ? fire : 'transparent',
                  borderRadius: 14,
                  paddingVertical: small ? 6 : 11,
                  flex: i === 2 ? 1.25 : 1,
                }}
              >
                <Icon size={iconSize} color={i === 2 ? cream : light} />
                <T size={wide ? 13 : w < 370 ? 9 : 11} face="Strong">
                  {name}
                </T>
              </Tap>
            ))}
          </Card>
        )}
      </View>
    </View>
  )
}
