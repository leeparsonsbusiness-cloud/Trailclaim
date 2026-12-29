import type { Save } from './game'
import { free, keepLevel, lands, type Fort, type Kind, type Tile } from './catalog'

export type Campaign = {
  outpost: boolean
  guard: number
  held: boolean
  victories: string[]
  retries: number
  compact: boolean
}
export const campaign = (cleared = false): Campaign => ({
  outpost: cleared,
  guard: 0,
  held: false,
  victories: [],
  retries: 0,
  compact: false,
})

// Existing saves keep their earned unlocks. A completed or dismissed old tutorial
// starts at retaliation, with its original barracks and every existing wall counted.
export function restoreStory(s: Save) {
  if (s.campaign) return
  s.campaign = campaign(!s.tutorial)
  for (const r of s.log) {
    if (!r.defense && r.stars > 0 && !s.campaign.victories.includes(r.opponent.id))
      s.campaign.victories.push(r.opponent.id)
  }
}

export const banners = ['#ffc653', '#9fe2ef', '#f77b50']
export const countWalls = (f: Fort) => f.buildings.filter((b) => b.kind === 'wall').length
export const hasPost = (f: Fort) => f.buildings.some((b) => b.kind === 'barracks')
export const ready = (s: Save) =>
  s.campaign.outpost && hasPost(s.home) && s.campaign.guard === 3 && countWalls(s.home) >= 5
export function suggested(f: Fort, kind: Kind): Tile | undefined {
  const mid = (f.size || 12) / 2
  if (kind === 'wall') {
    for (const offset of [-1, -2, 0, -3, 1, -4, 2]) {
      const p = { x: mid + 3, y: mid + offset }
      if (free(f, p)) return p
    }
  }
  if (kind === 'barracks') {
    const p = { x: mid + 1, y: mid - 3 }
    if (free(f, p)) return p
  }
}

export type Action =
  | 'tower'
  | 'collect'
  | 'raid'
  | 'barracks'
  | 'guard'
  | 'wall'
  | 'defend'
  | 'upgrade'
  | 'frontier'
  | 'daily'
  | 'explore'
export type Goal = {
  action: Action
  title: string
  tip: string
  button: string
  complete: boolean
  rank?: number
}
export function chapter(s: Save) {
  const f = s.home,
    c = s.campaign,
    walls = countWalls(f)
  const goal = (
    action: Action,
    title: string,
    tip: string,
    button: string,
    complete = false,
    rank?: number,
  ): Goal => ({ action, title, tip, button, complete, rank })
  const list = (number: number, name: string, steps: Goal[]) => {
    const index = steps.findIndex((g) => !g.complete)
    return { number, name, steps, current: steps[index], done: steps.filter((g) => g.complete).length }
  }
  if (!c.outpost)
    return list(1, 'The stolen supplies', [
      goal(
        'tower',
        'Place your Watchtower',
        'Cover the river path. Drag the tower or use the marked tile.',
        'Place here',
        s.tutorial !== 1,
      ),
      goal(
        'collect',
        'Collect from the quarry',
        'Our quarry keeps working while you’re away. Bank its stone before we head out.',
        'Collect',
        s.tutorial !== 2 && s.tutorial !== 1,
      ),
      goal(
        'raid',
        'Recover the caravan',
        c.retries
          ? 'Try sending Axemen first, then Rangers. Your squad is ready for a free retry.'
          : 'Bandits stole our supplies. Defeat the guards and break their Keep to bring the caravan home.',
        'Scout the outpost',
      ),
    ])
  if (!c.held)
    return list(2, 'The approaching storm', [
      goal('raid', 'Recover the caravan', '', '', true),
      goal(
        'barracks',
        'Build the Ranger Barracks',
        'The bandits left tracks by the river. Build a post where our guard can muster.',
        'Place barracks',
        hasPost(f),
      ),
      goal(
        'guard',
        'Train three defenders',
        'Two Rangers and an Axeman will stay here to protect your Keep. Your raiding squad stays ready.',
        'Train the guard',
        c.guard === 3,
      ),
      goal(
        'wall',
        'Fortify the river path · ' + Math.min(5, walls) + '/5',
        'Build five walls in front of the watchtower to funnel raiders into range.',
        'Place next wall',
        walls >= 5,
      ),
      goal(
        'defend',
        'Hold the river pass',
        c.retries
          ? 'I brought extra archers. Call reserves as the second wave arrives.'
          : 'Two waves from the river. Protect the Keep with a volley and call reserves. Start when you’re ready.',
        'Begin defense',
      ),
    ])
  const names = lands[f.region].names
  const building = f.buildings.find((b) => b.kind === 'keep')?.finish
  const goals = [
    goal(
      'upgrade',
      building
        ? 'Expanding your Keep · ' + Math.max(0, Math.ceil((building - s.last) / 1000)) + 's'
        : 'Upgrade your Keep',
      building
        ? 'Your builders are opening the pass. The next target is ' + names[0] + '.'
        : 'A level 2 Keep opens up more land and unlocks the Boulder Catapult.',
      'Inspect Keep',
      keepLevel(f) >= 2,
    ),
    ...names.map((name, i) =>
      goal(
        'frontier',
        'Win at ' + name,
        [
          'Scout the palisade. Train a Ram to break walls or send Rangers around them.',
          'The enemy catapult punishes tight groups. Divide your squad between two approaches.',
          'This fort has a garrison. Save your barrage for the defenders as they emerge.',
        ][i],
        'Scout ' + name,
        c.victories.includes('ai-' + f.region + (i + 1)),
        i + 1,
      ),
    ),
  ]
  if (goals.some((g) => !g.complete)) return list(3, 'The northern frontier', goals)
  return list(4, 'Beyond the pass', [
    goal(
      'daily',
      'Collect the daily chest',
      'Complete any three field tasks today, then claim your Trail Gold.',
      'View quests',
      s.journal.claimed,
    ),
    goal(
      'explore',
      'Explore a new region',
      'Scout a new region for materials to build a signature defense.',
      'World map',
    ),
  ])
}
