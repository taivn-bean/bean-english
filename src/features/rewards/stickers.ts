// Sticker rewards: earned from numbers the app already tracks (no extra storage besides
// "which ones the learner has already seen", so a new one can be celebrated once).
// Pure module (type-only imports) so tests/rewards.test.ts runs it under plain Node.
import type { Rarity } from '@/shared/rarity'

export type StickerStats = {
  /** word cards started */
  studied: number
  /** word cards mastered */
  learned: number
  /** longest streak ever (freeze-aware) */
  bestStreak: number
  /** phrases the child said (kids) / the learner said out loud */
  childSaid: number
  /** phrases marked learned ("ba mẹ đã thuộc" / "đã thuộc") — the adult-friendly track */
  phrases: number
  /** topics with every visible phrase learned */
  topics: number
  /** "Listen & pick" games finished */
  games: number
}
export type StickerKind = keyof StickerStats

export type Sticker = { id: string; emoji: string; kind: StickerKind; need: number; tier: Rarity }

/** Kind order in the album (and inside a kind: easy → hard). Ids never change (they're stored as "seen"). */
export const STICKERS: Sticker[] = [
  { id: 'studied-1', emoji: '🐣', kind: 'studied', need: 1, tier: 'common' },
  { id: 'studied-10', emoji: '🐶', kind: 'studied', need: 10, tier: 'common' },
  { id: 'studied-50', emoji: '🐱', kind: 'studied', need: 50, tier: 'uncommon' },
  { id: 'studied-100', emoji: '🦊', kind: 'studied', need: 100, tier: 'rare' },
  { id: 'studied-250', emoji: '🦁', kind: 'studied', need: 250, tier: 'epic' },
  { id: 'studied-500', emoji: '🐘', kind: 'studied', need: 500, tier: 'legendary' },
  { id: 'studied-1000', emoji: '🦄', kind: 'studied', need: 1000, tier: 'mythic' },
  { id: 'learned-10', emoji: '⭐', kind: 'learned', need: 10, tier: 'uncommon' },
  { id: 'learned-50', emoji: '🌟', kind: 'learned', need: 50, tier: 'rare' },
  { id: 'learned-200', emoji: '🏆', kind: 'learned', need: 200, tier: 'epic' },
  { id: 'learned-500', emoji: '💎', kind: 'learned', need: 500, tier: 'legendary' },
  { id: 'streak-3', emoji: '🔥', kind: 'bestStreak', need: 3, tier: 'common' },
  { id: 'streak-7', emoji: '🌈', kind: 'bestStreak', need: 7, tier: 'uncommon' },
  { id: 'streak-14', emoji: '🌙', kind: 'bestStreak', need: 14, tier: 'rare' },
  { id: 'streak-30', emoji: '🚀', kind: 'bestStreak', need: 30, tier: 'epic' },
  { id: 'streak-60', emoji: '⚡', kind: 'bestStreak', need: 60, tier: 'legendary' },
  { id: 'streak-100', emoji: '🐉', kind: 'bestStreak', need: 100, tier: 'mythic' },
  { id: 'streak-365', emoji: '☀️', kind: 'bestStreak', need: 365, tier: 'mythic' },
  { id: 'phrases-5', emoji: '📗', kind: 'phrases', need: 5, tier: 'common' },
  { id: 'phrases-25', emoji: '📚', kind: 'phrases', need: 25, tier: 'uncommon' },
  { id: 'phrases-100', emoji: '🎓', kind: 'phrases', need: 100, tier: 'rare' },
  { id: 'phrases-300', emoji: '🧠', kind: 'phrases', need: 300, tier: 'epic' },
  { id: 'said-1', emoji: '💬', kind: 'childSaid', need: 1, tier: 'common' },
  { id: 'said-10', emoji: '🗣️', kind: 'childSaid', need: 10, tier: 'uncommon' },
  { id: 'said-50', emoji: '🎤', kind: 'childSaid', need: 50, tier: 'rare' },
  { id: 'said-150', emoji: '🎙️', kind: 'childSaid', need: 150, tier: 'epic' },
  { id: 'topics-1', emoji: '🧭', kind: 'topics', need: 1, tier: 'uncommon' },
  { id: 'topics-3', emoji: '🗺️', kind: 'topics', need: 3, tier: 'rare' },
  { id: 'topics-10', emoji: '🏝️', kind: 'topics', need: 10, tier: 'epic' },
  { id: 'topics-20', emoji: '🌍', kind: 'topics', need: 20, tier: 'legendary' },
  { id: 'games-1', emoji: '🎯', kind: 'games', need: 1, tier: 'common' },
  { id: 'games-5', emoji: '🎈', kind: 'games', need: 5, tier: 'uncommon' },
  { id: 'games-20', emoji: '🏅', kind: 'games', need: 20, tier: 'rare' },
  { id: 'games-50', emoji: '🥇', kind: 'games', need: 50, tier: 'epic' },
  { id: 'games-100', emoji: '👑', kind: 'games', need: 100, tier: 'legendary' },
]

export const isEarned = (s: Sticker, stats: StickerStats) => stats[s.kind] >= s.need
