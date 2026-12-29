import type { Field } from './scene'
import type { Tile } from './catalog'
export type Camera = { turn?: number; z: number; dx: number; dy: number }
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
export const baseCam = () => ({ z: 1, dx: 0, dy: 0 })
export function project({
  w,
  h,
  top,
  bottom,
  cam,
  fort,
}: Pick<Field, 'w' | 'h' | 'cam' | 'top' | 'bottom' | 'fort'>) {
  const n = fort.size || 12,
    m = (n - 1) / 2
  const room = Math.max(100, h - top - bottom)
  const half = Math.max(3, Math.min(w / (n * (w < 640 ? 2.09 : 2.28)), room / (n * 1.23))) * cam.z
  const rise = half * (w < 640 && room > w * 0.78 ? 0.66 : 0.52)
  const limitX = Math.max(0, n * half - w * 0.37),
    limitY = Math.max(0, (n + 1) * rise - room * 0.39)
  const dx = clamp(cam.dx, -limitX, limitX),
    dy = clamp(cam.dy, -limitY, limitY)
  const cx = w / 2 + dx,
    cy = top + room * 0.535 + dy
  const theta = Math.PI / 4 + ((cam.turn || 0) * Math.PI) / 2
  const c = Math.cos(theta),
    s = Math.sin(theta),
    scale = half * Math.SQRT2
  const point = ({ x, y }: Tile) => ({
    x: cx + scale * ((x - m) * c - (y - m) * s),
    y: cy + rise * Math.SQRT2 * ((x - m) * s + (y - m) * c),
  })
  function inverse(x: number, y: number): Tile {
    const h = (x - cx) / scale,
      v = (y - cy) / (rise * Math.SQRT2)
    return { x: Math.round(m + h * c + v * s), y: Math.round(m - h * s + v * c) }
  }
  return { half, rise, dx, dy, cx, cy, point, inverse, theta, scale, m }
}
