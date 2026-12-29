import { View, Image } from 'react-native'
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, LinearGradient, Stop, Rect, Path, Circle } from 'react-native-svg'
import { Flag, Settings, Compass } from 'lucide-react-native'
import { Btn, Round, T, Tap, light, pine, cream, shadow, row, fill } from './ui'
import { crown } from './art'
function Crest() {
  return (
    <Svg width={46} height={52} viewBox="0 0 50 56">
      <Path
        d="M3 6 Q25 -1 47 6 L46 29 Q45 43 25 53 Q5 43 4 29Z"
        stroke="#ffe3a0"
        strokeWidth={2}
        fill="#14332a"
      />
      <Circle cx={28} cy={18} r={6} fill="#ffd16d" />
      <Path d="M6 31L18 13L27 25L35 19L45 32L35 25L26 34L18 21Z" fill={cream} />
      <Path d="M25 29L15 43L23 41V49H27V41L35 43Z" fill="#f6c358" />
    </Svg>
  )
}
export function Welcome({
  start,
  demo,
  settings,
}: {
  start: () => void
  demo: () => void
  settings: () => void
}) {
  const { width: w, height: h } = useSafeAreaFrame(),
    insets = useSafeAreaInsets()
  const portrait = w < h * 1.04,
    thin = h < 540
  const size = Math.min(portrait ? w * 0.161 : w * 0.078, portrait ? h * 0.12 : h * 0.138, 120)
  const bw = portrait ? Math.max(w, h * 1.13) : Math.max(w, h * 1.6)
  const bh = portrait ? bw * 0.625 : Math.max(h, bw * 0.625)
  const pad = portrait ? 22 : Math.max(w * 0.065, 28)
  return (
    <View style={{ ...fill, backgroundColor: '#0b211b', overflow: 'hidden' }}>
      <Image
        source={crown}
        style={{
          position: 'absolute',
          width: bw,
          height: bh,
          top: portrait ? 0 : (h - bh) * 0.35,
          left: portrait ? w * 0.51 - bw * 0.651 : (w - bw) * 0.64,
        }}
        resizeMode="stretch"
      />
      <View pointerEvents="none" style={fill}>
        <Svg width={w} height={h}>
          <Defs>
            <LinearGradient
              id="woods"
              x1="0%"
              y1="0%"
              x2={portrait ? '0%' : '100%'}
              y2={portrait ? '100%' : '0%'}
            >
              {(portrait
                ? [
                    [0, 0.55],
                    [0.17, 0],
                    [0.36, 0.03],
                    [0.58, 0.82],
                    [0.73, 1],
                    [1, 1],
                  ]
                : [
                    [0, 0.97],
                    [0.24, 0.77],
                    [0.46, 0.36],
                    [0.62, 0],
                    [1, 0],
                  ]
              ).map(([p, a]) => (
                <Stop key={p} offset={p} stopColor="#0b211b" stopOpacity={a} />
              ))}
            </LinearGradient>
            <LinearGradient id="base" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset={0.55} stopColor="#09251f" stopOpacity={0} />
              <Stop offset={1} stopColor="#061d16" stopOpacity={0.7} />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={h} fill="url(#woods)" />
          <Rect width={w} height={h} fill="url(#base)" />
        </Svg>
      </View>
      <View
        style={{
          ...row,
          position: 'absolute',
          top: insets.top + (thin ? 11 : portrait ? 18 : h * 0.053),
          left: pad,
          right: pad,
          gap: 12,
        }}
      >
        <Crest />
        <T face="Strong" style={{ letterSpacing: 3.8, ...shadow }} size={portrait ? 14 : 17}>
          TRAILCLAIM
        </T>
        <View style={{ flex: 1 }} />
        <Round label="Settings" on={settings}>
          <Settings color={cream} size={20} />
        </Round>
      </View>
      <View
        style={{
          position: 'absolute',
          left: pad,
          right: pad,
          ...(portrait
            ? { bottom: insets.bottom + Math.max(20, h * 0.055) }
            : { top: h * (thin ? 0.26 : 0.32) }),
          alignItems: portrait ? 'center' : 'flex-start',
        }}
      >
        <View style={{ ...row, gap: 10 }}>
          <View style={{ width: 30, height: 1, backgroundColor: light }} />
          <T face="Strong" size={portrait ? 10 : 12} c={light} style={{ letterSpacing: 2.9 }}>
            THE LIVING KINGDOM
          </T>
          <View style={{ width: 30, height: 1, backgroundColor: light }} />
        </View>
        <T
          face="Display"
          size={size}
          style={{ letterSpacing: -size * 0.045, lineHeight: size * 1.22, ...shadow }}
        >
          Stronghold
        </T>
        <T
          size={thin ? 13 : portrait ? 16 : 19}
          c="#f5f0e6"
          align={portrait ? 'center' : 'left'}
          style={{
            ...shadow,
            lineHeight: thin ? 19 : portrait ? 24 : 29,
            maxWidth: portrait ? 320 : Math.min(420, w * 0.4),
            marginTop: 6,
          }}
        >
          Build a mountain kingdom with the rocks you discover on the trail.
        </T>
        <View
          style={{
            gap: thin ? 12 : 20,
            width: portrait ? '100%' : Math.min(310, w * 0.38),
            maxWidth: 365,
            marginTop: thin ? 14 : portrait ? 28 : 36,
          }}
        >
          <Btn
            on={start}
            style={{ minHeight: thin ? 45 : 56 }}
            icon={<Flag color={pine} size={19} fill={pine} />}
          >
            Begin your journey
          </Btn>
          <Tap on={demo} label="Explore demo kingdom" style={{ ...row, padding: 5 }}>
            <Compass color={light} size={20} />
            <T size={15} face="Strong" style={shadow}>
              Explore demo kingdom
            </T>
          </Tap>
        </View>
      </View>
    </View>
  )
}
