import { Link } from '@tanstack/react-router'
import clsx from 'clsx'
import { CircleCheck, Layers } from 'lucide-react'
import { m } from 'motion/react'
import { useCardStats } from '@/features/cards/useCards'
import { MAX_REVIEW } from '@/features/cards/cards'
import type { TopicSummary } from '@/features/content/content'
import { useSettings } from '@/shared/settings'
import { streakTier } from '@/shared/rarity'
import { TopicIcon } from '@/shared/ui/TopicIcon'
import { useCountUp } from '@/shared/ui/motion'
import { StreakFlame } from './StreakFlame'
import { useActiveProfile, useGroupT, useStreak, useWeekActivity } from './useProfile'

/** Things done with the child today (plays, marks, card reviews) that fill the daily ring. */
const DAILY_GOAL = 5

/**
 * Home: the child's day at a glance — streak, today's word-card review and, before there is anything to
 * continue (home shows a big "continue" card then), a first topic to start with.
 */
export function TodayCard({ start }: { start?: TopicSummary }) {
  const { t, tg } = useGroupT()
  const lang = useSettings((s) => s.lang)
  const profile = useActiveProfile()
  const streak = useStreak()
  const cards = useCardStats()
  const week = useWeekActivity()
  const doneToday = week.at(-1)?.count ?? 0
  const streakShown = useCountUp(streak.current)
  const dueShown = useCountUp(Math.min(cards.due, MAX_REVIEW))

  return (
    <section className="space-y-2.5 rounded-3xl border border-leaf-200 bg-leaf-50 p-3" aria-labelledby="today-title" data-tour="home-today">
      <div className="flex items-center justify-between gap-2">
        <GoalRing done={doneToday} goal={DAILY_GOAL} label={t('today.goal', { done: Math.min(doneToday, DAILY_GOAL), goal: DAILY_GOAL })} />
        <h2 id="today-title" className="min-w-0 flex-1 font-bold">
          {t('today.title', { name: profile?.name ?? tg('common.defaultChild') })}
        </h2>
        <Link
          to="/avatar"
          data-tier={streakTier(streak.current) ?? undefined}
          aria-label={t('streak.chipLabel', { count: streak.current, best: streak.best })}
          className={clsx(
            'flex min-h-9 items-center gap-1 rounded-full border-2 px-2.5 text-xs font-semibold',
            streakTier(streak.current) ? 'tier-card tier-label' : 'border-line bg-surface text-muted',
          )}
        >
          <StreakFlame days={streak.current} alive={streak.activeToday} size={18} /> {t('streak.chip', { count: streakShown })}
          {streak.freezes > 0 && (
            <span className="ml-0.5 text-[10px] opacity-80" aria-hidden>
              ❄{streak.freezes}
            </span>
          )}
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {cards.due > 0 ? (
          <Link to="/cards/study" className={clsx(tileClass(true), !start && 'col-span-2')}>
            <Tile icon={<Layers size={22} />} label={t('today.review')} value={t('cards.count', { count: dueShown })} strong />
          </Link>
        ) : (
          <Link to="/cards" className={clsx(tileClass(), !start && 'col-span-2')}>
            <Tile
              icon={cards.total ? <CircleCheck size={22} /> : <Layers size={22} />}
              label={t('cards.title')}
              value={cards.total ? t('today.reviewDone') : t('today.startCards')}
            />
          </Link>
        )}
        {start && (
          <Link to="/topics/$topicId" params={{ topicId: start.id }} className={tileClass()}>
            <Tile icon={<TopicIcon name={start.icon} size={22} />} label={t('today.start')} value={lang === 'vi' ? start.titleVi : start.titleEn} />
          </Link>
        )}
      </div>
    </section>
  )
}

/** Ring that draws itself in up to today's share of the goal; a check when reached. */
function GoalRing({ done, goal, label }: { done: number; goal: number; label: string }) {
  const frac = Math.min(1, done / goal)
  return (
    <span role="img" aria-label={label} title={label} className="relative grid size-9 shrink-0 place-items-center">
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
        <circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" className="stroke-leaf-200" />
        <m.circle
          cx="18" cy="18" r="15" fill="none" strokeWidth="4" strokeLinecap="round"
          className="stroke-leaf-500"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: frac, opacity: frac ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 90, damping: 20, delay: 0.15 }}
        />
      </svg>
      <span className="text-[11px] font-bold text-leaf-700">{frac >= 1 ? '✓' : done}</span>
    </span>
  )
}

/** Compact row tiles (icon left) so the home category grid still starts on the first screen. */
const tileClass = (strong = false) =>
  clsx(
    'flex min-h-14 items-center gap-2.5 rounded-2xl px-3 py-2',
    strong ? 'bg-leaf-500 text-white shadow-sm' : 'bg-surface text-leaf-700',
  )

function Tile({ icon, label, value, strong }: { icon: React.ReactNode; label: string; value: string; strong?: boolean }) {
  return (
    <>
      <span className="shrink-0">{icon}</span>
      <span className="min-w-0">
        <span className={clsx('block text-xs', strong ? 'text-white/85' : 'text-muted')}>{label}</span>
        <span className="line-clamp-2 block leading-tight font-bold">{value}</span>
      </span>
    </>
  )
}
