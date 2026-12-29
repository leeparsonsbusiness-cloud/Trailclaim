import { ReactElement, useState, useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import Svg, { Line, Image, Ellipse, Text, Polygon } from 'react-native-svg'
import { Field, Draw, draw } from './scene'
export default function Paint({
  frame,
  paused,
  efficient,
}: {
  paused?: boolean
  efficient?: boolean
  frame: (t: number) => Field
}) {
  const latest = useRef(frame)
  latest.current = frame
  const [elements, paint] = useState<ReactElement[]>([])
  useEffect(() => {
    if (paused) return
    let id = 0,
      last = 0
    function render(t: number) {
      if (t - last < (efficient ? 54 : 30)) {
        id = requestAnimationFrame(render)
        return
      }
      last = t
      const out: ReactElement[] = []
      const d: Draw = {
        line(x, y, u, v, c, w) {
          out.push(
            <Line
              key={out.length}
              x1={x}
              y1={y}
              x2={u}
              y2={v}
              stroke={c}
              strokeWidth={w}
              strokeLinecap="round"
            />,
          )
        },
        poly(p, c, s, w) {
          out.push(<Polygon key={out.length} points={p.join(' ')} fill={c} stroke={s} strokeWidth={w} />)
        },
        oval(x, y, r, h, c, s, w) {
          out.push(
            <Ellipse key={out.length} cx={x} cy={y} rx={r} ry={h} fill={c} stroke={s} strokeWidth={w} />,
          )
        },
        label(x, y, text, size, color) {
          out.push(
            <Text
              key={out.length}
              fill={color}
              x={x}
              y={y + size * 0.33}
              textAnchor="middle"
              fontSize={size}
              fontWeight="bold"
            >
              {text}
            </Text>,
          )
        },
        image(asset, x, y, w, h, opacity = 1, flip = false) {
          out.push(
            <Image
              key={out.length}
              href={asset}
              x={x - w * 0.5}
              y={y - h * 0.5}
              width={w}
              height={h}
              opacity={opacity}
              preserveAspectRatio="none"
              transform={flip ? 'translate(' + 2 * x + ' 0) scale(-1 1)' : undefined}
            />,
          )
        },
      }
      draw(d, latest.current(t))
      paint(out)
      id = requestAnimationFrame(render)
    }
    if (!AppState.currentState || AppState.currentState === 'active') id = requestAnimationFrame(render)
    const listener = AppState.addEventListener('change', (status) => {
      cancelAnimationFrame(id)
      if (status === 'active') id = requestAnimationFrame(render)
    })
    return () => {
      listener.remove()
      cancelAnimationFrame(id)
    }
  }, [efficient, paused])
  return (
    <Svg width="100%" height="100%" pointerEvents="none">
      {elements}
    </Svg>
  )
}
