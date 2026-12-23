import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { audienceOf, type LearnerGroup } from '@/shared/learner'
import { addDays, dayKey, recordActivity } from './activity'
import { computeStreak } from './streak'
import { db, type Favorite, type Progress } from '@/shared/db'
import { useSettings } from '@/shared/settings'

export function useProfiles() {
  return useLiveQuery(() => db.profiles.orderBy('createdAt').toArray(), [], [])
}

export function useActiveProfile() {
  const id = useSettings((s) => s.activeProfileId)
  return useLiveQuery(() => (id == null ? undefined : db.profiles.get(id)), [id])
}

/** Map phraseId → progress for the active profile (optionally one topic). */
export function useProgressMap(topicId?: string) {
  const profileId = useSettings((s) => s.activeProfileId)
  return useLiveQuery(
    async () => {
      if (profileId == null) return new Map<string, Progress>()
      const rows = topicId
        ? await db.progress.where({ profileId, topicId }).toArray()
        : await db.progress.where({ profileId }).toArray()
      return new Map(rows.map((r) => [r.phraseId, r]))
    },
    [profileId, topicId],
    new Map<string, Progress>(),
  )
}

export function useFavorites() {
  const profileId = useSettings((s) => s.activeProfileId)
  return useLiveQuery(
    async () =>
      profileId == null ? [] : db.favorites.where({ profileId }).reverse().sortBy('createdAt'),
    [profileId],
    [] as Favorite[],
  )
}

export async function toggleProgress(
  profileId: number,
  topicId: string,
  phraseId: string,
  field: 'parentLearned' | 'childSaid',
) {
  const existing = await db.progress.get([profileId, phraseId])
  await db.progress.put({
    profileId,
    topicId,
    phraseId,
    ...existing,
    parentLearned: existing?.parentLearned ?? false,
    childSaid: existing?.childSaid ?? false,
    [field]: !existing?.[field],
    // diary: remember when the child first said it
    ...(field === 'childSaid' && !existing?.childSaid ? { childSaidAt: Date.now() } : {}),
    updatedAt: Date.now(),
  })
  await recordActivity(profileId)
}

export async function toggleFavorite(profileId: number, topicId: string, phraseId: string) {
  const key: [number, string] = [profileId, phraseId]
  if (await db.favorites.get(key)) await db.favorites.delete(key)
  else await db.favorites.add({ profileId, topicId, phraseId, createdAt: Date.now() })
}

/**
 * Active learner + content filter (`fits(item)`), honouring the "show everything" setting
 * unless `ownOnly` (offline suggestions: only what is really the learner's).
 */
export function useAudience(ownOnly = false) {
  const profile = useActiveProfile()
  const showAll = useSettings((s) => s.showAllAges) && !ownOnly
  const { group, level, ageBand } = profile ?? {}
  return useMemo(() => audienceOf({ group, level, ageBand }, showAll), [group, level, ageBand, showAll])
}

/** Short label of who the content is for: "3–5 tuổi" for kids, "Người đi làm · B1" otherwise. */
export function useAudienceLabel(ownOnly = false) {
  const { t } = useTranslation()
  const aud = useAudience(ownOnly)
  if (aud.showAll) return t('age.showAll')
  return aud.group === 'kids' ? t(`age.band.${aud.ageBand}`) : `${t(`learner.group.${aud.group}`)} · ${aud.level}`
}

/**
 * Group-aware copy (AA-08): `tg('progress.title')` uses `progress.title_learner` for teens/students/adults
 * when that key exists, else the base key (the kids wording). Suffix isn't `_other`: i18next reserves it for plurals.
 */
export function groupKey(key: string, group: LearnerGroup) {
  return group === 'kids' ? key : `${key}_learner`
}
export function useGroupT() {
  const { t, i18n } = useTranslation()
  const group = useActiveProfile()?.group ?? 'kids'
  const tg = (key: string, opts: Record<string, unknown> = {}) => {
    const k = groupKey(key, group)
    return t(k !== key && i18n.exists(k) ? k : key, opts)
  }
  return { t, tg, group, isKids: group === 'kids' }
}

/** Daily-use streak of the active child. */
export function useStreak() {
  const profileId = useSettings((s) => s.activeProfileId)
  const res = useLiveQuery(
    async () => ({ profileId, days: profileId == null ? [] : (await db.activity.where({ profileId }).toArray()).map((a) => a.day) }),
    [profileId],
  )
  // `ready`: false until this profile's rows are in (the milestone toast must not read a stale/fake 0)
  return useMemo(() => ({ ...computeStreak(res?.days ?? []), ready: res?.profileId === profileId }), [res, profileId])
}

/** "Bé nói được" moments of the active child, newest first. */
export function useDiary() {
  const profileId = useSettings((s) => s.activeProfileId)
  return useLiveQuery(
    async () => {
      if (profileId == null) return []
      const rows = await db.progress.where({ profileId }).filter((p) => p.childSaid).toArray()
      return rows.sort((a, b) => (b.childSaidAt ?? b.updatedAt) - (a.childSaidAt ?? a.updatedAt))
    },
    [profileId],
    [] as Progress[],
  )
}

/** Last 7 local days (oldest first) with the active child's activity count per day. */
export function useWeekActivity() {
  const profileId = useSettings((s) => s.activeProfileId)
  return useLiveQuery(
    async () => {
      const today = dayKey()
      const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
      if (profileId == null) return days.map((day) => ({ day, count: 0 }))
      const rows = await db.activity.where('[profileId+day]').between([profileId, days[0]], [profileId, today], true, true).toArray()
      const byDay = new Map(rows.map((r) => [r.day, r.count]))
      return days.map((day) => ({ day, count: byDay.get(day) ?? 0 }))
    },
    [profileId],
    [] as { day: string; count: number }[],
  )
}
