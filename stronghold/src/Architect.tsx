import { memo, useMemo, useRef, useState } from 'react'
import { Platform, View } from 'react-native'
import { useSafeAreaFrame } from 'react-native-safe-area-context'
import Svg, { Circle, Defs, Ellipse, G, Line, Path, RadialGradient, Rect, Stop } from 'react-native-svg'
import { RotateCcw, RotateCw } from 'lucide-react-native'
import { Building, Fort, bname, hp, lands, keepLevel, side, territory } from './catalog'
import { miniature, view } from './model'
import { Btn, soft, Round, T, light, row, Sheet } from './ui'

const Sculpture = memo(function Sculpture({
  model,
  angle,
}: {
  model: ReturnType<typeof miniature>
  angle: number
}) {
  const r = model.radius,
    h = r * 0.345
  const paths = view(model, angle)
  return (
    <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 320 240">
      <Defs>
        <RadialGradient id="sky" cx="50%" cy="45%" rx="68%" ry="62%">
          <Stop offset="0" stopColor="#4c8980" />
          <Stop offset=".67" stopColor="#1b4946" />
          <Stop offset="1" stopColor="#102c2b" />
        </RadialGradient>
      </Defs>
      <Rect width="320" height="240" fill="url(#sky)" />
      <G opacity=".32" fill="none" stroke="#c1dab6" strokeWidth=".65">
        <Circle cx="160" cy="118" r="94" />
        <Circle cx="160" cy="118" r="99" />
        <Path d="M160 8V226 M34 118H286" />
        {Array.from({ length: 60 }, (_, i) => (
          <Line
            key={i}
            x1="160"
            y1="19"
            x2="160"
            y2={i % 5 === 0 ? 27 : 22}
            rotation={i * 6}
            origin="160,118"
          />
        ))}
      </G>
      {Array.from({ length: 36 }, (_, i) => (
        <Circle
          key={i}
          cx={17 + ((i * 131.1) % 287)}
          cy={8 + ((i * 43.7) % 153)}
          r={i % 4 === 0 ? 1.15 : 0.55}
          fill="#fff8c9"
          opacity=".72"
        />
      ))}
      <Ellipse cx="160" cy="193" rx={r + 12} ry={h} fill="#08201fad" />
      {[
        ['#6c4729', 14],
        ['#fbc563', 12],
        ['#392f26', 9],
        ['#78543b', 6],
        ['#c99756', 3],
        [model.soil, 0],
      ].map(([c, offset]) => (
        <Ellipse key={offset} cx="160" cy={174 + Number(offset)} rx={r} ry={h} fill={String(c)} />
      ))}
      <Ellipse cx="160" cy="174" rx={r - 4} ry={h - 1.4} stroke="#fffadd7a" strokeWidth="1" fill="none" />
      <Ellipse cx={160 + r * 0.08} cy="172" rx={r * 0.67} ry={h * 0.67} fill="#112f2f52" />
      {paths.map((p, i) => (
        <Path key={i} d={p.d} strokeWidth={0.46} stroke={p.fill} fill={p.fill} strokeLinejoin="round" />
      ))}
    </Svg>
  )
})

export default function Architect({
  fort,
  building,
  lighting,
  back,
}: {
  fort: Fort
  building: Building
  lighting: string
  back: () => void
}) {
  const [angle, rotate] = useState(30)
  const [future, preview] = useState(false)
  const { height } = useSafeAreaFrame()
  const drag = useRef({ x: 0, angle: 0 })
  const next = future && building.level < 5
  const level = building.level + (next ? 1 : 0)
  const target = { ...building, level }
  const tiles = next ? territory(level) : side(fort)
  const keep = target.kind === 'keep'
  const model = useMemo(
    () => miniature(fort, target, lighting),
    [level, building.kind, fort.region, fort.banner, fort.roof, fort.weather.condition, lighting],
  )
  return (
    <Sheet
      title={bname(target)}
      tag={next ? 'LEVEL ' + level + ' PREVIEW' : '3D MODEL   /   LEVEL ' + level}
      on={back}
    >
      <View
        style={{
          height: Math.min(315, height * 0.345),
          borderRadius: 16,
          backgroundColor: '#102c2b',
          overflow: 'hidden',
          borderColor: '#e7c57b55',
          borderWidth: 1,
        }}
      >
        <Sculpture model={model} angle={angle} />
        <View
          accessible
          accessibilityLabel="Swipe sideways to turn the model"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            ...(Platform.OS === 'web' ? ({ touchAction: 'pan-y', cursor: 'grab' } as any) : {}),
          }}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => {
            drag.current = { angle, x: e.nativeEvent.pageX }
          }}
          onResponderMove={(e) => {
            const steps = Math.round((drag.current.x - e.nativeEvent.pageX) / 26)
            rotate((drag.current.angle + steps * 15 + 3600) % 360)
          }}
        />
        <Round
          label="Turn model left"
          size={44}
          style={{ position: 'absolute', left: 8, bottom: 10 }}
          on={() => rotate((angle + 315) % 360)}
        >
          <RotateCcw color={light} size={20} />
        </Round>
        <Round
          label="Turn model right"
          size={44}
          style={{ position: 'absolute', right: 8, bottom: 10 }}
          on={() => rotate((angle + 45) % 360)}
        >
          <RotateCw color={light} size={20} />
        </Round>
      </View>
      {building.level < 5 && (
        <View style={row}>
          <Btn small style={{ flex: 1 }} tone={next ? 'quiet' : 'gold'} on={() => preview(false)}>
            Current
          </Btn>
          <Btn small style={{ flex: 1 }} tone={next ? 'gold' : 'quiet'} on={() => preview(true)}>
            Preview level {building.level + 1}
          </Btn>
        </View>
      )}
      <T face="Strong" c={light}>
        {lands[fort.region].name} · {hp(target)} HP{next ? '  (+' + (hp(target) - hp(building)) + ')' : ''}
      </T>
      <T c={soft}>
        {keep
          ? tiles +
            ' × ' +
            tiles +
            ' territory. ' +
            (next
              ? 'Raise other buildings to level ' + level + ' once the Keep is ready.'
              : 'Swipe the model or use the arrows to turn it.')
          : next && level > keepLevel(fort)
            ? 'Reach Keep level ' + level + ' to unlock this upgrade.'
            : 'Swipe the model or use the arrows to turn it.'}
      </T>
      <Btn tone="quiet" on={back}>
        Back to building
      </Btn>
    </Sheet>
  )
}
