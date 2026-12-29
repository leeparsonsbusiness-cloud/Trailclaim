import { useFonts } from 'expo-font'
import * as Haptics from 'expo-haptics'
import { fonts } from './art'
export function useType() {
  const [ok, error] = useFonts(fonts)
  return ok || !!error
}
export function pulse(big = false) {
  Haptics.impactAsync(big ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(
    () => {},
  )
}
