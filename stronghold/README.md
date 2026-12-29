# Stronghold in Trailclaim

See the [product design and roadmap](DESIGN.md) for the decisions from the nine design interviews, the current build boundary and the next milestones.

The Castle destination is enabled in the **stronghold** EAS profile on the **stronghold-testflight** channel. Existing builds keep their preview. This beta uses the signed-in account, its active park on first open, the current park weather, and a private versioned save. The first sync needs connectivity. The iOS and Android maps use the illustrated SVG renderer. WebGL2 and the battery saver view are available on web. Both platforms include an optional 3D viewer for individual buildings.

## Check a build

1. Sign into Trailclaim. Open Castle from the home map or Profile, plant the banner and finish the introductory raid. Use the Trailclaim arrow to leave. Reopen and check your saved buildings.
2. Scan a rock from Rocks. Confirm and save it. The Trophy Case shows the Stronghold receipt. Open Castle and find the observation in Lodge → Museum. Open Forge and spend materials. Return to the Trophy Case to verify the specimen remains.
3. Use the scanner during a curated hike. Finish the hike and sync. Open Castle again. The server checks the verified route, capture time, and proximity to the GPS track. Unverified live observations wait up to 48 hours for a matching hike before off-trail settlement. A custom outing uses off-trail rewards.
4. Capture a photo offline and reconnect. Check that the original account's queue drains only after a successful save, then reopen Castle twice and confirm a single reward. New entries carry a stable UUID and owner. Unattributed queues from older versions stay on the device and are excluded from automatic sync.
5. On a second device, verify the cloud save. Test simultaneous changes offline. A stale save requires choosing which version to keep. Change accounts and confirm separate journals, balances and queues.

## Campaign acceptance checks

- With a new account, name your settlement and choose a banner. Place a tower, bank the stone, then scout. Confirm the clock waits for deployment. Try each approach on different runs.
- End the first raid early. Check that a free retry is available and no supplies appeared or disappeared. Defeat the guards and take the Keep. Confirm the primary victory action leads directly to construction.
- Close the result, minimize the mission, and return to the map. Reopen Castle and tap the mission card. Place the barracks, muster the guard and build five walls. Confirm an existing barracks or wall counts toward the mission.
- Confirm the first counterattack waits for the player, leaves Adventure mode intact and has a wave with a ram. Use Call reserves, then Volley and Fire at ram. A successful defense credits 100 test Trail Gold and 150 XP once. Replay from the log and check balances again.
- Inspect and upgrade the Keep. Wait for expansion and scout the first new target. Reopen Castle after a scan and check the summary. Collect all should move only pending stock. It must never re-credit the scan.
- Open a pre-campaign save. Buildings, resources, appearance, receipts and old replays must survive. Reaching an old completed tutorial should go directly to fortification. Switching accounts should show only that hiker’s settlement.
- For device testing, record a hike, launch Castle, background the app, lock and unlock the phone, and return to Trailclaim. Confirm tracking continued and the back and scanner buttons are reachable with larger text.

## Settlement and device checks

- Tap the Keep badge at the top left and choose a building, then **View 3D model**. Drag across the model, use both turn buttons and preview the next level. Check the HP change and expanded Keep territory. Return to the building and confirm the level and balances stayed the same.
- Start an upgrade and close the card. Watch the scaffolding, timer and completion, then confirm it finished once. Try resuming midway and after the deadline. A save made before this feature still uses its original finish time.
- Follow a worker to the quarry or mill. Move a building, add walls and turn the camera. Workers can stop visiting a sealed site. Their cargo is decorative and has no effect on production, bank balances or receipts.
- Compare **Settings → Kingdom settings → Reduce motion** with the device's motion preference. Both should stop ambient movement. Timers, tapping, manual camera controls and combat remain available. Check battery saver separately.
- On a physical iPhone, compare responsiveness and thermal load when opening and turning a level 5 Keep, returning to the village and locking the screen during a recorded hike. The native board pauses drawing in the background and during the model view. The hike and save services remain with Trailclaim.

The viewer projects shared building geometry into SVG, using a depth partition computed when the building or its appearance changes. This gives a small, interactive test of 3D on native devices. A full native 3D map and device performance benchmarks remain open.

## Boundaries

The scanner service attests the primary image digest, proposed names and confidence. The database matches a saved observation under the same authenticated user before granting materials. Unsupported names and confidence below 60 remain collectible. Byte-identical photos pay once per account. This does not detect every visually similar photo. A first recognized discovery earns the normal 100 on a qualifying hike or 25 off trail plus 150. Repeat yields are halved and rounded down.

Pre-rollout verified trails contribute miles, regional stamps, travel chests and a capped founder grant. Historical observations require a photo, confidence of 80 or higher and a matching verified track. Up to ten receive 25 each. Private photo URLs come from the owner’s existing collection at display time. No image, photo path or exact point is returned by the game RPC. The game never deletes or trades a specimen.

The ledger and gross earnings counters are server-owned. Forge spending and solo progress are in revisioned private snapshots. Never use player snapshots as authority for real purchases, competitive balances or trades. The store uses test currency. There are no charges. Shared-world services and billing remain separate work.

## Verification

Run `npm ci`, `npx tsc --noEmit`, `node --test tests/stronghold/*.cjs` and `node tests/stronghold/postgis.mjs`. The SQL fixture loads PostGIS locally with invented accounts and points. It requires no customer data or keys. The migration expects the current parent database and its public PostGIS extension. The early schema.sql snapshot alone is insufficient. Production rollback of the UI can use a build with the feature flag omitted, leaving saves and receipts intact.
