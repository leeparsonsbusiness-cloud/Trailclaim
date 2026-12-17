# Trailclaim · Sprint 1

Expo SDK 58, React Native, TypeScript and Metro. Use Node 24 LTS and npm. From a fresh checkout run `npm ci`.

## Local testing

- Install the SDK 58 compatible Expo Go client on an iPhone or Android phone. Run `npx expo start --tunnel` and keep it running. Scan the terminal QR code with iOS Camera or the Android Expo Go scanner. A tunnel exposes the development server to anyone with its URL.
- For web development run `npx expo start --web`. Check production with `npx tsc --noEmit`, `npx expo export -p web`, then `npx serve dist`.
- Select a photo and tap Continue. Reopen to check persistence. Tap each hotspot and the claimed pill, returning with the back arrow. Swipe up from the cream handle or tap it. Swipe down from the sheet header to close. Choose Biome Switcher and save another scene. No account is required.
- Web QA for day eight. In browser dev tools on your own test origin run the following. Reloading should show five icon circles. Clearing the key resets onboarding.

```js
const key = "trailclaim:preferences";
const prefs = JSON.parse(localStorage.getItem(key));
prefs.since = Date.now() - 8 * 86400000;
localStorage.setItem(key, JSON.stringify(prefs));
location.reload();
```

## Project layout

```text
App.tsx                         preferences, safe area, navigation
app/{index,+html}.tsx           Expo Router entry and static web document
assets/{autumn,backdrop,coast,desert,forest,sierra,snow}.jpg
public/                         home screen icons and standalone web manifest
components/{Brand,Scene}.tsx    compass, plate slot, path and particles
screens/OnboardingScreen.tsx    first visit and switching
screens/HomeScreen.tsx          hotspots and drawer
screens/Destinations.tsx        six placeholder screens
theme/tokens.ts                 colors and fonts
types/schema.ts                 client data contracts
data/{biomes,seed}.ts           six plates and pilot parks/trails
supabase/schema.sql             draft PostGIS tables and read policies
app.json  vercel.json  tsconfig.json
package.json  package-lock.json  .gitignore  README.md
dist/                           generated static export, ignored
```

The 42% value is a design sample. Trail conditions and distances are illustrative. Rock sightings are for observation only. No field verification or collection permissions are implied. No backend runs in Sprint 1. Use data/seed.ts as mock fixtures. Review schema.sql before applying to an empty Supabase project. Real rock records are permanent observation trophies. The empty game table has no client access or connection to those records.

## GitHub and Vercel

Production is [Trailclaim on Vercel](https://trailclaim-rosy.vercel.app/). The source repository is leeparsonsbusiness-cloud/Trailclaim. For automatic production deployments, connect Vercel to this repository and select main. Vercel uses the static export settings in vercel.json.

On iPhone, open the production URL in Safari and choose Share → Add to Home Screen. On Android, open it in Chrome and choose Install app or Add to Home screen. If the previous icon is cached, remove the old shortcut and add it again.

## Photography

The supplied screenshots informed the visual direction. Landscape photos are bundled locally from Unsplash (https://unsplash.com/license).

- assets/autumn.jpg · https://images.unsplash.com/photo-1508264165352-258db2ebd59b

- assets/backdrop.jpg · https://images.unsplash.com/photo-1469474968028-56623f02e42e

- assets/coast.jpg · https://images.unsplash.com/photo-1500375592092-40eb2168fd21

- assets/desert.jpg · https://images.unsplash.com/photo-1509316785289-025f5b846b35

- assets/forest.jpg · https://images.unsplash.com/photo-1473448912268-2022ce9509d8

- assets/sierra.jpg · https://images.unsplash.com/photo-1472396961693-142e6e269027

- assets/snow.jpg · https://images.unsplash.com/photo-1506905925346-21bda4d32df4
