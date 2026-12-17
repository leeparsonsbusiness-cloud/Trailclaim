# Trailclaim · Sprint 2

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

## Sprint 2 test loop

1. Choose Alpine Snow, continue and tap Trailhead. Select Mount Baden-Powell. Check the gold preview, elevation, sample conditions and mineral guide.
2. Start Hike. The web simulation follows the illustrative route over 60 seconds. Pause and resume. Open Scan Rock and optionally choose a photo. Match a sample by sight. A second tap on that mineral removes it. Photos are never uploaded.
3. Wait for the end prompt or tap Finish for an early manual finish. Save hike. The summit result shows your actual demo time, distance, observations and park change. Open Share card and download the 1080 × 1350 PNG. Return to Territory.
4. Open Trailhead → Search / Switch Park. Find Ohio, select Cuyahoga Valley and hike Ledges Trail. Save to see Trail Complete. Repeating a trail does not earn additional local percentage.
5. Try Record New Trail with a name. Custom recordings appear in Profile and do not affect pilot park percentages. Reload to check persistence.
6. On Expo Go, grant foreground location permission. Walk outdoors, keeping the app open. The gold trace reflects accepted GPS fixes. The dashed distance gauge is an estimate against the planned mileage. Pausing stops location collection. When access is unavailable, enable location in Settings and tap the GPS status to retry, or go back to discard.

### Data boundaries

Pilot trails, weather, conditions, elevation profiles and relief are mock data. Do not use the maps for navigation. The offline badge describes the bundled guide. Web requires an initial network load. A manual finish records a local result, including early finishes. Local park progress counts unique pilot routes, including simulations, separately from the sample 42% home indicator. No server claims are issued. Location coordinates are converted to a relative drawing before saving. The local journal stores observations only. Neither the permanent trophy case nor game inventory receives any entries.

## Project layout

```text
App.tsx                         preferences, safe area, navigation
app/{index,+html}.tsx           Expo Router entry and static web document
assets/{autumn,backdrop,coast,desert,forest,sierra,snow}.jpg
assets/{kiosk,rocks}.png and assets/terrain.jpg   generated still assets
public/                         home screen icons and standalone web manifest
components/{Brand,Scene}.tsx    compass, plate slot, path and particles
screens/OnboardingScreen.tsx    first visit and switching
screens/HomeScreen.tsx          hotspots and drawer
screens/Destinations.tsx        profile, field guide, summit notes and previews
screens/{Trailhead,Completion}.tsx  park search, kiosk, hike controls and summary
components/{Topo,Field,ComparePhoto}.tsx  terrain, UI and field matching
components/exportCard{,.web}.ts   native sharing and browser PNG download
data/{hikes,useHike}.ts         illustrative routes, GPS and demo clock
data/Journal.tsx                device-local outing history
theme/tokens.ts                 colors and fonts
types/schema.ts                 client data contracts
data/{biomes,seed}.ts           six plates and pilot parks/trails
supabase/schema.sql             draft PostGIS tables and read policies
app.json  vercel.json  tsconfig.json
package.json  package-lock.json  .gitignore  README.md
dist/                           generated static export, ignored
```

The 42% value is a design sample. Trail conditions and distances are illustrative. Rock sightings are for observation only. No field verification or collection permissions are implied. No backend runs in Sprint 2. Use data/seed.ts as mock fixtures. Review schema.sql before applying to an empty Supabase project. Real rock records are permanent observation trophies. The empty game table has no client access or connection to those records.

## GitHub and Vercel

Production is [Trailclaim on Vercel](https://trailclaim.vercel.app/). The source repository is leeparsonsbusiness-cloud/Trailclaim. For automatic production deployments, connect Vercel to this repository and select main. Vercel uses the static export settings in vercel.json.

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
