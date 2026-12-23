import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Clock, Search } from 'lucide-react'
import { m } from 'motion/react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Avatar } from '@/features/profile/Avatar'
import { ProgressBar } from '@/shared/ui/Layout'
import { staggerItem, useStagger } from '@/shared/ui/motion'
import { OfflineSuggestion, OfflineTag } from '@/features/offline/OfflineStatus'
import { PhraseCard } from '@/features/content/PhraseCard'
import { PhraseLegend } from '@/features/content/PhraseLegend'
import { InstallHint } from '@/features/pwa/PwaPrompts'
import { TopicIcon } from '@/shared/ui/TopicIcon'
import { useTopics } from '@/features/content/useContent'
import { useActiveProfile, useAudience, useAudienceLabel, useFavorites, useGroupT, useProgressMap } from '@/features/profile/useProfile'
import { visiblePhraseIds } from '@/shared/learner'
import { TodayCard } from '@/features/profile/TodayCard'
import { contentIndexQuery, type TopicSummary } from '@/features/content/content'
import { useSettings } from '@/shared/settings'
import { dailyPicks, suggestNow } from '@/features/content/suggestions'
import { FeatureTour } from '@/features/tour/FeatureTour'

export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentIndexQuery),
  component: Home,
})

function Home() {
  const { t, tg } = useGroupT()
  const suggestedList = useStagger('home-suggested')
  const picksList = useStagger('home-picks')
  const topicsList = useStagger('home-topics')
  const lang = useSettings((s) => s.lang)
  const { data } = useSuspenseQuery(contentIndexQuery)
  const profile = useActiveProfile()
  const progress = useProgressMap()
  const favIds = new Set(useFavorites().map((f) => f.phraseId))
  const aud = useAudience()
  const { fits } = aud
  const audienceLabel = useAudienceLabel()
  const topics = data.topics.filter(fits)
  // topics grouped by home-screen section, in topic order (main list = no section)
  const sections = new Map<string, TopicSummary[]>()
  for (const tp of topics) sections.set(tp.section ?? '', [...(sections.get(tp.section ?? '') ?? []), tp])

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
        <TodayCard topics={topics} fallback={suggested[0]} />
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
          {picks.length > 0 && (
            <m.div {...picksList} className="space-y-3">
              <h3 className="font-bold">{t('home.todayPicks', { period: t(`home.period.${period}`) })}</h3>
              <PhraseLegend />
              {picks.map(({ phrase, topicId }) => (
                <m.div key={phrase.id} variants={staggerItem}>
                  <PhraseCard phrase={phrase} topicId={topicId} progress={progress.get(phrase.id)} favorite={favIds.has(phrase.id)} />
                </m.div>
              ))}
            </m.div>
          )}
        </section>

        {[...sections].map(([section, list], si) => (
          <section key={section} className="space-y-3">
            <h2 className="text-sm font-semibold text-muted">{section ? t(`section.${section}`) : t('home.allTopics')}</h2>
            <m.ul {...topicsList} className="grid grid-cols-2 gap-3">
              {list.map((topic, i) => {
                const ids = visiblePhraseIds(topic, aud)
                return <TopicCard key={topic.id} first={si === 0 && i === 0} topic={topic} total={ids.length} learned={ids.filter((id) => progress.get(id)?.parentLearned).length} />
              })}
            </m.ul>
          </section>
        ))}
      </main>
      <FeatureTour id="home" />
    </>
  )
}

function TopicCard({ topic, learned, total, first }: { topic: TopicSummary; learned: number; total: number; first?: boolean }) {
  const { t } = useTranslation()
  const lang = useSettings((s) => s.lang)
  return (
    <m.li variants={staggerItem} data-tour={first ? 'home-topic' : undefined}>
      <Link
        to="/topics/$topicId"
        params={{ topicId: topic.id }}
        className="flex h-full flex-col gap-2 rounded-3xl border border-line bg-surface p-4 shadow-sm"
      >
        <span className="grid size-12 place-items-center rounded-2xl bg-leaf-100 text-leaf-700">
          <TopicIcon name={topic.icon} size={26} />
        </span>
        <span className="self-start text-base leading-tight font-bold">{lang === 'vi' ? topic.titleVi : topic.titleEn}</span>
        <span lang={lang === 'vi' ? 'en' : 'vi'} className="-mt-1 text-xs text-muted">
          {lang === 'vi' ? topic.titleEn : topic.titleVi}
        </span>
        <OfflineTag topic={topic} className="self-start" />
        <span className="mt-auto space-y-1">
          <ProgressBar value={learned} total={total} />
          <span className="block text-xs text-muted">{t('home.learned', { count: learned, total })}</span>
        </span>
      </Link>
    </m.li>
  )
}
