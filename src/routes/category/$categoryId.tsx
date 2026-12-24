import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import clsx from 'clsx'
import { m } from 'motion/react'
import { Fragment, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ErrorState, PageHeader } from '@/shared/ui/Layout'
import { TopicIcon } from '@/shared/ui/TopicIcon'
import { spring, useStagger } from '@/shared/ui/motion'
import { TopicListItem } from '@/features/content/BrowseUi'
import { categoryRows, TOPIC_FILTERS, type TopicFilter } from '@/features/content/categories'
import { contentIndexQuery } from '@/features/content/content'
import { useTopicStats } from '@/features/content/useTopicStats'
import { useFavorites, useGroupT } from '@/features/profile/useProfile'
import { useSettings } from '@/shared/settings'
import { FeatureTour } from '@/features/tour/FeatureTour'

export const Route = createFileRoute('/category/$categoryId')({
  // plain validator: keeps zod out of the startup bundle; filter lives in the URL so "back" keeps it
  validateSearch: (s: Record<string, unknown>): { filter?: Exclude<TopicFilter, 'all'> } => ({
    filter: TOPIC_FILTERS.includes(s.filter as TopicFilter) && s.filter !== 'all' ? (s.filter as Exclude<TopicFilter, 'all'>) : undefined,
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(contentIndexQuery),
  component: CategoryPage,
})

function CategoryPage() {
  const { t } = useTranslation()
  const { tg } = useGroupT()
  const { categoryId } = Route.useParams()
  const filter = Route.useSearch().filter ?? 'all'
  const lang = useSettings((s) => s.lang)
  const { data } = useSuspenseQuery(contentIndexQuery)
  const { stats, aud } = useTopicStats(data.topics)
  const favorites = useFavorites()
  const list = useStagger(`category:${categoryId}:${filter}`)
  const category = data.categories.find((c) => c.id === categoryId)
  const topics = useMemo(() => data.topics.filter((tp) => tp.category === categoryId), [data.topics, categoryId])
  const rows = categoryRows(topics, { fits: aud.fits, stats, favoriteTopics: new Set(favorites.map((f) => f.topicId)), filter })

  if (!category) return <ErrorState message={categoryId} />
  const firstDim = rows.findIndex((r) => r.dim)

  return (
    <>
      <PageHeader
        back
        icon={<TopicIcon name={category.icon} size={24} />}
        title={lang === 'vi' ? category.titleVi : category.titleEn}
        subtitle={t('home.topicCount', { count: topics.length })}
      />

      <div className="sticky top-[calc(max(env(safe-area-inset-top),0.75rem)+3.5rem)] z-10 bg-bg/90 px-4 pb-3 backdrop-blur">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" role="group" aria-label={t('category.filterLabel')} data-tour="category-filters">
          {TOPIC_FILTERS.map((key) => (
            <Link
              key={key}
              to="."
              search={{ filter: key === 'all' ? undefined : key }}
              replace
              aria-current={filter === key ? 'true' : undefined}
              className={clsx(
                'relative min-h-10 shrink-0 rounded-full border px-4 py-2 text-sm font-semibold',
                filter === key ? 'border-transparent text-white' : 'border-line bg-surface text-muted',
              )}
            >
              {filter === key && <m.span layoutId="category-filter-pill" transition={spring.snappy} className="absolute inset-0 rounded-full bg-leaf-800" />}
              <span className="relative">{t(`category.filter.${key}`)}</span>
            </Link>
          ))}
        </div>
      </div>

      <main className="px-4">
        {rows.length === 0 ? (
          <p className="rounded-3xl bg-leaf-50 p-6 text-center text-muted">{t(`category.empty.${filter}`)}</p>
        ) : (
          <m.ul key={filter} {...list} className="space-y-3">
            {rows.map((row, i) => (
              <Fragment key={row.topic.id}>
                {/* topics outside the learner's age/level: still listed, below a heading */}
                {i === firstDim && <li className="px-1 pt-2 text-sm font-semibold text-muted">{tg('category.otherAudience')}</li>}
                <TopicListItem row={row} color={category.color} first={i === 0} />
              </Fragment>
            ))}
          </m.ul>
        )}
      </main>
      <FeatureTour id="category" />
    </>
  )
}
