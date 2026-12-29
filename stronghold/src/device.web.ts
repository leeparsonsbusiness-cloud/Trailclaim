import { Image } from 'react-native'
import { fonts } from './art'
let context: AudioContext | undefined
export function pulse(big = false) {
  try {
    const ctx = (context ??= new AudioContext())
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(big ? 280 : 510, t)
    osc.frequency.exponentialRampToValueAtTime(big ? 45 : 220, t + 0.075)
    gain.gain.value = 0.085
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 0.24 : 0.09))
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.25)
  } catch {}
}
if (typeof document !== 'undefined') {
  const el = document.createElement('style')
  el.textContent =
    Object.entries(fonts)
      .map(
        ([name, url]) =>
          '@font-face{font-family:' +
          name +
          ';font-display:swap;src:url("' +
          (typeof url === 'string' ? url : (url.uri ?? Image.resolveAssetSource(url)?.uri)) +
          '")}',
      )
      .join('\n') +
    '#trailclaim-game{background:#1A3326;overscroll-behavior:none} #trailclaim-game *{user-select:none;-webkit-user-select:none} #trailclaim-game input{user-select:text;-webkit-user-select:text} #trailclaim-game *::-webkit-scrollbar{display:none}'
  document.head.appendChild(el)
}
export function useType() {
  return true
}
