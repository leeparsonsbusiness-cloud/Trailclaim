# Trailclaim — Design Doc v1
Dec 14, 2026. Source of truth. New ideas get filed here, not carried in Lee's head.

## One-liner
A gamified hiking app: claim trails on a 3D map, scan and collect real rocks, build a castle on your home territory, raid other terrains for materials.

## Audience
Casual hikers + rockhounds/collectors. Not gamers-first. Rock ID must be genuinely good; rarity earned and location-true; game welcoming.

## Timeline / goal
$10,000 generated from something started and followed through. March 2027 soft; June/July 2027 acceptable. Build a proper business, not a quick flip.

## Core loop
Hike → claim trail segments (map lights up permanently) → scan rocks → collection grows → rocks feed the game → trading creates value → store sells rocks/items → revenue.

## Pillars
1. **Territory map** — GPS snaps to real trail segments; permanent lit map; Park & Range % completion; 90-day elevation leaderboards (Range Crowns); GPS summit check-ins; shareable 3D flyover cards; public profiles (yourapp.com/@user). Offline-first.
2. **Rock collection (trophy case)** — At trailhead, tap Start → popup: "rocks found in this area, be on the lookout" (scavenger hunt checklist). Scan rocks during hike (photo + GPS, AI identification) → added to personal collection on profile. Color-coded rarity tiers (common / rare / super rare, exact tiers TBD). **Collection is sacred and separate from game inventory — losing game materials never touches the collection.**
3. **The game (gamified version)** — Castle on home territory (claimed trails). Starter materials so everyone builds a basic castle immediately. Characters (knights/golems) running around; fully gamified world, not rocks+castle only. Raid other terrains for their materials; lose = lose some game materials. Merge/evolve duplicates into stronger forms. Battler elements via raids. Trading between users. Store: rocks, items, gacha-style randomized packs (no cash-out; disclosed odds).
4. **Profiles** — collection showcase, claimed territory, completion %, castle. Identity people show off and compare.

## Monetization (to design)
Store (rocks/items/packs), possible founding pass, possible premium tier. No cash-out ever.

## Tech sketch (from Gemini chat)
Expo (React Native) + TypeScript; Next.js web companion; MapLibre GL + OpenStreetMap + Terrarium elevation; Supabase/PostGIS trail snapping; HealthKit/Health Connect/GPX import; offline recorder. Strava data restricted for leaderboards — avoid.

## Build tools — NOT Grok for building
Grok demoted to backend/bots. Building moves to stronger coding tools (see tools plan in chat, Dec 14).

## Open questions
Rarity tiers; rock ID provider/accuracy; game combat format; character design; pricing; pilot region (Angeles National Forest in prototype); name final? (Trailclaim, ex-Grokbot, Lee likes it); mother co-creator story/role.
