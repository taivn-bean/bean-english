import clsx from 'clsx'
import { hasHolo, streakTier } from '@/shared/rarity'
import { useGroupT } from './useProfile'
import { weekMarks, type DayMark, type Streak } from './streak'
import { useSettings } from '@/shared/settings'

/**
 * Streak flame coloured by length (rarity colours): hollow under 3 days, white → green → blue → orange →
 * gold → red at 3/7/14/30/60/100 days; glows from legendary. Flickers only while today is done.
 */
export function StreakFlame({ days, alive, size = 20, className }: { days: number; alive: boolean; size?: number; className?: string }) {
  const tier = streakTier(days)
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden
      data-tier={tier ?? undefined}
      className={clsx('shrink-0 overflow-visible', tier && hasHolo(tier) && 'streak-flame-glow', alive && 'animate-flicker', className)}
    >
      <path
        className="streak-flame"
        strokeWidth="1.6"
        strokeLinejoin="round"
        d="M12 2.5c.6 3.2 2.6 4.6 4.3 6.6 1.6 1.9 2.7 3.9 2.7 6.3A7 7 0 0 1 12 22a7 7 0 0 1-7-6.6c0-2.4 1.2-4.4 2.8-5.9.3 1.6 1.1 2.6 2.4 3.1-.6-3.9.3-7.4 1.8-10.1Z"
      />
      {tier && <path d="M12 13.5c1.6 1.6 2.6 2.9 2.6 4.3A2.6 2.6 0 0 1 12 20.4a2.6 2.6 0 0 1-2.6-2.6c0-1.4 1-2.7 2.6-4.3Z" fill="#ffffff" opacity=".75" />}
    </svg>
  )
}

const DOT: Record<DayMark, string> = {
  done: 'bg-leaf-500 text-white',
  frozen: 'bg-(image:--tier-rare-bg) text-(--tier-rare-label) border-2 border-(--tier-rare-border)',
  missed: 'border-2 border-line',
  today: 'border-2 border-dashed border-leaf-500',
}

/** Last 7 days: filled = done, ❄ = covered by a freeze, empty = rest day (never red, never "missed"). */
export function WeekStrip({ streak }: { streak: Streak }) {
  const { t } = useGroupT()
  const lang = useSettings((s) => s.lang)
  const fmt = new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-US', { weekday: 'narrow' })
  const marks = weekMarks(streak)
  const today = marks.at(-1)?.day
  return (
    <ol className="flex w-full justify-between gap-1" aria-label={t('streak.week')}>
      {marks.map(({ day, mark }) => {
        const [y, mo, d] = day.split('-').map(Number)
        return (
          <li key={day} className="flex flex-1 flex-col items-center gap-1" aria-label={`${day}: ${t(`streak.mark.${mark}`)}`}>
            <span className={clsx('grid size-8 place-items-center rounded-full text-sm font-bold', DOT[mark])}>
              {mark === 'done' ? '✓' : mark === 'frozen' ? '❄' : ''}
            </span>
            <span className={clsx('text-[11px]', day === today ? 'font-bold text-leaf-700' : 'text-muted')}>
              {fmt.format(new Date(y, mo - 1, d))}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
