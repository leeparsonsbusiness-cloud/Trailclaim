import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { createWorld } from './Diorama.web'
import type { OrthographicCamera } from 'three'
import React, { useEffect, useRef } from 'react'
import { Image as RNImage } from 'react-native'
import { Draw, Field, draw } from './scene'
const cache = new Map<any, HTMLImageElement>()
function painter(ctx: CanvasRenderingContext2D): Draw {
  const finish = (c: string, s?: string, w = 1) => {
    if (c !== 'transparent') {
      ctx.fillStyle = c
      ctx.fill()
    }
    if (s) {
      ctx.lineWidth = w
      ctx.strokeStyle = s
      ctx.stroke()
    }
  }
  return {
    poly(p, c, s, w) {
      ctx.beginPath()
      ctx.moveTo(p[0], p[1])
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1])
      ctx.closePath()
      finish(c, s, w)
    },
    oval(x, y, r, h, c, s, w) {
      ctx.beginPath()
      ctx.ellipse(x, y, r, h, 0, 0, Math.PI * 2)
      finish(c, s, w)
    },
    line(x, y, u, v, c, w) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(u, v)
      ctx.strokeStyle = c
      ctx.lineWidth = w
      ctx.stroke()
    },
    label(x, y, text, size, color) {
      ctx.fillStyle = color
      ctx.font = 'bold ' + size + 'px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, x, y)
    },
    image(asset, x, y, w, h, alpha = 1, flip = false) {
      let img = cache.get(asset)
      if (!img) {
        img = new Image()
        img.src =
          typeof asset === 'string' ? asset : asset.uri || RNImage.resolveAssetSource(asset)?.uri || ''
        cache.set(asset, img)
      }
      if (!img.complete || !img.naturalWidth) return
      if (flip) {
        ctx.save()
        ctx.scale(-1, 1)
        x = -x
      }
      ctx.globalAlpha = alpha
      ctx.drawImage(img, x - w * 0.5, y - h * 0.5, w, h)
      ctx.globalAlpha = 1
      if (flip) ctx.restore()
    },
  }
}
type Props = { paused?: boolean; frame: (t: number) => Field; efficient?: boolean }
const style: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  pointerEvents: 'none',
}
function overlay(el: HTMLCanvasElement) {
  const ctx = el.getContext('2d')!,
    d = painter(ctx)
  return (f: Field, three: boolean) => {
    const scale = Math.min(devicePixelRatio || 1, 2)
    if (el.width !== Math.round(f.w * scale) || el.height !== Math.round(f.h * scale)) {
      el.width = Math.round(f.w * scale)
      el.height = Math.round(f.h * scale)
      ctx.scale(scale, scale)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
    }
    ctx.clearRect(0, 0, f.w, f.h)
    draw(d, f, three)
  }
}
function Flat({ frame, efficient, paused }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    latest = useRef(frame)
  latest.current = frame
  useEffect(() => {
    if (paused) return
    const draw = overlay(canvas.current!)
    let raf = 0,
      last = 0
    function render(time: number) {
      if (time - last >= (efficient ? 49 : 16)) {
        draw(latest.current(time), false)
        last = time
      }
      raf = requestAnimationFrame(render)
    }
    raf = requestAnimationFrame(render)
    return () => cancelAnimationFrame(raf)
  }, [efficient, paused])
  return <canvas aria-label="Illustrated kingdom" ref={canvas} style={style} />
}
function Stage({
  getFrame,
  screen,
  fail,
}: {
  getFrame: React.RefObject<Props['frame']>
  screen: React.RefObject<HTMLCanvasElement | null>
  fail: () => void
}) {
  const canvas = useThree((state) => state.gl.domElement)
  useEffect(() => {
    const lost = () => {
      if (canvas.isConnected) fail()
    }
    canvas.addEventListener('webglcontextlost', lost)
    return () => canvas.removeEventListener('webglcontextlost', lost)
  }, [canvas, fail])
  const world = useRef<ReturnType<typeof createWorld> | null>(null),
    paint = useRef<ReturnType<typeof overlay> | null>(null)
  useEffect(
    () => () => {
      world.current?.dispose()
      world.current = null
    },
    [],
  )
  useFrame(({ scene, gl, camera }) => {
    if (!screen.current) return
    try {
      const f = getFrame.current(performance.now())
      world.current ??= createWorld(scene, gl, camera as OrthographicCamera)
      world.current.render(f)
      paint.current ??= overlay(screen.current)
      paint.current(f, true)
    } catch (err) {
      console.warn('Using illustrated view', err)
      fail()
    }
  }, 1)
  return null
}
class SafeScene extends React.Component<
  React.PropsWithChildren<{ fallback: React.ReactNode }>,
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
let capable: boolean | undefined
function supported() {
  if (capable != null) return capable
  if (typeof document === 'undefined' || typeof WebGL2RenderingContext === 'undefined') return false
  const gl = document.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return (capable = !!gl)
}
export default function Paint(props: Props) {
  const latest = useRef(props.frame),
    screen = useRef<HTMLCanvasElement>(null)
  latest.current = props.frame
  const [failed, setFailed] = React.useState(false)
  const fail = React.useCallback(() => setFailed(true), [])
  const flat = <Flat {...props} />
  if (props.efficient || failed || !supported()) return flat
  return (
    <SafeScene fallback={flat}>
      <Canvas
        frameloop={props.paused ? 'never' : 'always'}
        orthographic
        flat
        dpr={[1, 1.65]}
        gl={{ antialias: true, alpha: false, powerPreference: 'low-power' }}
        style={style}
      >
        <Stage screen={screen} getFrame={latest} fail={fail} />
      </Canvas>
      <canvas aria-label="Kingdom activity" ref={screen} style={style} />
    </SafeScene>
  )
}
