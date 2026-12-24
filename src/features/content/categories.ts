// Home categories + category topic lists. Pure (type-only imports) so tests/categories.test.ts runs it under plain Node.
import type { Audience } from '@/shared/learner'
import type { Category, TopicSummary } from './content'

/** Phrases the parent has learned out of the ones counted for this learner. */
export type TopicStat = { learned: number; total: number }
export type TopicStats = Map<string, TopicStat>

export const isDone = (s?: TopicStat) => !!s && s.total > 0 && s.learned >= s.total

/** Categories on the home screen: the learner's own group first; the rest only with "show all ages". */
export function visibleCategories(categories: Category[], aud: Pick<Audience, 'showAll' | 'ownGroup'>) {
  const own = categories.filter((c) => aud.ownGroup(c))
  return aud.showAll ? [...own, ...categories.filter((c) => !aud.ownGroup(c))] : own
}

/** Sum of a category's topic stats (tile progress). */
export function categoryStat(category: Category, stats: TopicStats): TopicStat {
  return category.topicIds.reduce(
    (sum, id) => {
      const s = stats.get(id)
      return s ? { learned: sum.learned + s.learned, total: sum.total + s.total } : sum
    },
    { learned: 0, total: 0 },
  )
}

export const TOPIC_FILTERS = ['all', 'new', 'started', 'favorites'] as const
export type TopicFilter = (typeof TOPIC_FILTERS)[number]

export type TopicRow = { topic: TopicSummary; stat: TopicStat; done: boolean; dim: boolean }

/**
 * A category's topic list: filtered by chip, then topics for this learner first (others dimmed, never hidden),
 * unfinished before fully learned, otherwise in content order.
 */
export function categoryRows(
  topics: TopicSummary[],
  opts: { fits: (t: TopicSummary) => boolean; stats: TopicStats; favoriteTopics: Set<string>; filter: TopicFilter },
): TopicRow[] {
  const { fits, stats, favoriteTopics, filter } = opts
  const keep = (r: TopicRow) =>
    filter === 'all' ||
    (filter === 'favorites' ? favoriteTopics.has(r.topic.id) : filter === 'new' ? r.stat.learned === 0 : r.stat.learned > 0 && !r.done)
  return topics
    .map((topic) => {
      const stat = stats.get(topic.id) ?? { learned: 0, total: 0 }
      return { topic, stat, done: isDone(stat), dim: !fits(topic) }
    })
    .filter(keep)
    .sort((a, b) => Number(a.dim) - Number(b.dim) || Number(a.done) - Number(b.done)) // stable: content order otherwise
}

/**
 * "Continue" card: the most recently studied topic that isn't finished. The last opened topic counts as the
 * most recent; otherwise the topic with the newest progress row. undefined = no history.
 */
export function continueTopic(
  topics: TopicSummary[],
  stats: TopicStats,
  lastTopicId: string | null,
  progress: Iterable<{ topicId: string; updatedAt: number }>,
) {
  const recent = new Map<string, number>()
  for (const p of progress) recent.set(p.topicId, Math.max(recent.get(p.topicId) ?? 0, p.updatedAt))
  if (lastTopicId) recent.set(lastTopicId, Infinity)
  let best: TopicSummary | undefined
  for (const t of topics) {
    const stat = stats.get(t.id)
    if (!recent.has(t.id) || !stat?.total || isDone(stat)) continue
    if (!best || recent.get(t.id)! > recent.get(best.id)!) best = t
  }
  return best
}
