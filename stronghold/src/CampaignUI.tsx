import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { Flag, Check, ChevronRight, ChevronDown, ChevronUp, BookOpen } from 'lucide-react-native'
import { crew, items, sprite, units } from './art'
import { chapter, banners } from './campaign'
import { lands, primary, regions } from './catalog'
import { type Save, type Report, price, guardCost } from './game'
import {
  Btn,
  Round,
  Tap,
  Pic,
  T,
  Sheet,
  Heading,
  Card,
  Cost,
  Kicker,
  Stars,
  light,
  row,
  soft,
  pine,
  dark,
  center,
} from './ui'

function Rowan({ text }: { text: string }) {
  return (
    <View style={{ ...row, backgroundColor: '#0b2119', padding: 10, borderRadius: 16, gap: 12 }}>
      <Pic size={62} source={crew[2]} />
      <View style={{ flex: 1, gap: 5 }}>
        <Kicker size={9}>RANGER ROWAN</Kicker>
        <T size={13} style={{ lineHeight: 19 }}>
          {text}
        </T>
      </View>
    </View>
  )
}

export function Founding({ s, done }: { s: Save; done: (skip: boolean) => void }) {
  const f = s.home,
    reg = lands[f.region]
  const proposal = ['Granite Ridge', 'Briarwood', 'Amber Mesa', 'Cedar Hollow'][regions.indexOf(f.region)]
  const [name, setName] = useState(f.settlement || proposal)
  const [color, choose] = useState(f.banner ?? 0)
  function submit(skip: boolean) {
    f.settlement = name.trim() || proposal
    f.banner = color
    done(skip)
  }
  return (
    <Sheet title="Raise your banner" tag={reg.name.toUpperCase() + '   /   CHAPTER 1'}>
      <Rowan
        text={
          'Welcome, ' +
          f.name +
          '! The quarry and mill are running. I saw bandit tracks by the river. A tower will cover the crossing.'
        }
      />
      <Kicker>NAME YOUR SETTLEMENT</Kicker>
      <TextInput
        accessibilityLabel="Settlement name"
        maxLength={20}
        value={name}
        onChangeText={setName}
        selectTextOnFocus
        placeholder={proposal}
        placeholderTextColor={soft}
        returnKeyType="done"
        style={{
          fontFamily: 'Display',
          fontSize: 21,
          color: '#ffefce',
          backgroundColor: dark,
          padding: 13,
          borderWidth: 1,
          borderColor: '#71836c',
          borderRadius: 12,
        }}
      />
      <View style={{ ...row, justifyContent: 'space-between' }}>
        <Kicker size={9}>YOUR COLORS</Kicker>
        <View style={row}>
          {banners.map((c, i) => (
            <Tap
              key={c}
              label={['Gold', 'Glacier', 'Ember'][i] + ' banner' + (color === i ? ', selected' : '')}
              on={() => choose(i)}
              style={{
                width: 45,
                height: 44,
                borderRadius: 12,
                borderWidth: 1.5,
                borderColor: color === i ? c : '#ffffff24',
                backgroundColor: color === i ? '#ffffff19' : dark,
              }}
            >
              <Flag size={20} color={c} fill={c} />
            </Tap>
          ))}
        </View>
      </View>
      {s.firstBonus > 0 && (
        <T size={12} c={light}>
          Your trail history added {s.firstBonus} of each local material to the treasury.
        </T>
      )}
      {s.journal.exhibits.length > 0 && (
        <T size={12} c={soft}>
          Your Museum already holds {s.journal.exhibits.length}{' '}
          {s.journal.exhibits.length === 1 ? 'find' : 'finds'} from your Trophy Case.
        </T>
      )}
      <Btn on={() => submit(false)}>Place your Watchtower</Btn>
      <Tap on={() => submit(true)} style={{ minHeight: 38 }}>
        <T size={13} c={soft}>
          Skip guidance and explore
        </T>
      </Tap>
    </Sheet>
  )
}

export function Orders({
  s,
  details,
  toggle,
  short,
}: {
  s: Save
  details: () => void
  toggle: () => void
  short: boolean
}) {
  const { number, steps, done, current } = chapter(s)
  const compact = short || s.campaign.compact
  return (
    <Card
      style={{
        padding: compact ? 4 : 8,
        gap: 0,
        width: '100%',
        maxWidth: 506,
        backgroundColor: '#102b20f7',
        borderRadius: 17,
      }}
    >
      <View style={{ ...row, gap: 3 }}>
        <Tap
          on={details}
          label="Current mission"
          style={{ ...row, flex: 1, justifyContent: 'flex-start', gap: 8, minHeight: 40 }}
        >
          {compact ? (
            <BookOpen size={19} color={light} style={{ marginLeft: 6 }} />
          ) : (
            <Pic source={crew[2]} size={48} />
          )}
          <View style={{ flex: 1, gap: 4 }}>
            {!compact && (
              <View style={{ ...row, gap: 6 }}>
                <Kicker size={9}>CHAPTER {number}</Kicker>
                {steps.map((step, i) => (
                  <View
                    key={step.action}
                    style={{
                      width: 11,
                      height: 4,
                      borderRadius: 3,
                      backgroundColor: step.complete ? '#8bde9b' : step === current ? light : '#47614c',
                    }}
                  />
                ))}
                <T size={10} c={soft}>
                  {done}/{steps.length}
                </T>
              </View>
            )}
            <T size={compact ? 13 : 15} face="Strong" lines={1}>
              {current.title}
            </T>
          </View>
          <ChevronRight color={light} size={19} />
        </Tap>
        {!short && (
          <Round on={toggle} size={40} label={compact ? 'Expand mission' : 'Minimize mission'}>
            {compact ? <ChevronUp size={17} color={light} /> : <ChevronDown size={17} color={light} />}
          </Round>
        )}
      </View>
    </Card>
  )
}

type Props = { s: Save; close: () => void; act: () => void }
export function OrdersSheet({
  s,
  close,
  act,
  forge,
  scanner,
  bank,
}: Props & { forge: () => void; scanner?: () => void; bank: () => void }) {
  const { number, name, steps, current } = chapter(s),
    a = current.action
  const cost =
    a === 'barracks'
      ? price(s, 'barracks')
      : a === 'guard'
        ? guardCost(s)
        : a === 'wall' && !s.journal.wallKits
          ? price(s, 'wall')
          : []
  const low = cost.some(([i, n]) => s.bank[i] < n)
  const wave = a === 'defend'
  return (
    <Sheet
      title={name}
      tag={'CHAPTER ' + number + '   /   ' + lands[s.home.region].name.toUpperCase()}
      on={close}
    >
      <Rowan text={current.tip} />
      {wave && (
        <View style={row}>
          <Pic source={units[2]} />
          <View style={{ flex: 1, gap: 3 }}>
            <T face="Strong">Keep the banner flying for 26s</T>
            <T c={soft} size={12}>
              Save a volley for the ram in wave two. You can retry without losing any supplies.
            </T>
          </View>
        </View>
      )}
      <View style={{ gap: 8 }}>
        {steps.map((step, i) => (
          <View key={step.action} style={{ ...row, gap: 10 }}>
            <View
              style={{
                ...center,
                width: 21,
                height: 21,
                borderRadius: 11,
                backgroundColor: step.complete ? '#79c497' : step === current ? light : '#375444',
              }}
            >
              {step.complete ? (
                <Check size={14} color={pine} />
              ) : (
                <T face="Strong" size={12} c={step === current ? pine : soft}>
                  {i + 1}
                </T>
              )}
            </View>
            <T
              c={step === current ? light : soft}
              face={step === current ? 'Strong' : 'Body'}
              size={13}
              style={{ flex: 1 }}
            >
              {step.title}
            </T>
          </View>
        ))}
      </View>
      {number === 2 && (
        <View style={row}>
          <Pic source={items[8]} size={32} />
          <T size={12} c={light}>
            Hold the pass for 100 Trail Gold + 150 XP
          </T>
        </View>
      )}
      {cost.length > 0 && <Cost cost={cost} bank={s.bank} />}
      {a === 'wall' && !!s.journal.wallKits && (
        <T size={13}>Free wall sections left · {s.journal.wallKits}</T>
      )}
      <Btn tone={wave || a === 'raid' ? 'raid' : 'gold'} on={low ? bank : act}>
        {low ? 'Collect missing supplies' : current.button}
      </Btn>
      {a === 'wall' && (
        <>
          <T size={13} c={soft}>
            You can build with local supplies. Or turn 100 Cobblestone into four wall sections. Your specimen
            stays in the Museum.
          </T>
          {s.journal.ore[0] >= 100 && (
            <Btn small tone="quiet" on={forge}>
              Craft a masonry kit
            </Btn>
          )}
          {scanner && (
            <Btn small tone="quiet" on={scanner}>
              Visit rock scanner
            </Btn>
          )}
        </>
      )}
    </Sheet>
  )
}

export function Debrief({ s, result, act, close, replay }: Props & { result: Report; replay: () => void }) {
  const won = !!result.stars,
    def = result.defense,
    idx = primary(s.home.region)
  const { current } = chapter(s)
  const headline = def
    ? won
      ? 'River pass secured'
      : 'The line broke'
    : won
      ? 'Caravan recovered'
      : 'Regroup at camp'
  const message = def
    ? won
      ? 'We’ve secured the pass. I spotted another fort up the ridge. Let’s prepare for the climb.'
      : 'Your Keep is safe back home. I’ll send two more archers. Call reserves when the ram arrives.'
    : won
      ? 'I found the Bandit King’s map. His raiders are following us home. Let’s get the river guard ready.'
      : 'We need the Keep and its guards. Send Axemen up the west path, then Rangers. I’ve rallied a fresh squad.'
  return (
    <Sheet
      title={headline}
      tag={
        won ? (def ? 'CHAPTER 2   /   COMPLETE' : 'CHAPTER 1   /   COMPLETE') : 'FREE RETRY   /   NO LOSSES'
      }
      on={close}
    >
      <View style={{ ...row, gap: 14 }}>
        <Pic source={won ? items[8] : sprite(def ? 'watch' : 'barracks')} size={76} />
        <View style={{ flex: 1, gap: 6 }}>
          {won && <Stars n={result.stars} size={29} />}
          {won && !def ? (
            <Cost
              cost={[
                [idx, result.loot[0]],
                [idx + 1, result.loot[1]],
                [11, result.cups],
              ]}
            />
          ) : (
            <T face="Strong" c={light}>
              {won
                ? '+100 Trail Gold  ·  +150 XP'
                : def
                  ? 'Your settlement is intact'
                  : 'Your patrol is ready'}
            </T>
          )}
        </View>
      </View>
      <Rowan text={message} />
      {won && <Kicker size={9}>NEXT / {current.title.toUpperCase()}</Kicker>}
      <Btn tone={won ? 'gold' : 'raid'} on={act}>
        {won ? current.button : def ? 'Retry defense' : 'Retry outpost'}
      </Btn>
      <View style={{ ...row, justifyContent: 'space-evenly' }}>
        <Tap on={close} style={{ minHeight: 42 }}>
          <T size={13}>Return home</T>
        </Tap>
        <Tap on={replay} style={{ minHeight: 42 }}>
          <T size={13} c={light}>
            Watch replay
          </T>
        </Tap>
      </View>
    </Sheet>
  )
}
