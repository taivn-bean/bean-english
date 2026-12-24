// Home "continue" card, category tiles and category topic rows.
import { Link } from '@tanstack/react-router'
import clsx from 'clsx'
import { Check, ChevronRight, Play } from 'lucide-react'
import { m } from 'motion/react'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '@/shared/settings'
import { ProgressBar } from '@/shared/ui/Layout'
import { staggerItem } from '@/shared/ui/motion'
import { TopicIcon } from '@/shared/ui/TopicIcon'
import type { TopicRow, TopicStat } from './categories'
import type { Category, TopicSummary } from './content'

const useTitle = () => {
  const lang = useSettings((s) => s.lang)
  return (x: { titleVi: string; titleEn: string }) => (lang === 'vi' ? x.titleVi : x.titleEn)
}
/** `--tint` drives the .tint-* classes in styles.css (category colour mixed with the theme). */
const tint = (color: string) => ({ '--tint': color }) as CSSProperties

/** Big "Học tiếp" card: last studied unfinished topic, one tap opens it. */
export function ContinueCard({ topic, stat }: { topic: TopicSummary; stat: TopicStat }) {
  const { t } = useTranslation()
  const title = useTitle()
  return (
    <Link
      to="/topics/$topicId"
      params={{ topicId: topic.id }}
      data-tour="home-continue"
      className="flex items-center gap-3 rounded-3xl bg-leaf-500 p-4 text-white shadow-sm"
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/20">
        <TopicIcon name={topic.icon} size={30} />
      </span>
      <span className="min-w-0 flex-1 space-y-1.5">
        <span className="block text-xs font-semibold text-white/85">{t('today.continue')}</span>
        <span className="line-clamp-2 block text-lg leading-tight font-bold">{title(topic)}</span>
        <ProgressBar value={stat.learned} total={stat.total} color="bg-white" track="bg-white/25" />
        <span className="block text-xs text-white/85">{t('home.learned', { count: stat.learned, total: stat.total })}</span>
      </span>
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-leaf-800" aria-hidden>
        <Play size={22} className="translate-x-0.5" fill="currentColor" />
      </span>
    </Link>
  )
}

export function CategoryTile({ category, stat, first }: { category: Category; stat: TopicStat; first?: boolean }) {
  const { t } = useTranslation()
  const title = useTitle()
  return (
    <m.li variants={staggerItem} data-tour={first ? 'home-category' : undefined}>
      <Link
        to="/category/$categoryId"
        params={{ categoryId: category.id }}
        style={tint(category.color)}
        className="tint-card flex h-full min-h-36 flex-col gap-2 rounded-3xl border p-4 shadow-sm"
      >
        <span className="tint-chip grid size-12 place-items-center rounded-2xl">
          <TopicIcon name={category.icon} size={26} />
        </span>
        <span className="text-base leading-tight font-bold">{title(category)}</span>
        <span className="mt-auto space-y-1">
          <span className="block text-xs text-muted">{t('home.topicCount', { count: category.topicIds.length })}</span>
          <ProgressBar value={stat.learned} total={stat.total} color="tint-fill" />
        </span>
      </Link>
    </m.li>
  )
}

/** One topic in a category list: big icon, title, first sentence, progress; ✓ when fully learned. */
export function TopicListItem({ row, color, first }: { row: TopicRow; color: string; first?: boolean }) {
  const { t } = useTranslation()
  const title = useTitle()
  const { topic, stat, done, dim } = row
  return (
    <m.li variants={staggerItem} layout="position" data-tour={first ? 'category-topic' : undefined}>
      <Link
        to="/topics/$topicId"
        params={{ topicId: topic.id }}
        style={tint(color)}
        // dimmed = not for this learner: flatter card + faded icon, text keeps full contrast (no opacity on it)
        className={clsx('flex items-center gap-3 rounded-3xl border border-line p-3', dim ? 'border-dashed' : 'bg-surface shadow-sm')}
      >
        <span className={clsx('tint-chip relative grid size-14 shrink-0 place-items-center rounded-2xl', dim && 'opacity-50')}>
          <TopicIcon name={topic.icon} size={30} />
          {done && (
            <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full bg-leaf-500 text-white ring-2 ring-surface">
              <Check size={14} strokeWidth={3} aria-label={t('category.done')} />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1 space-y-1">
          <span className="block leading-tight font-bold">{title(topic)}</span>
          {topic.previewEn && (
            <span lang="en" className="block truncate text-sm text-muted">
              “{topic.previewEn}”
            </span>
          )}
          <span className="flex items-center gap-2">
            <span className="flex-1">
              <ProgressBar value={stat.learned} total={stat.total} color="tint-fill" />
            </span>
            <span className="shrink-0 text-xs text-muted tabular-nums">{t('home.learned', { count: stat.learned, total: stat.total })}</span>
          </span>
        </span>
        <ChevronRight className="shrink-0 text-muted" size={20} />
      </Link>
    </m.li>
  )
}
