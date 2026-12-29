export const buildings = [
  require('../assets/buildings-0.png'),
  require('../assets/buildings-1.png'),
  require('../assets/buildings-2.png'),
  require('../assets/buildings-3.png'),
  require('../assets/buildings-4.png'),
  require('../assets/buildings-5.png'),
  require('../assets/buildings-6.png'),
  require('../assets/buildings-7.png'),
  require('../assets/buildings-8.png'),
  require('../assets/buildings-9.png'),
  require('../assets/buildings-10.png'),
  require('../assets/buildings-11.png'),
  require('../assets/buildings-12.png'),
  require('../assets/buildings-13.png'),
  require('../assets/buildings-14.png'),
  require('../assets/buildings-15.png'),
]
export const units = [
  require('../assets/units-0.png'),
  require('../assets/units-1.png'),
  require('../assets/units-2.png'),
  require('../assets/units-3.png'),
  require('../assets/units-4.png'),
  require('../assets/units-5.png'),
  require('../assets/units-6.png'),
  require('../assets/units-7.png'),
  require('../assets/units-8.png'),
]
export const items = [
  require('../assets/items-0.png'),
  require('../assets/items-1.png'),
  require('../assets/items-2.png'),
  require('../assets/items-3.png'),
  require('../assets/items-4.png'),
  require('../assets/items-5.png'),
  require('../assets/items-6.png'),
  require('../assets/items-7.png'),
  require('../assets/items-8.png'),
  require('../assets/items-9.png'),
  require('../assets/items-10.png'),
  require('../assets/items-11.png'),
  require('../assets/items-12.png'),
  require('../assets/items-13.png'),
  require('../assets/items-14.png'),
  require('../assets/items-15.png'),
]
import type { Kind } from './catalog'
const index: Record<Kind, number> = {
  keep: 0,
  quarry: 5,
  mill: 6,
  vault: 7,
  barracks: 8,
  watch: 9,
  wall: -1,
  catapult: 10,
  post: 11,
  hall: 12,
  bastion: 13,
  brazier: 14,
  obelisk: 15,
  totem: -2,
}
export const sprite = (k: Kind, lv = 1) =>
  k === 'keep'
    ? buildings[lv - 1]
    : k === 'wall'
      ? items[10]
      : k === 'totem'
        ? items[9]
        : buildings[index[k]]
export const terrain = {
  sierra_ca: require('../assets/ground.jpg'),
  ohio_appalachia: require('../assets/ohio.jpg'),
  desert_sw: require('../assets/desert.jpg'),
  pnw_coastal: require('../assets/pnw.jpg'),
}
export const atlas = require('../assets/map.jpg'),
  sierra = require('../assets/sierra.jpg')
export const fonts = {
  Display: require('@expo-google-fonts/fraunces/700Bold/Fraunces_700Bold.ttf'),
  Body: require('@expo-google-fonts/plus-jakarta-sans/600SemiBold/PlusJakartaSans_600SemiBold.ttf'),
  Strong: require('@expo-google-fonts/plus-jakarta-sans/800ExtraBold/PlusJakartaSans_800ExtraBold.ttf'),
}
export const portrait = {
  sierra_ca: require('../assets/alpine.jpg'),
  ohio_appalachia: require('../assets/fall.jpg'),
  desert_sw: require('../assets/mesa.jpg'),
  pnw_coastal: require('../assets/cedar.jpg'),
}
export const crown = require('../assets/crown.jpg'),
  lodge = require('../assets/lodge.jpg')
export const crew = [
  require('../assets/crew-0.png'),
  require('../assets/crew-1.png'),
  require('../assets/crew-2.png'),
  require('../assets/crew-3.png'),
  require('../assets/crew-4.png'),
  require('../assets/crew-5.png'),
  require('../assets/crew-6.png'),
  require('../assets/crew-7.png'),
  require('../assets/crew-8.png'),
  require('../assets/crew-9.png'),
  require('../assets/crew-10.png'),
  require('../assets/crew-11.png'),
  require('../assets/crew-12.png'),
  require('../assets/crew-13.png'),
  require('../assets/crew-14.png'),
  require('../assets/crew-15.png'),
]
export const ores = [
  require('../assets/ores-0.png'),
  require('../assets/ores-1.png'),
  require('../assets/ores-2.png'),
  require('../assets/ores-3.png'),
  require('../assets/ores-4.png'),
  require('../assets/ores-5.png'),
  require('../assets/ores-6.png'),
  require('../assets/ores-7.png'),
  require('../assets/ores-8.png'),
  require('../assets/ores-9.png'),
  require('../assets/ores-10.png'),
  require('../assets/ores-11.png'),
  require('../assets/ores-12.png'),
  require('../assets/ores-13.png'),
  require('../assets/ores-14.png'),
  require('../assets/ores-15.png'),
]
export const gemsArt = [...ores.slice(0, 10), items[0], items[2], items[3], items[5], items[6]]
