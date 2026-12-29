# Trailclaim · Stronghold

**Product and game design, settlement and campaign build • December 2026**

> Build a mountain kingdom, protect it and let the places you explore shape its history.

Castle is part of Trailclaim. A hiker has one account, profile, Trophy Case, friend graph and membership. The Castle destination should work as an enjoyable strategy game on a rest day. A walk, scan or hike should change something the player can see or do on their next visit.

## What is playable

| Area | This build | Further work |
|---|---|---|
| Castle | Account saves, regional settlement, banner, named guide, skippable opening, mission card | Cinematic map entry, recorded dialogue, full advisor |
| Campaign | Caravan raid, two-wave defense, Keep expansion and three home-region targets | Full story, bosses, conquest and additional regions |
| Combat | Visible guards, two approaches, reinforcements, targeting, volley, reserves and replays | Veterans, heroes, formation control, rescue and retreat |
| Outdoors | Verified reward receipts, private Museum, crafting, recent supply summary | Revised reward table, extended field journal, provenance and museum rooms |
| Settlement | Villagers follow open paths, carry regional goods and tend the tree. Construction has visible phases and supports offline completion. | Additional jobs, interiors and architectural eras |
| Rendering | Illustrated native map, web 3D, rotatable 3D building previews, lighting, weather, reduced motion and battery saver | Physical device profiling before a full native 3D map |
| Economy | Solo progression and simulated shop | Server-authoritative competitive resources, billing and entitlements |
| Social | Trailclaim profile and existing friends, simulated game neighbors in solo mode | Live crews, cooperative sieges and real opponent matching |

Everything beyond the playable column is product direction or a balancing target. Prices, timing and future rewards require testing. Implementation order is at the end.

## 1 · Player problem

The old tutorial stopped as soon as the raid ended. Players who were curious and liked planning attacks saw an undefended camp, then five destinations with no clear goal. Make the victory itself the reason to keep playing. At every break in a session the player should be able to explain the objective, the next action and the expected payoff.

The critical test is a first-time player returning from battle without help. Watch where they tap. Ask what they are protecting and why. Record how many start a meaningful action within two minutes. Reopening menus repeatedly after a win is a signal to simplify.

## 2 · Motivation and identity

- The long game combines a growing castle, campaign territories, geological collections and bosses. Regional competition stays optional.
- A two-minute visit covers collection and an upgrade. A ten-minute visit fits a chapter objective and battle. A longer session supports base design and exploration.
- Explorer recognizes real adventures. Geologist recognizes identified specimens and mastery. Commander recognizes building, defending and combat. Combine earned accomplishments into profile prestige with a transparent breakdown. Keep verified mileage and discovery history independent of purchases.
- Ranger Rowan is warm, practical and sometimes funny. First show a future stronghold, then a small clearing. Over time Rowan helps decode a map to the First Stronghold. Keep fictional lore out of scientific descriptions.

## 3 · Settlement design

Teach one action at a time. Each major unlock needs an example, a reason to use it and a clear next target. Honor buildings and materials already owned. Free movement, suggested placement, layout saves and defense testing support experimentation. Add wall drawing, undo and automatic arrangements later.

| System | Existing set | Candidate expansion |
|---|---|---|
| Economy | Keep, quarry, timber mill, vault | Gold mine, warehouse, cottages, visiting merchant |
| Military | Ranger Barracks, Crew Hall | Armory, hospital, siege workshop, hero lodge |
| Defense | Stone Wall, watchtower, catapult | Gates, traps, moats and guard posts |
| Regional | Sierra Granite Bastion, Ohio Flint Brazier Tower, Desert Obsidian Obelisk, PNW Mist Totem | Additional regional variants and appearances |
| Travel | Caravan Post, map, expedition chests | Scouts, linked outposts and automatic supply routes |
| Collections | Museum and Forge screens | Interactive interiors, mineral research and exhibits |

Launch with a small functional roster. Grow toward 40+ building types including optional decorations. Workers distribute jobs automatically. Cottages can expand population and capacity. Avoid adding hunger or individual schedules to the player's task list.

The current Keep has five levels. Its starting board is 12 × 12, expanding four tiles per level. Upgrade costs and production live in [game.ts](src/game.ts). Initial stock is 300 and 260 of the local pair plus a capped founder grant. Basic construction consumes the listed primary amount and 60% rounded up of the secondary material. Regional structures require imports. The eventual architecture progresses from camp to frontier, fortress, citadel, kingdom and legendary stronghold across 20+ levels. Preserve existing saves during expansion.

Early work should finish in seconds. Increase timers through minutes to hours as alternative activities appear. Give two builders early, with up to five permanently earnable. Use prototypes to validate long timers and storage caps before investing in paid accelerators.

## 4 · Real-world journey

A confirmed observation belongs to the account's Trophy Case. Castle reads an owner-scoped projection of that collection. Spending crafting inventory must never change an observation. Tile and battle screens should offer an obvious way back to hiking. Never interrupt a recording with game alerts.

1. Capture a live image. Explain the proposed identification, confidence and uncertainty. Only credit an eligible observation once it is saved.
2. Show material, bonus, verification status and one useful consequence. Use a short acknowledgment on repeats. Offer a larger skippable celebration on new finds.
3. Let the hiker keep hiking. On sync, show what arrived, what is pending and what can now be made. Keep returning to Castle optional.
4. The Museum keeps original photos and discovery details. Default to private locations. Public exhibits require deliberate sharing and cannot include precise coordinates or private photo credentials.

### Reward rules

The [integration notes](README.md) describe the live rules. A first recognized river cobble can yield 100 plus 150 on a qualifying hike, or 25 plus 150 off trail. Pending bonuses wait for verification. A masonry kit costs 100 Cobblestone for four wall sections. The current [Forge recipes](src/journey.ts) include quarry lenses, copper fittings, dye, tools, mortar, geodes, crests and fossil casts.

Proposed base yields for playtesting before bonuses follow. These numbers do not change the deployed ledger.

| Material family | Off trail | Verified hike | Role |
|---|---:|---:|---|
| Cobblestone, sandstone | 25 | 100 | Walls and construction |
| Granite, limestone | 30 | 125 | Defenses and mortar |
| Quartz, iron ore | 20 | 80 | Tools and production |
| Basalt | 35 | 150 | Reinforcement |
| Slate | 25 | 100 | Roofs and armor |
| Obsidian | 15 | 60 | Elite equipment |
| Amethyst | 10 | 40 | Commander equipment |
| Geode | 1 | 3 | Mineral processing |
| Fossil | 1 | 2 | Research and exhibits |

Map variants to families while preserving the real identification. Give confident unclassified rocks a basic material path after validation. Use game rarity based on geological family, region and collection progress. Distinguish it from scientific rarity and market value. Route uncertain cases to review.

Target 6–12 hours of production for a productive hike. Model daily repeat yields at 100%, 75%, 50%, 25% and then 10%, with partial recovery on new verified trails and a daily economic cap. Exact duplicate photos pay zero. Introduce diversity sets, personal goals and regional quests. Keep discovery recording available even after reward caps. Make new regions accessible through gameplay, with provenance reserved for actual finds. No removal of specimens, trespassing or unsafe travel required.

## 5 · Combat contract

Rangers provide ranged cover. Axemen absorb damage. Rams breach walls. Hounds seek supplies. Trebuchets attack from distance. The four regional champions are Granite Golem, Flint-Spark Archer, Obsidian Stalker and Mist Warden. Expand toward specialized infantry, engineers, medics and geological champions only when counters are understandable.

Deploy from the marked edge. Troops fight automatically. Tapping a building tile marks a priority target. Nearby enemy soldiers can intercept. Rally increases speed and attack rate by 25% for six seconds. Barrage damages a group. The simulation runs at 20 ticks per second and records the layout, seed, orders, deployment and abilities for replay. Preserve old recording behavior when a new encounter rule is introduced.

| Encounter | Goal | Failure |
|---|---|---|
| Bandit Outpost | Destroy Keep and defeat the guards including reinforcements after 7 seconds, within 45 seconds | Restore loaned patrol and offer assisted retry |
| River pass | Keep standing after two waves, up to 26 seconds, second wave at 11 seconds | Preserve layout and stock, offer two more archers |
| Standard raid | One star for half the base, two for the Keep, three for clearing | Reward recovered supplies. Current deployed troops leave the squad |
| Optional Conquest | Protect uncollected production | Limit exposure to 15% of uncollected stock and shield for 12 hours |

Continue toward surviving troops returning, wounded soldiers recovering automatically and veterans. Add a customizable commander and supporting heroes with original equipment. Plan quick raids, story battles, defense, bosses and practice before survival, friendlies, competitive raids and cooperative sieges. Use asynchronous bases first. Keep shared virtual territories separate from real trail ownership and home locations.

## 6 · Opening and campaign script

Timing is a pacing target. Let confident players move faster. Preserve a skip path and a readable equivalent for every voice line. The current sequence starts with the Keep, quarry, mill and vault already placed. The complete introduction will let players direct more of their construction.

| Moment | Rowan or scene direction | Player action and exit state |
|---|---|---|
| First 25 seconds | A glimpse of a thriving castle, then a ridge in the player's region. “Every great kingdom begins with a single discovery.” | Skip or establish the settlement. Never request a second account |
| First minute | “The quarry and mill are running. I saw bandit tracks by the river.” | Name the settlement, choose a banner. Show eligible previous trail credit |
| Minutes 1–4 | “A tower will cover the crossing.” Highlight an open tile. “Our quarry keeps working while you’re away.” | Place a free tower, collect supplies. Show what came in and where it landed |
| First raid | “Bandits stole our supplies.” Show two visible guards, a watchtower and a wall. | Choose the west path with Axemen or the east gate with a Ram. Deploy Rangers. Mark a target, rally or call barrage. Free retry on a loss |
| First win | “I found the Bandit King’s map. His raiders are following us home.” | Award supplies once. Primary action starts barracks placement. Returning home shows the same objective |
| Fortification | “Two Rangers and an Axeman will stay here to protect your Keep.” | Muster three guards for 21 secondary supplies. Confirm five wall placements. Existing buildings count |
| Geological choice | “A hundred Cobblestone makes four wall sections. Your find stays in the Museum.” | Build locally, visit the Forge or scan a specimen. No mandatory outdoor task |
| First defense | “The second wave brings a ram.” Highlight the crossing. | Start on demand. Fire a volley and call reserves. Failed attempts leave the settlement untouched |
| First expansion | “I spotted another fort up the ridge.” | Award 100 Trail Gold and 150 Stronghold XP once. Inspect the Keep, upgrade to level 2, scout a regional rival |
| First return | Explain actual changes since last visit | Summarize unclaimed production after 15 minutes and newly verified rewards on earlier returns. Do not pay again when the summary is opened |

The mission card minimizes, reopens and reads progress from the same save as the board. No extra claim is required to advance. From settings, offer Rowan’s guidance. Later advice should rank actionable work by cost, threat and currently available resources. Insufficient materials should always lead to a useful alternative.

### Story roadmap

The first build combines founding and the first rescue into Chapter 1. Each future chapter should be tested as a short chain with optional side quests. No calendar gates.

| Chapter | Mission sequence | Payoff |
|---|---|---|
| 1 · The stolen supplies | Found, defend the crossing, gather, recover caravan | Barracks |
| 2 · The approaching storm | Muster, fortify, repel retaliation | Safe river pass |
| 3 · The northern frontier | Expand the Keep, beat three home-region rivals | Regional map control |
| 4 · Secrets beneath the earth | Investigate mine, identify materials, craft a tool | Geological specialization |
| 5 · The forgotten expedition | Find trail markers, recruit a companion, equip commander | Hero abilities |
| 6 · The Bandit King | Cut supply routes, assemble siege force, survive reinforcements | First major boss and northern valley |
| 7 · Beyond the mountain pass | Scout new terrain, establish outpost | Regional imports |
| 8 · The Iron Legion | Counter armor, breach Ironjaw’s gate | Siege upgrades |
| 9 · The crystal caverns | Map tunnels, defeat shield towers and Crystal Warden | Mineral mastery |
| 10 · The Obsidian Order | Counter artillery, assault the Obsidian Queen | Ancient map fragments |
| 11 · A kingdom united | Supply allies, share defense, cooperative siege | Crew stronghold |
| 12 · The First Stronghold | Decode the map, overcome the Ancient Sentinel, restore the site | Prestige with progress preserved |

The current Chapter 4 card offers field tasks and exploration while the next story arc is developed. A typical first week should progress from founding to expansion, crafting, leadership, scouting, preparation and the first boss. Missing a day never erases progress.

## 7 · Reasons to return

- Give players a single useful report on return. Add workers, training, recovery, new arrivals, expeditions and merchant visits only when corresponding events have actually occurred.
- Target storage at 12, 24 and 48 hours as settlements grow. The prototype currently caps uncollected amounts with a vault. Model the supply economy before extending durations.
- Three personal daily objectives, five weekly and one monthly expedition. Exchange outdoor tasks for accessible indoor alternatives. A seven-claim calendar pauses on missed days. Weekly gear and guaranteed milestones complement rare free encounters.
- Expeditions span a short forest patrol to an overnight ruins survey. Choose a scout or commander, companion, equipment and route. Virtual rewards cannot produce a personal specimen. Regional outposts eventually contribute to a shared empire with automatic management.
- Spring ruins, summer journeys, autumn trade and winter siege themes. Return seasonal cosmetics. Keep expeditions and personal milestones available without purchases.
- Hiking crews pool miles, discoveries, battles and construction. Emphasize cooperative chests, friend museums, defense help and opt-in competitions. A shared crew castle is a longer-term goal.
- Legacy begins with founding, first victories, selected discoveries and era upgrades. Plan a durable, private timeline with user-selected snapshots for Year in Review. The prototype's bounded game log cannot serve as a permanent archive. Preserve deletion and privacy choices.
- Notifications default to quiet during active hikes. Offer category switches, quiet hours, bounded frequency and no penalty for ignoring a message.

## 8 · One Trailclaim economy

Keep hiking, basic identification, collecting, core campaign, crews and earned progression accessible for free. No launch advertising. Treat the following US prices as research targets. Do not configure paid products during the gameplay beta.

| Product | Test offer |
|---|---|
| Trailclaim+ | $9.99 monthly or $79.99 annually across the app. Include the active Stronghold Pass, advanced outdoor features, 500 monthly Gems and customization. Reconcile against hosting, map and identification costs |
| Season pass | $7.99 per season for nonmembers. Free and paid tracks across 50 levels. Credit earned progress retroactively. Prevent overlapping charges |
| Founder pack | $2.99 once, after the first successful defense. Clearly list contents |
| Trail Gems | 100 for $0.99, 550 for $4.99, 1,200 for $9.99, 2,600 for $19.99 and 7,000 for $49.99 |
| Market | Preview themes, banners, outfits, companions and decorations before purchase. Test $0.99 to $14.99 |
| Boosts | Test 50 Gems for 24 hours of double Commander XP. Offer earned equivalents, activation control and clear duration |

The current local Trail Gold shop is simulated. Never convert its balance or test receipts into paid currency. Before enabling StoreKit, implement verified transactions, a server-owned balance and idempotent entitlement grants, restoration, refunds and cancellation handling. Separate sandbox from production. Verify across devices and accounts. Use local storefront prices and transparent spending controls. No purchased random drops, paid-only competitive power, bought discoveries or mileage. Normalize competitive power and test matchmaking before ranked play.

Measure tutorial funnel, return rate on days 1/7/30, next meaningful action within two minutes of a win, first defense completion, cross-use of hiking and Castle, scanner cost per saved find, recurring revenue and churn. Keep event payloads free of raw location, photo and private text. Evaluate conversion alongside retention and player sentiment. Product ambition is international scale. Physical field kits and merchandise are years out.

## 9 · Craft and technical direction

Use pine, parchment, weathered brass, warm timber and regional geology. Aim for a living miniature landscape. Introduce visitor paths, citizen jobs, local light and weather, construction phases, clear enemy silhouettes and readable impact feedback. Provide a daylight option, reduced motion, legible contrast, large targets and separate audio preferences. Plan original scoring, environmental sound, spoken greetings and voiced chapter scenes with subtitles.

Retain the illustrated native renderer during a real-device 3D trial. Load heavy graphics only inside Castle. Preserve active hike recording and release game resources on exit. Compare illustrated and stylized 3D for thermal load, energy use, memory, input latency, startup and frame pacing. Test an expedition saver mode at 20–30 FPS, balanced at 30 and high at 60 on capable devices. Test with a recorded hike in progress, screen lock, low battery, offline return and denied permissions.

Provide strategic, village and empire views. Keep drag, pinch, rotate and recenter accessible. Plan gradual scene transitions from Trailclaim's home map, then interactive Museum, Forge and Keep interiors with quick actions. Photo mode hides controls and private data. A player chooses what to share.

## Delivery and release checks

1. **Current milestone.** Validate the caravan, replay, wall placement, loss-free defense, Keep upgrade and returning mission on a phone. Try a returning account with existing buildings. Verify that a player knows what to do without external guidance.
2. **World quality.** Test the 3D building viewer, motion settings, construction and weather on real devices. Compare frame pacing, memory and battery use with the illustrated village before expanding the prototype.
3. **Geology and growth.** Simulate revised rates, test offline reconciliation, then add provenance, personalized collections, interiors, architectural eras, layouts and expanded land.
4. **Campaign and return.** Expand story, tactical controls, heroes, companions, expeditions, lasting history, seasonal variety and accessibility.
5. **Trust and social play.** Make progression authoritative before trading, competition or paid benefits. Add asynchronous opponents and opt-in crews. Test abuse and privacy boundaries.
6. **Commerce and expansion.** Stage sandbox purchases, validate value and fairness, then consider release, seasons, outposts and international expansion.

Read [the integration guide](README.md) for commands and the live backend boundary. The private kingdom belongs to its authenticated owner. Keep receipts separate from the revisioned snapshot, use one account-scoped pending queue, and never apply a stale write over a newer device. TestFlight uses the isolated stronghold-testflight channel. No changes to production distribution are required for this milestone.
