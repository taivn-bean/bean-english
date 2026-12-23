// Learner model (AA-01): who a profile is, and which content suits them.
// Pure module (type-only imports) so tests/learner.test.ts can run it under plain Node.
import type { AgeBand } from '@/features/content/content'

export const LEARNER_GROUPS = ['kids', 'teens', 'students', 'adults'] as const
export type LearnerGroup = (typeof LEARNER_GROUPS)[number]

/** Self-chosen (D38), A1–C1 (D39). */
export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const
export type CefrLevel = (typeof CEFR_LEVELS)[number]

export const GOALS = ['daily-life', 'school', 'work', 'travel', 'exam', 'parenting'] as const
export type Goal = (typeof GOALS)[number]

export type Register = 'casual' | 'neutral' | 'formal'

/** Profile fields the learner model reads; all optional so pre-v4 rows and old backups still fit. */
export type LearnerFields = { group?: LearnerGroup; level?: CefrLevel; goals?: Goal[]; ageBand?: AgeBand }
export type Learner = { group: LearnerGroup; level: CefrLevel; goals: Goal[]; ageBand: AgeBand }

/** Defaults for profiles from before the learner model (v3 and older): a kids profile, A1, parenting. */
export const LEGACY_LEARNER = { group: 'kids', level: 'A1', goals: ['parenting'] } as const satisfies Omit<Learner, 'ageBand'>

export function learnerOf(p?: LearnerFields | null): Learner {
  const group = p?.group ?? 'kids'
  return {
    group,
    level: p?.level ?? 'A1',
    goals: p?.goals ?? (group === 'kids' ? ['parenting'] : []),
    ageBand: p?.ageBand ?? '3-5',
  }
}

/** Anything content-like the filter can judge: phrases, dialogues, words, topic/deck summaries. */
export type Audienced = {
  audience?: readonly LearnerGroup[]
  ages?: readonly AgeBand[]
  cefr?: CefrLevel
  /** summaries: CEFR levels present in the topic/deck */
  cefrs?: readonly CefrLevel[]
}

/** Shown CEFR window: the learner's level ±1 step. */
export const nearLevel = (a: CefrLevel, b: CefrLevel) => Math.abs(CEFR_LEVELS.indexOf(a) - CEFR_LEVELS.indexOf(b)) <= 1

export type Audience = Learner & {
  showAll: boolean
  /** item is for this learner (always true with showAll) */
  fits: (item: Audienced) => boolean
  /** whether an item is in the learner's own group (search ranks these first; labels show for the rest) */
  ownGroup: (item: Audienced) => boolean
}

/**
 * Shared content filter for topics, phrases, dialogues, decks and words.
 * kids → audience has kids and the child's age band matches (exactly the pre-AA behaviour);
 * others → audience has the group and (if the item has CEFR levels) one is within ±1 of the learner's.
 */
export function audienceOf(profile?: LearnerFields | null, showAll = false): Audience {
  const learner = learnerOf(profile)
  const ownGroup = (item: Audienced) => (item.audience ?? ['kids']).includes(learner.group)
  const fits = (item: Audienced) => {
    if (showAll) return true
    if (!ownGroup(item)) return false
    if (learner.group === 'kids') return (item.ages ?? []).includes(learner.ageBand)
    const levels = item.cefr ? [item.cefr] : (item.cefrs ?? [])
    return levels.length === 0 || levels.some((l) => nearLevel(l, learner.level))
  }
  return { ...learner, showAll, fits, ownGroup }
}

/** "A2–B1" (or "B1") for a list of levels in canonical order. */
export const cefrRange = (levels: readonly CefrLevel[]) =>
  levels.length > 1 ? `${levels[0]}–${levels[levels.length - 1]}` : (levels[0] ?? '')

/** Phrase ids of a topic summary that the learner sees (progress bars count these). */
export function visiblePhraseIds(
  topic: { phraseIds: string[]; phrasesByAge: Record<AgeBand, string[]>; phrasesByCefr?: Partial<Record<CefrLevel, string[]>> },
  aud: Audience,
) {
  if (aud.showAll) return topic.phraseIds
  if (aud.group === 'kids') return topic.phrasesByAge[aud.ageBand] ?? []
  return CEFR_LEVELS.filter((l) => nearLevel(l, aud.level)).flatMap((l) => topic.phrasesByCefr?.[l] ?? [])
}
