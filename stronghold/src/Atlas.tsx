import React, { useEffect, useRef, useState } from 'react'
import { View, Image, Animated, Platform, ScrollView } from 'react-native'
import Svg, { Path, Ellipse, Defs, RadialGradient, Stop, Circle } from 'react-native-svg'
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  Map,
  MapPin,
  Settings,
  MountainSnow,
  TreePine,
  Trees,
  Sunset,
  House,
  ArrowLeft,
  Shield,
} from 'lucide-react-native'
import { Fort, Region, lands, materials, primary, regions, rivals } from './catalog'
import { items, buildings, atlas, sierra } from './art'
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
  Rose,
  cream,
  pine,
  dark,
  gold,
  light,
  center,
  row,
  fill,
  shade,
  shadow,
} from './ui'
import { useSafeAreaInsets, useSafeAreaFrame } from 'react-native-safe-area-context'

const symbols = [MountainSnow, Trees, Sunset, TreePine]
const names = ['Sierra Nevada', 'Ohio Appalachia', 'Desert Southwest', 'Pacific Northwest']
function Glint({ size = 5 }: { size?: number }) {
  return (
    <View
      style={{ width: size, height: size, transform: [{ rotate: '45deg' }], backgroundColor: light }}
    />
  )
}
function Rule({ reverse = false }: { reverse?: boolean }) {
  return (
    <View style={{ ...row, gap: 4, flex: 1, flexDirection: reverse ? 'row-reverse' : 'row' }}>
      <View style={{ flex: 1, height: 1, backgroundColor: '#ebc37499' }} />
      <Glint />
    </View>
  )
}
function Halo({ size }: { size: number }) {
  const clock = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const anim = Animated.loop(
      Animated.timing(clock, { toValue: 1, duration: 2600, useNativeDriver: Platform.OS !== 'web' }),
    )
    anim.start()
    return () => anim.stop()
  }, [])
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, ...center }}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Defs>
          <RadialGradient id="glow">
            <Stop offset={0} stopColor="#ffeb83" stopOpacity={0.94} />
            <Stop offset={0.53} stopColor="#ffe463" stopOpacity={0.47} />
            <Stop offset={1} stopColor="#ffce43" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={100} cy={100} r={100} fill="url(#glow)" />
        <Ellipse cx={100} cy={100} rx={61} ry={21} stroke="#ffcf4a" strokeWidth={4} fill="#5d491389" />
        <Ellipse cx={100} cy={100} rx={61} ry={21} stroke="#fffbd3" strokeWidth={1.5} fill="none" />
      </Svg>
      <Animated.View
        style={{
          position: 'absolute',
          width: size * 0.65,
          height: size * 0.24,
          borderColor: '#fff7b8',
          borderWidth: 1.6,
          borderRadius: size,
          opacity: clock.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.85, 0] }),
          transform: [{ scale: clock.interpolate({ inputRange: [0, 1], outputRange: [1, 1.44] }) }],
        }}
      />
      {Array.from({ length: 11 }, (_, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: size * (0.15 + i * 0.068),
            top: size * (0.35 + Math.sin(i * 13) * 0.17),
            opacity: clock.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: i % 2 ? [0, 1, 0] : [1, 0, 1],
            }),
            transform: [
              { translateY: clock.interpolate({ inputRange: [0, 1], outputRange: [10, -16] }) },
            ],
          }}
        >
          <Glint size={i % 3 ? 3 : 6} />
        </Animated.View>
      ))}
    </View>
  )
}
export function Opening({
  initial,
  locked,
  plant,
  settings,
}: {
  initial: Region
  locked: boolean
  plant: (r: Region) => void
  settings: () => void
}) {
  const { width: w, height: h } = useSafeAreaFrame(),
    inset = useSafeAreaInsets()
  const [reg, pick] = useState(initial),
    [overview, show] = useState(false)
  const i = regions.indexOf(reg),
    base = i * 2
  const small = h < 670,
    wide = w > 740,
    side = h < 520 && w > 560
  const padding = wide ? 30 : 17
  const bh = side ? 0 : small ? 196 : wide ? 249 : 238
  const edge = Math.max(inset.bottom + 13, small ? 13 : Math.min(44, h * 0.044))
  const avail = h - edge - bh - inset.top
  const cy = side ? h * 0.63 : inset.top + avail * 0.655
  const cx = side ? w * 0.25 : w * 0.5
  const sz = Math.min(w * 0.42, avail * 0.36, 210)
  const next = (n: number) => {
    if (!locked) pick(regions[(i + n + 4) % 4])
  }
  const local = i === 0 && !overview
  const [u, v] = lands[reg].xy
  const mw = overview
    ? Math.max(w, h * 1.02)
    : local
      ? Math.max(w, h * 1.49)
      : Math.max(w * 1.98, h * 2.6)
  const mh = overview ? Math.max(h, w * 0.63) : local ? Math.max(h, w / 1.6) : mw / 1.5
  const mx = overview ? (w - mw) / 2 : Math.min(0, Math.max(w - mw, cx - (local ? 0.48 : u) * mw))
  const my = overview
    ? (h - bh - 40 - mh) * 0.52
    : Math.min(0, Math.max(h - mh, cy - (local ? 0.5 : v) * mh))
  const titleSize = Math.min(
    side ? 43 : wide ? 83 : 58,
    (side ? w * 0.46 : w) * 0.133,
    avail * 0.15,
    wide || side ? 99 : (w - 106) * 0.18,
  )
  const alt =
    reg === 'sierra_ca'
      ? [3, 2]
      : reg === 'ohio_appalachia'
        ? [3, 0]
        : reg === 'desert_sw'
          ? [0, 1]
          : [0, 1]
  const pins = alt.map((k, j) => ({
    x: side ? w * 0.1 : wide ? w * (j ? 0.816 : 0.212) : w * (j ? 0.855 : 0.145),
    y: cy + avail * (j ? 0.03 : -0.18),
    k,
  }))
  const mapW = overview ? Math.min(w * 0.96, (h - bh - titleSize * 1.9 - edge - 20) * 1.5) : 0
  const mapH = mapW / 1.5
  const mapY = (h - edge - bh - mapH) / 2 + titleSize * 0.9
  return (
    <View style={{ ...fill, backgroundColor: pine, overflow: 'hidden' }}>
      <Image
        source={local ? sierra : atlas}
        resizeMode="stretch"
        style={{ position: 'absolute', width: mw, height: mh, left: mx, top: my }}
      />
      <Fade colors={['#051d18ed', '#0b281c82', '#142b2200', '#08271d00', '#0a271f72', '#061e18ee']} />
      {overview ? (
        <View style={{ ...fill, backgroundColor: '#0e281fc9' }}>
          <Image
            source={atlas}
            style={{
              position: 'absolute',
              width: mapW,
              height: mapH,
              left: (w - mapW) / 2,
              top: mapY,
              borderRadius: 18,
            }}
          />
          {regions.map((r, j) => {
            const [x, y] = lands[r].xy,
              Icon = symbols[j]
            return (
              <Round
                key={r}
                size={w < 500 ? 34 : 49}
                style={{
                  position: 'absolute',
                  left: (w - mapW) / 2 + x * mapW - (w < 500 ? 17 : 24),
                  top: mapY + y * mapH - (w < 500 ? 17 : 24),
                  backgroundColor: r === reg ? gold : pine,
                }}
                label={lands[r].name}
                on={() => {
                  if (!locked) pick(r)
                  show(false)
                }}
              >
                <Icon size={20} color={cream} />
              </Round>
            )
          })}
        </View>
      ) : (
        <>
          {!side && !locked && (
            <View style={fill} pointerEvents="none">
              <Svg width={w} height={h}>
                {pins.map(({ x, y }, j) => {
                  const sx = cx + (x - cx) * 0.43
                  const d =
                    'M' +
                    x +
                    ',' +
                    y +
                    ' C' +
                    x +
                    ',' +
                    (y + avail * 0.17) +
                    ' ' +
                    sx +
                    ',' +
                    (cy + (j ? -0.28 : 0.13) * avail) +
                    ' ' +
                    cx +
                    ',' +
                    cy
                  return (
                    <React.Fragment key={j}>
                      <Path
                        d={d}
                        fill="none"
                        stroke="#38260975"
                        strokeWidth={4.5}
                        strokeDasharray="5 9"
                        strokeLinecap="round"
                      />
                      <Path
                        d={d}
                        fill="none"
                        stroke="#ffefa6"
                        strokeWidth={2.4}
                        strokeDasharray="5 9"
                        strokeLinecap="round"
                      />
                    </React.Fragment>
                  )
                })}
              </Svg>
            </View>
          )}
          {wide && !side && (
            <View style={{ position: 'absolute', left: w * 0.055, bottom: h * 0.082, opacity: 0.92 }}>
              <Rose size={Math.min(w * 0.091, 133)} />
            </View>
          )}
          {local && wide && !side && (
            <T
              face="Display"
              size={17}
              c="#d3ecdfac"
              style={{
                position: 'absolute',
                left: w * 0.039,
                top: h * 0.54,
                letterSpacing: 3.6,
                transform: [{ rotate: '-17deg' }],
                ...shadow,
              }}
            >
              Pacific Ocean
            </T>
          )}
          {!locked &&
            !side &&
            pins.map(({ k, x, y }) => {
              const Icon = symbols[k],
                s = wide ? 50 : 39
              return (
                <Tap
                  key={k}
                  label={names[k]}
                  on={() => pick(regions[k])}
                  style={{
                    width: wide ? 190 : 102,
                    position: 'absolute',
                    left: x - (wide ? 95 : 51),
                    top: y - s / 2,
                    justifyContent: 'flex-start',
                    gap: 5,
                  }}
                >
                  <View
                    style={{
                      ...center,
                      ...shade,
                      width: s,
                      height: s,
                      borderRadius: s / 2,
                      borderWidth: 2,
                      borderColor: '#e3c47a',
                      backgroundColor: '#173329f5',
                    }}
                  >
                    <Icon color={light} size={s * 0.5} />
                  </View>
                  <View
                    style={{
                      borderRadius: 8,
                      backgroundColor: '#0b261fd9',
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                    }}
                  >
                    <T face="Strong" size={wide ? 12 : 9} align="center">
                      {names[k]}
                    </T>
                  </View>
                </Tap>
              )
            })}
          <View
            pointerEvents="none"
            style={{ ...center, position: 'absolute', left: cx, top: cy, width: 0, height: 0 }}
          >
            <Halo size={sz * 1.82} />
            <Pic
              source={buildings[3]}
              size={sz}
              style={{ position: 'absolute', left: -sz / 2, top: -sz * 0.87 }}
            />
          </View>
        </>
      )}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: side ? '50%' : '100%',
          top: inset.top + (small ? 11 : Math.min(47, h * 0.048)),
          alignItems: 'center',
        }}
      >
        <View style={{ ...row, gap: 12, width: titleSize * 4.3, justifyContent: 'center' }}>
          <Rule />
          <T
            face="Strong"
            c="#ffdf94"
            size={Math.max(10, titleSize * 0.218)}
            style={{ letterSpacing: titleSize * 0.078, ...shadow }}
          >
            TRAILCLAIM
          </T>
          <Rule reverse />
        </View>
        <T
          face="Display"
          size={titleSize}
          style={{
            lineHeight: titleSize * 1.13,
            letterSpacing: -titleSize * 0.04,
            textShadowColor: '#09211ce6',
            textShadowOffset: { width: 0, height: 4 },
            textShadowRadius: 7,
          }}
        >
          {overview ? 'Home region' : 'Stronghold'}
        </T>
      </View>
      {!side && (
        <Round
          label={overview ? 'Regional view' : 'U.S. map'}
          on={() => show(!overview)}
          size={wide ? 47 : 39}
          style={{ position: 'absolute', top: inset.top + padding, left: padding }}
        >
          {overview ? <ArrowLeft color={cream} size={20} /> : <Map color={cream} size={20} />}
        </Round>
      )}
      <Round
        label="Settings"
        on={settings}
        size={wide ? 47 : 39}
        style={{ position: 'absolute', top: inset.top + padding, right: padding }}
      >
        <Settings color={cream} size={wide ? 22 : 19} />
      </Round>
      <View
        style={{
          position: 'absolute',
          left: side ? w * 0.5 : 12,
          right: side ? 20 : 12,
          bottom: side ? (h - 200) / 2 : edge,
          alignItems: 'center',
        }}
      >
        <Card
          style={{
            width: '100%',
            maxWidth: wide ? 486 : 435,
            padding: 5,
            borderWidth: 1.5,
            borderRadius: 24,
            borderColor: '#f2d180',
            backgroundColor: '#102b20',
            boxShadow: '0 9px 24px #02151090',
          }}
        >
          <View
            style={{
              paddingHorizontal: w < 375 ? 11 : wide ? 24 : 16,
              paddingVertical: small ? 12 : 18,
              borderWidth: 1,
              borderRadius: 18,
              borderColor: '#c9b47761',
              gap: small ? 9 : 14,
              overflow: 'hidden',
            }}
          >
            <Fade colors={['#2b4935', '#183729', '#11291f']} />
            <View style={{ ...row, gap: 12 }}>
              <Rule />
              <Kicker size={wide ? 11 : 10}>
                {locked ? 'YOUR HOME REGION' : 'CHOOSE YOUR HOME REGION'}
              </Kicker>
              <Rule reverse />
            </View>
            <View style={{ ...row, justifyContent: 'space-between', gap: 3 }}>
              {!locked && (
                <Round on={() => next(-1)} size={small ? 36 : 40} label="Previous region">
                  <ChevronLeft color={light} size={23} />
                </Round>
              )}
              <View style={{ flex: 1, alignItems: 'center', gap: 3 }}>
                <Heading size={Math.min(wide ? 35 : 29, (w - 145) / (i >= 2 ? 9 : 7.6))}>
                  {lands[reg].name}
                </Heading>
                <View style={{ ...row, gap: 4 }}>
                  <MapPin color={light} size={14} />
                  <T c="#ebdfc9" size={13}>
                    {lands[reg].area}
                  </T>
                </View>
              </View>
              {!locked && (
                <Round on={() => next(1)} size={small ? 36 : 40} label="Next region">
                  <ChevronRight color={light} size={23} />
                </Round>
              )}
            </View>
            <View style={{ ...row, gap: wide ? 16 : 8, justifyContent: 'center' }}>
              {[base, base + 1].map((m) => (
                <React.Fragment key={m}>
                  {m % 2 === 1 && <Glint size={4} />}
                  <View style={{ ...row, gap: 6, flexShrink: 1 }}>
                    <Pic source={items[m]} size={wide ? 37 : 30} />
                    <T size={wide ? 14 : w < 385 ? 11 : 12} style={{ flexShrink: 1 }}>
                      {materials[m]}
                    </T>
                  </View>
                </React.Fragment>
              ))}
            </View>
            <Btn
              label="Plant Keep Banner"
              on={() => plant(reg)}
              style={{ minHeight: small ? 45 : 54, marginBottom: 3 }}
              icon={<Flag size={20} fill={pine} color={pine} />}
            >
              Plant Keep Banner
            </Btn>
          </View>
        </Card>
      </View>
    </View>
  )
}
export function World({
  home,
  contacts,
  back,
  scout,
  shield,
}: {
  home: Fort
  contacts: Fort[]
  back: () => void
  scout: (f: Fort) => void
  shield: (id: string) => boolean
}) {
  const { width: w, height: h } = useSafeAreaFrame(),
    insets = useSafeAreaInsets()
  const [reg, pick] = useState(home.region)
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const wide = w > 800,
    compact = h < 560
  const bottom = compact ? 115 : wide ? 222 : 247
  const mh = Math.max(h - bottom * 0.4, compact ? 340 : 460)
  const mw = Math.max(w, mh * 1.5, 785)
  const mapH = Math.max(mw / 1.65, mh)
  const mapY = compact ? 4 : Math.min(36, (h - bottom - mapH) * 0.4)
  const forts = [...rivals, ...contacts].filter((f) => f.region === reg)
  useEffect(() => {
    const t = setTimeout(
      () =>
        scroll.current?.scrollTo({ x: Math.max(0, mw * lands[reg].xy[0] - w * 0.46), animated: true }),
      50,
    )
    return () => clearTimeout(t)
  }, [reg, w, mw])
  const step = (j: number) => pick(regions[(regions.indexOf(reg) + 4 + j) % 4])
  return (
    <View style={{ ...fill, backgroundColor: dark }}>
      <ScrollView
        horizontal
        bounces={false}
        ref={scroll}
        showsHorizontalScrollIndicator={false}
        style={fill}
      >
        <View style={{ width: mw, height: h }}>
          <Image
            source={atlas}
            resizeMode="stretch"
            style={{ position: 'absolute', width: mw, height: mapH, top: mapY }}
          />
          {regions.map((r, i) => {
            const [u, v] = lands[r].xy,
              x = Math.max(60, mw * u),
              y = Math.max(92, Math.min(h - bottom - 40, mapY + v * mapH))
            const Icon = r === home.region ? House : symbols[i]
            return (
              <React.Fragment key={r}>
                <Tap
                  label={lands[r].name}
                  on={() => pick(r)}
                  style={{ position: 'absolute', left: x - 60, top: y - 25, width: 120, gap: 4 }}
                >
                  <View
                    style={{
                      ...center,
                      borderColor: reg === r ? '#fff3c4' : light,
                      borderWidth: 2,
                      borderRadius: 26,
                      backgroundColor: reg === r ? gold : pine,
                      width: 46,
                      height: 46,
                      boxShadow: '0 0 19px #ffcc52',
                    }}
                  >
                    <Icon color={reg === r ? pine : light} size={23} />
                  </View>
                  <View style={{ padding: 5, borderRadius: 7, backgroundColor: dark }}>
                    <T face="Strong" size={10}>
                      {r === home.region ? 'Your keep' : lands[r].name}
                    </T>
                  </View>
                </Tap>
                {reg === r &&
                  forts.slice(0, 5).map((f, k) => {
                    const ang = [3.42, 4.84, 5.86, 0.49, 2.79][k]
                    return (
                      <Tap
                        label={f.name}
                        on={() => scout(f)}
                        key={f.id}
                        style={{
                          position: 'absolute',
                          left: x + Math.cos(ang) * 65 - 19,
                          top: Math.max(63, y + Math.sin(ang) * 62 - 18),
                          width: 39,
                          height: 39,
                          borderWidth: 1.4,
                          borderRadius: 20,
                          borderColor: cream,
                          backgroundColor: f.friend ? pine : '#9e492d',
                          ...shade,
                        }}
                      >
                        <Pic source={f.friend ? items[13] : buildings[(f.rank - 1) * 2]} size={34} />
                      </Tap>
                    )
                  })}
              </React.Fragment>
            )
          })}
        </View>
      </ScrollView>
      <Fade colors={['#081f19d9', '#0e241c00']} style={{ bottom: undefined, height: 105 }} />
      <Fade
        colors={['#0e241c00', '#0e241cfa', '#0e241c']}
        style={{ top: undefined, height: bottom + 65 }}
      />
      <View style={{ ...row, position: 'absolute', top: insets.top + 14, left: 15, right: 15 }}>
        <Round label="Home" on={back}>
          <ArrowLeft color={cream} size={20} />
        </Round>
        <T face="Display" size={wide ? 32 : 25} style={shadow}>
          World map
        </T>
        <View style={{ flex: 1 }} />
        <Tap
          on={() => pick(home.region)}
          label="Home region"
          style={{ ...row, backgroundColor: pine, borderRadius: 20, padding: 10 }}
        >
          <House size={17} color={light} />
          <T size={12}>Home</T>
        </Tap>
      </View>
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: insets.bottom + 13,
          alignItems: 'center',
          gap: 10,
        }}
      >
        <View style={{ ...row, gap: 14, justifyContent: 'center' }}>
          <Round on={() => step(-1)} label="Previous region" size={36}>
            <ChevronLeft size={18} color={cream} />
          </Round>
          <View style={{ alignItems: 'center', width: Math.min(240, w - 120) }}>
            <Heading size={compact ? 18 : 22}>{lands[reg].name}</Heading>
            {!compact && (
              <View style={{ ...row, gap: 6 }}>
                {[primary(reg), primary(reg) + 1].map((i) => (
                  <React.Fragment key={i}>
                    <Pic source={items[i]} size={19} />
                    <T size={10}>{materials[i]}</T>
                  </React.Fragment>
                ))}
              </View>
            )}
          </View>
          <Round on={() => step(1)} label="Next region" size={36}>
            <ChevronRight size={18} color={cream} />
          </Round>
        </View>
        <ScrollView
          horizontal
          key={reg}
          showsHorizontalScrollIndicator={false}
          style={{ maxWidth: w }}
          contentContainerStyle={{ paddingHorizontal: 14, gap: 9 }}
        >
          {forts.map((f) => (
            <Tap
              key={f.id}
              on={() => scout(f)}
              style={{
                backgroundColor: pine,
                borderColor: f.friend ? '#a9c9a0' : '#b6a471',
                borderWidth: 1,
                padding: compact ? 7 : 11,
                borderRadius: 15,
                width: wide ? 184 : 151,
                gap: 5,
              }}
            >
              <View style={{ ...row, gap: 6 }}>
                <Kicker c={f.friend ? '#bde4b3' : light} size={9}>
                  {f.friend ? 'CAMPFIRE FRIEND' : ['', 'EASY', 'MEDIUM', 'HARD'][f.rank]}
                </Kicker>
                {shield(f.id) && <Shield size={12} color={light} />}
              </View>
              {!compact && <Pic size={53} source={f.friend ? items[13] : buildings[(f.rank - 1) * 2]} />}
              <T size={13} face="Strong" lines={1}>
                {f.name}
              </T>
              {!compact && <Climate weather={f.weather} />}
            </Tap>
          ))}
        </ScrollView>
      </View>
    </View>
  )
}
