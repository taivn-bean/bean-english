import { useMemo } from 'react'
import { useAudience, useProgressMap } from '@/features/profile/useProfile'
import { visiblePhraseIds } from '@/shared/learner'
import type { TopicStats } from './categories'
import type { TopicSummary } from './content'

/**
 * Learned/total phrases per topic for the active learner. Counts the phrases they see; a topic outside their
 * age/level (shown dimmed) counts all its phrases so its bar still means something.
 */
export function useTopicStats(topics: TopicSummary[]) {
  const aud = useAudience()
  const progress = useProgressMap()
  const stats = useMemo<TopicStats>(
    () =>
      new Map(
        topics.map((t) => {
          const own = visiblePhraseIds(t, aud)
          const ids = own.length ? own : t.phraseIds
          return [t.id, { learned: ids.filter((id) => progress.get(id)?.parentLearned).length, total: ids.length }]
        }),
      ),
    [topics, aud, progress],
  )
  return { stats, progress, aud }
}
