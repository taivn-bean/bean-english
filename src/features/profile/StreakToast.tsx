import { AnimatePresence, m } from 'motion/react'
import { useEffect } from 'react'
import { useTourActive } from '@/features/tour/tourState'
import { streakMilestone } from '@/shared/rarity'
import { useSettings } from '@/shared/settings'
import { dur, spring } from '@/shared/ui/motion'
import { StreakFlame } from './StreakFlame'
import { useGroupT, useStreak } from './useProfile'

const SHOW_MS = 3500

function storeSeen(profileId: number, days: number) {
  const { streakToastSeen, set } = useSettings.getState()
  set({ streakToastSeen: { ...streakToastSeen, [profileId]: days } })
}

/**
 * Small toast when today's activity lifts the streak over a milestone (3, 7, 14, 30, 60, 100, 365 days).
 * Each milestone once per run: the stored value drops back when a run ends, so a new run celebrates again.
 */
export function StreakToast() {
  const { tg } = useGroupT()
  const profileId = useSettings((s) => s.activeProfileId)
  const seenMap = useSettings((s) => s.streakToastSeen)
  const touring = useTourActive((s) => s.active)
  const streak = useStreak()
  const milestone = streakMilestone(streak.current)
  const seen = profileId == null ? 0 : (seenMap[profileId] ?? 0)
  const ready = profileId != null && streak.ready
  // shown until it times out or is tapped, then stored as seen
  const shown = ready && streak.activeToday && !touring && milestone > seen ? milestone : null

  useEffect(() => {
    if (ready && milestone < seen) storeSeen(profileId, milestone) // run ended: quietly lower, no message
  }, [ready, profileId, milestone, seen])

  useEffect(() => {
    if (shown == null || profileId == null) return
    const id = setTimeout(() => storeSeen(profileId, shown), SHOW_MS)
    return () => clearTimeout(id)
  }, [shown, profileId])

  return (
    <AnimatePresence>
      {shown != null && (
        <m.button
          key={shown}
          role="status"
          onClick={() => profileId != null && storeSeen(profileId, shown)}
          className="above-nav fixed inset-x-0 z-40 mx-auto flex max-w-sm justify-center px-4"
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 16, opacity: 0, transition: { duration: dur.fast } }}
          transition={spring.snappy}
        >
          <span className="flex items-center gap-2 rounded-full bg-leaf-800 px-4 py-2.5 text-sm font-semibold text-white shadow-lg">
            <StreakFlame days={shown} alive size={22} />
            {tg('streak.milestone', { count: shown })}
          </span>
        </m.button>
      )}
    </AnimatePresence>
  )
}
