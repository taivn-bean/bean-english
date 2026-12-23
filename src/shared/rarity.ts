// Game-style rarity tiers for stickers, avatar frames and the streak flame.
// Pure module (no runtime imports) so unit tests run it under plain Node.
// Colours live in styles.css (`--tier-<id>-*`, mapped to `--tier-*` by `[data-tier]`), names in i18n `rarity.<id>`.

/** Ascending: white → green → blue → orange → gold → red. Ids never change (stored in avatar.frame). */
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'] as const
export type Rarity = (typeof RARITIES)[number]

export const rarityRank = (r: Rarity) => RARITIES.indexOf(r)
export const isRarity = (v: unknown): v is Rarity => RARITIES.includes(v as Rarity)

/** Static light sweep from rare up; animated holo from legendary up (CSS, off with reduced motion). */
export const hasShine = (r: Rarity) => rarityRank(r) >= rarityRank('rare')
export const hasHolo = (r: Rarity) => rarityRank(r) >= rarityRank('legendary')

/** Highest tier in a list (null when empty). */
export function highestRarity(list: Iterable<Rarity>): Rarity | null {
  let best = -1
  for (const r of list) best = Math.max(best, rarityRank(r))
  return best < 0 ? null : RARITIES[best]
}

/** Streak milestones (toast + stickers). */
export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 365] as const

/** Flame colour by streak length: white at 3 days … red at 100 (365 stays red, with extra glow). */
const STREAK_TIERS: [number, Rarity][] = [
  [100, 'mythic'],
  [60, 'legendary'],
  [30, 'epic'],
  [14, 'rare'],
  [7, 'uncommon'],
  [3, 'common'],
]
export const streakTier = (days: number): Rarity | null => STREAK_TIERS.find(([n]) => days >= n)?.[1] ?? null

/** Largest milestone ≤ days (0 if none). */
export const streakMilestone = (days: number) => [...STREAK_MILESTONES].reverse().find((n) => days >= n) ?? 0
