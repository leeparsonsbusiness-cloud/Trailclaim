import { useSafeAreaFrame } from 'react-native-safe-area-context'
import { useRef, useState, useEffect } from 'react'
import { View, GestureResponderEvent, Platform, AccessibilityInfo } from 'react-native'
import { Plus, Minus, LocateFixed, RotateCw } from 'lucide-react-native'
import { Fort, Tile, Building } from './catalog'
import { HZ, Battle } from './battle'
import { Camera, Field, baseCam, project, clamp, findBuilding, Placement, treeTile, size } from './scene'
import { Round, fill, cream } from './ui'
import Paint from './Paint'

type Props = {
  paused?: boolean
  efficient?: boolean
  reduceMotion?: boolean
  onTree?: () => void
  onCollect?: (i: number) => void
  journal?: Field['journal']
  fort: Fort
  placing?: Placement
  battle?: Battle
  speed: number
  aim?: boolean
  guide?: number
  pending?: number[]
  top: number
  bottom: number
  onTap: (t: Tile, b?: Building) => void
  onUpdate: () => void
  onFinish: () => void
}
export default function Board(props: Props) {
  const { width: w, height: h } = useSafeAreaFrame()
  const { bottom, battle, placing, aim, onTap } = props
  const n = props.fort.size || 12
  const cam = useRef<Camera>({
    ...baseCam(),
    z: battle ? 1 : (n / 12) * (w < 600 && h > w * 1.45 ? 1.28 : 1.09),
  })
  const maxZoom = (n / 12) * 2.95
  const info = useRef({ last: 0, accum: 0, finished: false })
  const touch = useRef({ x: 0, y: 0, dist: 0, cam: baseCam(), pan: false, drag: false })
  const [zoomed, setZoomed] = useState(cam.current.z !== 1)
  const [systemMotion, setSystemMotion] = useState(false)
  useEffect(() => {
    let active = true
    const onChange = (v: boolean) => {
      if (active) setSystemMotion(v)
    }
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', onChange)
    AccessibilityInfo.isReduceMotionEnabled()
      .then(onChange)
      .catch(() => {})
    return () => {
      active = false
      sub?.remove()
    }
  }, [])
  const reduceMotion = !!(systemMotion || props.reduceMotion || props.journal?.reduceMotion)
  const field: Field = { ...props, reduceMotion, w, h, cam: cam.current, time: 0, frac: 0 }
  const frame = (time: number) => {
    const clock = info.current
    if (battle && !clock.finished) {
      if (clock.last) clock.accum += Math.min(250, time - clock.last) * props.speed
      clock.last = time
      while (clock.accum >= 1000 / HZ && !battle.over) {
        clock.accum -= 1000 / HZ
        battle.step()
        if (battle.tick % 4 === 0) props.onUpdate()
      }
      if (battle.over) {
        clock.finished = true
        props.onFinish()
      }
    }
    return { ...field, cam: cam.current, time, frac: clock.accum / (1000 / HZ) }
  }
  const camera = (newCam: Camera) => {
    const { dx, dy } = project({ ...field, cam: newCam })
    cam.current = { ...newCam, dx, dy }
    setZoomed(newCam.z !== 1 || dx !== 0 || dy !== 0)
  }
  const zoom = (dz: number) => camera({ ...cam.current, z: clamp(cam.current.z * dz, 1, maxZoom) })
  const at = (e: GestureResponderEvent) => ({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY })
  const spread = (e: GestureResponderEvent) => {
    const [a, b] = e.nativeEvent.touches
    return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0
  }
  const start = (e: GestureResponderEvent) => {
    const { x, y } = at(e)
    touch.current = { x, y, cam: { ...cam.current }, dist: spread(e), pan: false, drag: false }
  }
  const move = (e: GestureResponderEvent) => {
    const t = touch.current,
      dist = spread(e),
      { x, y } = at(e)
    if (dist) {
      if (!t.dist) {
        t.dist = dist
        t.cam = { ...cam.current }
      }
      t.pan = true
      camera({ ...t.cam, z: clamp((t.cam.z * dist) / t.dist, 1, maxZoom) })
      return
    }
    if (t.dist || Math.hypot(t.x - x, t.y - y) < 5) return
    if (placing) {
      const p = project({ ...field, cam: cam.current }).inverse(x, y)
      t.drag = true
      if (p.x >= 0 && p.y >= 0 && p.x < n && p.y < n) onTap(p)
      return
    }
    t.pan = true
    camera({ ...t.cam, dx: t.cam.dx + x - t.x, dy: t.cam.dy + y - t.y })
  }
  const end = (e: GestureResponderEvent) => {
    if (touch.current.pan || touch.current.drag) return
    const { x, y } = at(e)
    const state = { ...field, cam: cam.current }
    const tile = project(state).inverse(x, y)
    if (battle && !aim && Math.min(tile.x, tile.y, n - 1 - tile.x, n - 1 - tile.y) >= -1) {
      tile.x = clamp(tile.x, -1, n)
      tile.y = clamp(tile.y, -1, n)
      if (tile.x === -1) tile.x = 0
      if (tile.x === n) tile.x = n - 1
      if (tile.y === -1) tile.y = 0
      if (tile.y === n) tile.y = n - 1
    }
    if (!placing && !battle && props.journal && !props.guide) {
      const { point, half } = project(state)
      for (const b of props.fort.buildings) {
        const i = b.kind === 'quarry' ? 0 : b.kind === 'mill' ? 1 : -1
        if (i < 0 || b.finish || !props.pending || props.pending[i] < 1) continue
        const p = point(b)
        if (Math.abs(x - p.x) < 31 && Math.abs(y - p.y + size(b, half) * 0.88 + 8) < 18)
          return props.onCollect?.(i)
      }
      const spot = treeTile(props.fort)
      if (spot) {
        const p = point(spot)
        if (Math.abs(x - p.x) < half && y > p.y - 2.1 * half && y < p.y + 0.25 * half) return props.onTree?.()
      }
    }
    onTap(tile, placing || battle ? undefined : findBuilding(state, x, y))
  }
  const extra = Platform.OS === 'web' ? { onWheel: (e: any) => zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1) } : {}
  return (
    <View style={{ ...fill, overflow: 'hidden' }}>
      <Paint
        key={props.efficient || props.journal?.efficient ? 'flat' : 'auto'}
        paused={props.paused}
        frame={frame}
        efficient={props.efficient || props.journal?.efficient}
      />
      <View
        {...extra}
        style={{
          ...fill,
          ...(Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'pointer' } as any) : {}),
        }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={start}
        onResponderMove={move}
        onResponderRelease={end}
        onResponderTerminationRequest={() => false}
      />
      {!battle && h > 480 && (
        <View style={{ position: 'absolute', right: 14, bottom: bottom + 13, gap: 6 }}>
          {zoomed && (
            <Round label="Recenter" size={36} on={() => camera(baseCam())}>
              <LocateFixed size={16} color={cream} />
            </Round>
          )}
          <Round
            label="Rotate kingdom"
            size={38}
            on={() => camera({ ...cam.current, turn: ((cam.current.turn || 0) + 1) % 4, dx: 0, dy: 0 })}
          >
            <RotateCw size={17} color={cream} />
          </Round>
          <Round label="Zoom in" size={36} on={() => zoom(1.24)}>
            <Plus size={17} color={cream} />
          </Round>
          <Round label="Zoom out" size={36} on={() => zoom(1 / 1.24)}>
            <Minus size={17} color={cream} />
          </Round>
        </View>
      )}
    </View>
  )
}
