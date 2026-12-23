// Streak maths from the activity day list. Pure (no imports) so unit tests run it under plain Node.
// Everything is derived — nothing extra stored — so backups and old data just work.

/** Local calendar day, e.g. "2026-11-23". */
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const addDays = (day: string, n: number) => {
  const [y, m, d] = day.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n))
}

/** Whole days from a to b (UTC maths: no DST surprises). */
const dayDiff = (a: string, b: string) => {
  const n = (s: string) => {
    const [y, m, d] = s.split('-').map(Number)
    return Date.UTC(y, m - 1, d) / 864e5
  }
  return Math.round(n(b) - n(a))
}

/** A streak freeze is earned every this many active days in a run… */
export const FREEZE_EVERY = 7
/** …and at most this many are held. */
export const MAX_FREEZES = 2

export type Streak = {
  current: number
  best: number
  activeToday: boolean
  days: Set<string>
  /** missed days covered by a freeze (shown as ❄ in the week strip) */
  frozen: Set<string>
  /** freezes held right now */
  freezes: number
  /** active days until the next freeze (0 when already holding the max) */
  nextFreezeIn: number
}

/**
 * Current streak counts up to today, or up to yesterday if today has no activity yet (today is never "missed").
 * Gentle freezes: every 7 active days in a run earn 1 (max 2 held). A gap of missed days is covered
 * automatically when there are enough freezes; frozen days keep the run alive but don't add to it.
 * A gap that's too long resets the run but keeps the freezes (they aren't wasted on it).
 */
export function computeStreak(dayList: string[], today = dayKey()): Streak {
  const days = new Set(dayList)
  const activeToday = days.has(today)
  const frozen = new Set<string>()
  let run = 0
  let best = 0
  let freezes = 0
  let prev: string | null = null

  /** Missed days strictly between prev and `upTo`: freeze them if possible, else end the run. */
  const bridge = (upTo: string) => {
    if (prev == null) return
    const gap = dayDiff(prev, upTo) - 1
    if (gap <= 0) return
    if (gap <= freezes) {
      freezes -= gap
      for (let i = 1; i <= gap; i++) frozen.add(addDays(prev, i))
    } else run = 0
  }

  for (const d of [...days].filter((x) => x <= today).sort()) {
    bridge(d)
    run++
    if (run % FREEZE_EVERY === 0) freezes = Math.min(MAX_FREEZES, freezes + 1)
    best = Math.max(best, run)
    prev = d
  }
  if (!activeToday) bridge(today)

  const nextFreezeIn = freezes >= MAX_FREEZES ? 0 : FREEZE_EVERY - (run % FREEZE_EVERY)
  return { current: run, best, activeToday, days, frozen, freezes, nextFreezeIn }
}

export type DayMark = 'done' | 'frozen' | 'missed' | 'today'

/** Last 7 days (oldest first) for the week strip. Today without activity is "today", never "missed". */
export function weekMarks(s: Pick<Streak, 'days' | 'frozen'>, today = dayKey()): { day: string; mark: DayMark }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6)
    const mark: DayMark = s.days.has(day) ? 'done' : s.frozen.has(day) ? 'frozen' : day === today ? 'today' : 'missed'
    return { day, mark }
  })
}
