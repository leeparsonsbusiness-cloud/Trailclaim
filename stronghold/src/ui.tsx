import { useSafeAreaFrame } from 'react-native-safe-area-context'
import React, { ReactNode } from 'react'
import {
  Platform,
  Pressable,
  View,
  Text,
  Image,
  TextStyle,
  ViewStyle,
  StyleSheet,
  ScrollView,
} from 'react-native'
import Svg, {
  Defs,
  Stop,
  LinearGradient,
  Rect,
  Polygon,
  Circle,
  Line,
  Text as SvgText,
  G,
} from 'react-native-svg'
import { X, Star, Sun, CloudFog, Snowflake, CloudRain } from 'lucide-react-native'
import { Weather } from './catalog'
import { items } from './art'
import { pulse } from './device'

export const pine = '#1A3326',
  cream = '#F5F0E6',
  gold = '#D4A024',
  light = '#ffdb83',
  fire = '#C85A2B',
  dark = '#0e241c',
  soft = '#bacabb'
export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 9 }
export const center: ViewStyle = { alignItems: 'center', justifyContent: 'center' }
export const shade: ViewStyle = { boxShadow: '0 4px 12px #06170750' }
export const fill = StyleSheet.absoluteFill
export const shadow: TextStyle = {
  textShadowColor: '#051c14bc',
  textShadowOffset: { width: 0, height: 2 },
  textShadowRadius: 5,
}
const mono = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  web: 'ui-monospace, Menlo, monospace',
})
export const prefs = { muted: false }
export function T({
  children,
  style,
  size = 14,
  c = cream,
  face = 'Body',
  lines,
  align,
}: {
  children: ReactNode
  style?: TextStyle
  size?: number
  c?: string
  face?: 'Display' | 'Body' | 'Strong' | 'Mono'
  lines?: number
  align?: TextStyle['textAlign']
}) {
  return (
    <Text
      numberOfLines={lines}
      style={{
        fontFamily: face === 'Mono' ? mono : face,
        fontSize: size,
        color: c,
        textAlign: align,
        fontVariant: ['tabular-nums'],
        ...style,
      }}
    >
      {children}
    </Text>
  )
}
export function Kicker({
  children,
  c = light,
  size = 10,
}: {
  children: ReactNode
  c?: string
  size?: number
}) {
  return (
    <T face="Strong" c={c} size={size} style={{ letterSpacing: 1.65 }}>
      {children}
    </T>
  )
}
export function Heading({
  children,
  size = 25,
  c = cream,
}: {
  children: ReactNode
  size?: number
  c?: string
}) {
  return (
    <T face="Display" size={size} c={c} style={{ letterSpacing: -0.5 }}>
      {children}
    </T>
  )
}
export function Pic({ source, size = 40, style }: { source: any; size?: number; style?: any }) {
  return <Image resizeMode="contain" source={source} style={{ width: size, height: size, ...style }} />
}
type TapProps = {
  on: () => void
  children: ReactNode
  style?: ViewStyle
  label?: string
  disabled?: boolean
  big?: boolean
}
export function Tap({ on, children, style, label, disabled, big }: TapProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => {
        if (!prefs.muted) pulse(big)
        on()
      }}
      style={({ pressed }) => [
        { ...center, opacity: disabled ? 0.43 : 1 },
        style,
        pressed && { transform: [{ scale: 0.966 }], opacity: 0.86 },
      ]}
    >
      {children}
    </Pressable>
  )
}
export function Round({
  on,
  children,
  label,
  style,
  disabled,
  size = 43,
}: { size?: number } & TapProps) {
  return (
    <Tap
      on={on}
      label={label}
      disabled={disabled}
      style={{
        ...shade,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#152f25f5',
        borderWidth: 1.3,
        borderColor: '#e2be74aa',
        ...style,
      }}
    >
      {children}
    </Tap>
  )
}
export function Btn({
  on,
  children,
  style,
  label,
  disabled,
  tone = 'gold',
  icon,
  small = false,
}: { tone?: 'gold' | 'raid' | 'quiet'; icon?: ReactNode; small?: boolean } & TapProps) {
  const quiet = tone === 'quiet',
    hot = tone === 'raid'
  return (
    <Tap
      big={!quiet}
      on={on}
      label={label}
      disabled={disabled}
      style={{
        ...row,
        ...center,
        backgroundColor: quiet ? '#ffffff12' : hot ? fire : gold,
        minHeight: small ? 39 : 52,
        paddingHorizontal: small ? 12 : 16,
        paddingVertical: small ? 7 : 10,
        borderRadius: small ? 11 : 14,
        borderColor: quiet ? '#d0d9be45' : hot ? '#f99261' : '#ffda80',
        borderWidth: 1.3,
        boxShadow: quiet
          ? undefined
          : '0 3px 0 ' + (hot ? '#7d371c' : '#93641b') + ', 0 5px 7px #081e163b',
        overflow: 'hidden',
        ...style,
      }}
    >
      {!quiet && <Fade colors={hot ? ['#ee8051', '#c85a2b'] : ['#ffdb77', '#efb535', '#dfa32b']} />}
      {icon && <View>{icon}</View>}
      <T face="Strong" size={small ? 13 : 16} c={hot || quiet ? cream : '#232d1e'} align="center">
        {children}
      </T>
    </Tap>
  )
}
let grad = 0
export function Fade({ colors, style }: { colors: string[]; style?: ViewStyle }) {
  const [id] = React.useState(() => 'grad' + grad++)
  return (
    <View style={{ ...fill, ...style }} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="100%">
            {colors.map((c, i) => (
              <Stop
                key={i}
                offset={i / (colors.length - 1)}
                stopColor={c.slice(0, 7)}
                stopOpacity={c.length === 9 ? parseInt(c.slice(7), 16) / 255 : 1}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={'url(#' + id + ')'} />
      </Svg>
    </View>
  )
}
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View
      style={{
        backgroundColor: '#1a3326fa',
        borderWidth: 1,
        borderColor: '#b69d60',
        borderRadius: 20,
        padding: 16,
        gap: 12,
        ...shade,
        ...style,
      }}
    >
      {children}
    </View>
  )
}
export function LineItem({
  children,
  on,
  active,
  style,
}: {
  children: ReactNode
  on?: () => void
  active?: boolean
  style?: ViewStyle
}) {
  const styles = {
    ...row,
    padding: 11,
    backgroundColor: active ? '#d4a02424' : '#f5f0e60a',
    borderColor: active ? gold : '#f5f0e624',
    borderWidth: 1,
    borderRadius: 14,
    ...style,
  }
  return on ? (
    <Tap on={on} style={{ ...styles, justifyContent: 'flex-start' }}>
      {children}
    </Tap>
  ) : (
    <View style={styles}>{children}</View>
  )
}
export function Cost({ cost, bank }: { cost: [number, number][]; bank?: number[] }) {
  return (
    <View style={{ ...row, gap: 12, flexWrap: 'wrap' }}>
      {cost.map(([i, v], j) => (
        <View key={j} style={{ ...row, gap: 4 }}>
          <Pic source={items[i]} size={23} />
          <T face="Mono" size={13} c={bank && bank[i] < v ? '#ff966e' : light}>
            {v}
          </T>
        </View>
      ))}
    </View>
  )
}
export function Stars({ n, size = 21 }: { n: number; size?: number }) {
  return (
    <View style={{ ...row, gap: 3 }}>
      {[0, 1, 2].map((i) => (
        <Star
          key={i}
          size={size}
          color={i < n ? '#ffdb74' : '#77907a'}
          fill={i < n ? '#f8bb36' : '#0b211b'}
        />
      ))}
    </View>
  )
}
export function Climate({ weather }: { weather: Weather }) {
  const Icon = { rain: CloudRain, snow: Snowflake, mist: CloudFog, clear: Sun }[weather.condition]
  return (
    <View style={{ ...row, gap: 5 }}>
      <Icon color={light} size={18} />
      <T size={13}>{weather.tempF}°F</T>
    </View>
  )
}
export function Sheet({
  children,
  on,
  title,
  tag,
}: {
  children: ReactNode
  on?: () => void
  title: string
  tag?: string
}) {
  const { width, height } = useSafeAreaFrame()
  return (
    <View style={{ ...fill, ...center, padding: 12, backgroundColor: '#07191199', zIndex: 20 }}>
      <Pressable style={fill} onPress={on} accessibilityLabel="Dismiss" />
      <Card
        style={{
          width: '100%',
          maxWidth: 510,
          maxHeight: height * 0.86,
          padding: width < 410 ? 14 : 21,
          gap: 14,
          borderRadius: 23,
        }}
      >
        <View style={row}>
          <View style={{ flex: 1, gap: 4 }}>
            {tag && <Kicker>{tag}</Kicker>}
            <Heading size={width < 420 ? 23 : 27}>{title}</Heading>
          </View>
          {on && (
            <Round on={on} label="Close" size={36}>
              <X color={cream} size={18} />
            </Round>
          )}
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 11, paddingBottom: 6 }}
        >
          {children}
        </ScrollView>
      </Card>
    </View>
  )
}
export function Rose({ size = 104 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Circle cx={60} cy={60} r={40} fill="#163d3544" stroke="#f6d693" strokeWidth={1.3} />
      <Circle cx={60} cy={60} r={35} fill="none" stroke="#f8e0ac" strokeWidth={0.9} />
      {Array.from({ length: 32 }, (_, i) => (
        <Line
          key={i}
          x1={60}
          x2={60}
          y1={20}
          y2={i % 4 ? 23 : 27}
          stroke="#ffe3ab"
          strokeWidth={0.8}
          rotation={i * 11.25}
          origin="60,60"
        />
      ))}
      {[45, 135, 225, 315, 0, 90, 180, 270].map((d, i) => (
        <G key={i} rotation={d} origin="60,60">
          <Polygon
            points={'52,60 60,' + (i < 4 ? 28 : 12) + ' 68,60'}
            fill={i === 4 ? '#cf6235' : '#f3db9a'}
            stroke="#fae8b3"
            strokeWidth={1}
          />
          <Polygon points={'60,60 60,' + (i < 4 ? 28 : 12) + ' 68,60'} fill="#765b30" />
        </G>
      ))}
      <Circle cx={60} cy={60} r={5} fill={pine} stroke="#f6d693" />
      <SvgText x={60} y={10} textAnchor="middle" fontSize={11} fontWeight="bold" fill={cream}>
        N
      </SvgText>
    </Svg>
  )
}
