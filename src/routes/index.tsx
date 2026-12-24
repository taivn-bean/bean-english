import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Clock, LayoutGrid, Search } from 'lucide-react'
import { m } from 'motion/react'
import { useMemo } from 'react'
import { Avatar } from '@/features/profile/Avatar'
import { staggerItem, useStagger } from '@/shared/ui/motion'
import { OfflineSuggestion } from '@/features/offline/OfflineStatus'
import { PhraseCard } from '@/features/content/PhraseCard'
import { PhraseLegend } from '@/features/content/PhraseLegend'
import { InstallHint } from '@/features/pwa/PwaPrompts'
import { TopicIcon } from '@/shared/ui/TopicIcon'
import { useTopics } from '@/features/content/useContent'
import { useTopicStats } from '@/features/content/useTopicStats'
import { categoryStat, continueTopic, visibleCategories } from '@/features/content/categories'
import { CategoryTile, ContinueCard } from '@/features/content/BrowseUi'
import { useActiveProfile, useAudienceLabel, useFavorites, useGroupT } from '@/features/profile/useProfile'
import { TodayCard } from '@/features/profile/TodayCard'
import { contentIndexQuery } from '@/features/content/content'
import { useSettings } from '@/shared/settings'
import { dailyPicks, suggestNow } from '@/features/content/suggestions'
import { FeatureTour } from '@/features/tour/FeatureTour'

export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentIndexQuery),
  component: Home,
})

/**
 * Home, top to bottom: search, "continue" (last unfinished topic), today, time-of-day topics, the categories
 * (every topic is home → category → topic, ≤2 taps; starts on the first screen), then today's 3 phrases.
 */
function Home() {
  const { t, tg } = useGroupT()
  const suggestedList = useStagger('home-suggested')
  const picksList = useStagger('home-picks')
  const categoryList = useStagger('home-categories')
  const lang = useSettings((s) => s.lang)
  const lastTopicId = useSettings((s) => s.lastTopicId)
  const { data } = useSuspenseQuery(contentIndexQuery)
  const profile = useActiveProfile()
  const { stats, progress, aud } = useTopicStats(data.topics)
  const favIds = new Set(useFavorites().map((f) => f.phraseId))
  const { fits } = aud
  const audienceLabel = useAudienceLabel()
  const topics = data.topics.filter(fits)
  const categories = visibleCategories(data.categories, aud)
  const resume = continueTopic(topics, stats, lastTopicId, progress.values())

  const { period, topicIds } = useMemo(() => suggestNow(), [])
  // time-of-day schedule is kids routines; other learners (or an empty slot) get their first topics
  const scheduled = topicIds.flatMap((id) => topics.find((tp) => tp.id === id) ?? [])
  const suggested = scheduled.length ? scheduled : topics.slice(0, 4)
  const { topics: suggestedTopics } = useTopics(suggested.map((tp) => tp.id))
  const ready = suggestedTopics.length === suggested.length
  const picks = useMemo(
    () => (ready ? dailyPicks(suggestedTopics, progress, period, fits) : []),
    // Computed once when topics are loaded: marking a pick as learned shouldn't make it jump away.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, period, aud],
  )

  return (
    <>
      <header className="pt-safe space-y-3 px-4 pb-2">
        <div className="flex items-center gap-3">
          <Link to="/avatar" aria-label={t('avatar.title')} className="shrink-0" data-tour="home-avatar">
            <Avatar avatar={profile?.avatar} color={profile?.color} size={56} title={profile?.name} greet />
          </Link>
          <div className="min-w-0">
            <p className="text-sm text-muted">{t('app.name')}</p>
            <h1 className="text-xl leading-tight font-bold">{tg('home.greeting', { name: profile?.name ?? tg('common.defaultChild') })}</h1>
            <span className="mt-1 flex flex-wrap gap-1.5">
              <Link to="/progress" className="rounded-full bg-leaf-100 px-2.5 py-0.5 text-xs font-semibold text-leaf-700">
                {audienceLabel}
              </Link>
            </span>
          </div>
        </div>
        <Link to="/search" data-tour="home-search" className="flex min-h-12 items-center gap-2 rounded-2xl border border-line bg-surface px-3 text-muted">
          <Search size={20} />
          <span className="truncate">{t('home.searchPlaceholder')}</span>
        </Link>
      </header>

      <main className="space-y-5 px-4 pt-2">
        {resume && <ContinueCard topic={resume} stat={stats.get(resume.id)!} />}
        <TodayCard start={resume ? undefined : suggested[0]} />
        <InstallHint />
        <OfflineSuggestion />

        <section className="space-y-3">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-muted">
            <Clock size={16} /> {t('home.suggested')}
          </h2>
          <m.ul {...suggestedList} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" data-tour="home-suggested">
            {suggested.map((topic) => (
              <m.li key={topic.id} variants={staggerItem} className="shrink-0">
                <Link
                  to="/topics/$topicId"
                  params={{ topicId: topic.id }}
                  className="flex min-h-11 items-center gap-2 rounded-full border border-leaf-200 bg-leaf-50 px-4 font-semibold text-leaf-700"
                >
                  <TopicIcon name={topic.icon} size={18} />
                  {lang === 'vi' ? topic.titleVi : topic.titleEn}
                </Link>
              </m.li>
            ))}
          </m.ul>
        </section>

        <section className="space-y-3" aria-labelledby="home-categories-title">
          <h2 id="home-categories-title" className="flex items-center gap-1.5 text-sm font-semibold text-muted">
            <LayoutGrid size={16} /> {t('home.categories')}
          </h2>
          <m.ul {...categoryList} className="grid grid-cols-2 gap-3">
            {categories.map((c, i) => (
              <CategoryTile key={c.id} category={c} stat={categoryStat(c, stats)} first={i === 0} />
            ))}
          </m.ul>
        </section>
        {picks.length > 0 && (
          <m.section {...picksList} className="space-y-3">
            <h2 className="font-bold">{t('home.todayPicks', { period: t(`home.period.${period}`) })}</h2>
            <PhraseLegend />
            {picks.map(({ phrase, topicId }) => (
              <m.div key={phrase.id} variants={staggerItem}>
                <PhraseCard phrase={phrase} topicId={topicId} progress={progress.get(phrase.id)} favorite={favIds.has(phrase.id)} />
              </m.div>
            ))}
          </m.section>
        )}
      </main>
      <FeatureTour id="home-v2" />
    </>
  )
}
