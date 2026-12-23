import { useQuery } from '@tanstack/react-query'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCardStats } from '@/features/cards/useCards'
import { contentIndexQuery } from '@/features/content/content'
import { useActiveProfile, useAudience, useProgressMap, useStreak } from '@/features/profile/useProfile'
import { db } from '@/shared/db'
import { visiblePhraseIds } from '@/shared/learner'
import { highestRarity, rarityRank, type Rarity } from '@/shared/rarity'
import { useSettings } from '@/shared/settings'
import { isEarned, STICKERS, type StickerStats } from './stickers'

/** Topics where every phrase this learner sees is marked learned. */
function useTopicsCompleted() {
  const { data } = useQuery(contentIndexQuery)
  const progress = useProgressMap()
  const aud = useAudience(true)
  if (!data) return 0
  return data.topics.filter((tp) => {
    if (!aud.fits(tp)) return false
    const ids = visiblePhraseIds(tp, aud)
    return ids.length > 0 && ids.every((id) => progress.get(id)?.parentLearned)
  }).length
}

/** Sticker album of the active learner: every sticker with earned flag, plus earned-but-unseen ones. */
export function useStickers() {
  const profileId = useSettings((s) => s.activeProfileId)
  const seenMap = useSettings((s) => s.stickersSeen)
  const profile = useActiveProfile()
  const cards = useCardStats()
  const streak = useStreak()
  const topics = useTopicsCompleted()
  const counts = useLiveQuery(
    async () => {
      if (profileId == null) return { childSaid: 0, phrases: 0 }
      const rows = await db.progress.where({ profileId }).toArray()
      return { childSaid: rows.filter((p) => p.childSaid).length, phrases: rows.filter((p) => p.parentLearned).length }
    },
    [profileId],
    { childSaid: 0, phrases: 0 },
  )
  const stats: StickerStats = {
    studied: cards.total,
    learned: cards.learned,
    bestStreak: streak.best,
    ...counts,
    topics,
    games: profile?.gamesWon ?? 0,
  }
  const seen = new Set(profileId == null ? [] : (seenMap[profileId] ?? []))
  const all = STICKERS.map((s) => ({ ...s, earned: isEarned(s, stats), value: Math.min(stats[s.kind], s.need) }))
  return { all, stats, fresh: all.filter((s) => s.earned && !seen.has(s.id)), profileId }
}
export type AlbumSticker = ReturnType<typeof useStickers>['all'][number]

/** Highest tier among earned stickers: every frame up to it is unlocked. */
export function topEarnedTier(all: AlbumSticker[]): Rarity | null {
  return highestRarity(all.filter((s) => s.earned).map((s) => s.tier))
}
export const tierUnlocked = (tier: Rarity, top: Rarity | null) => top != null && rarityRank(tier) <= rarityRank(top)

export function markStickersSeen(profileId: number, ids: string[]) {
  const { stickersSeen, set } = useSettings.getState()
  set({ stickersSeen: { ...stickersSeen, [profileId]: [...new Set([...(stickersSeen[profileId] ?? []), ...ids])] } })
}
