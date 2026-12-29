# Stronghold in Trailclaim

The Castle destination is enabled in the **stronghold** EAS profile on the **stronghold-testflight** channel. Existing builds keep their preview. This beta uses the signed-in account, its active park on first open, the current park weather, and a private versioned save. The first sync needs connectivity. The iOS and Android builds use the illustrated SVG renderer. WebGL2 and the battery saver view are available on web.

## Check a build

1. Sign into Trailclaim. Open Castle from the home map or Profile, plant the banner and finish the introductory raid. Use the Trailclaim arrow to leave. Reopen and check your saved buildings.
2. Scan a rock from Rocks. Confirm and save it. The Trophy Case shows the Stronghold receipt. Open Castle and find the observation in Lodge → Museum. Open Forge and spend materials. Return to the Trophy Case to verify the specimen remains.
3. Use the scanner during a curated hike. Finish the hike and sync. Open Castle again. The server checks the verified route, capture time, and proximity to the GPS track. Unverified live observations wait up to 48 hours for a matching hike before off-trail settlement. A custom outing uses off-trail rewards.
4. Capture a photo offline and reconnect. Check that the original account's queue drains only after a successful save, then reopen Castle twice and confirm a single reward. New entries carry a stable UUID and owner. Unattributed queues from older versions stay on the device and are excluded from automatic sync.
5. On a second device, verify the cloud save. Test simultaneous changes offline. A stale save requires choosing which version to keep. Change accounts and confirm separate journals, balances and queues.

## Boundaries

The scanner service attests the primary image digest, proposed names and confidence. The database matches a saved observation under the same authenticated user before granting materials. Unsupported names and confidence below 60 remain collectible. Byte-identical photos pay once per account. This does not detect every visually similar photo. A first recognized discovery earns the normal 100 on a qualifying hike or 25 off trail plus 150. Repeat yields are halved and rounded down.

Pre-rollout verified trails contribute miles, regional stamps, travel chests and a capped founder grant. Historical observations require a photo, confidence of 80 or higher and a matching verified track. Up to ten receive 25 each. Private photo URLs come from the owner’s existing collection at display time. No image, photo path or exact point is returned by the game RPC. The game never deletes or trades a specimen.

The ledger and gross earnings counters are server-owned. Forge spending and solo progress are in revisioned private snapshots. Never use player snapshots as authority for real purchases, competitive balances or trades. The store uses test currency. There are no charges. Shared-world services and billing remain separate work.

## Verification

Run `npm ci`, `npx tsc --noEmit`, `node --test tests/stronghold/client.cjs` and `node tests/stronghold/postgis.mjs`. The SQL fixture loads PostGIS locally with invented accounts and points. It requires no customer data or keys. The migration expects the current parent database and its public PostGIS extension. The early schema.sql snapshot alone is insufficient. Production rollback of the UI can use a build with the feature flag omitted, leaving saves and receipts intact.
