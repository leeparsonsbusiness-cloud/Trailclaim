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

Create an empty GitHub repository. From the extracted project directory, replace OWNER with the account or organization name.

```sh
git init -b main
git add .
git commit -m "Build Trailclaim Sprint 1"
git remote add origin https://github.com/OWNER/trailclaim.git
git push -u origin main
```

In Vercel choose Add New → Project, import that repository, keep the root at the project directory and choose Other. vercel.json sets the build command to `npx expo export -p web` and output to `dist`. Deploy. No environment variables are needed. Test the resulting URL on Safari and Chrome. Subsequent pushes to main update production.

## Photography

The supplied screenshots informed the visual direction. Landscape photos are bundled locally from Unsplash (https://unsplash.com/license).

- assets/autumn.jpg · https://images.unsplash.com/photo-1508264165352-258db2ebd59b

- assets/backdrop.jpg · https://images.unsplash.com/photo-1469474968028-56623f02e42e

- assets/coast.jpg · https://images.unsplash.com/photo-1500375592092-40eb2168fd21

- assets/desert.jpg · https://images.unsplash.com/photo-1509316785289-025f5b846b35

- assets/forest.jpg · https://images.unsplash.com/photo-1473448912268-2022ce9509d8

- assets/sierra.jpg · https://images.unsplash.com/photo-1472396961693-142e6e269027

- assets/snow.jpg · https://images.unsplash.com/photo-1506905925346-21bda4d32df4
