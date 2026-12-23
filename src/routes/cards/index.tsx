import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { DeckGrid, ReviewButton } from '@/features/cards/CardsSection'
import { PageHeader } from '@/shared/ui/Layout'
import { useCardStats } from '@/features/cards/useCards'
import { useAudience } from '@/features/profile/useProfile'
import { AGE_BANDS, contentIndexQuery } from '@/features/content/content'
import { FeatureTour } from '@/features/tour/FeatureTour'

export const Route = createFileRoute('/cards/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentIndexQuery),
  component: DecksPage,
})

/** Vocabulary decks for the active learner: kids decks grouped by the youngest band they start at, then the rest. */
function DecksPage() {
  const { t } = useTranslation()
  const { data: index } = useSuspenseQuery(contentIndexQuery)
  const { fits } = useAudience()
  const stats = useCardStats()
  const decks = index.decks.filter(fits)
  const ageless = decks.filter((d) => !d.ages.length)
  return (
    <>
      <PageHeader title={t('cards.title')} subtitle={t('cards.learnedTotal', { count: stats.learned })} />
      <main className="space-y-5 px-4">
        <div data-tour="cards-review">
          <ReviewButton due={stats.due} hasCards={stats.total > 0} />
        </div>
        {AGE_BANDS.map((b) => {
          const list = decks.filter((d) => d.ages[0] === b)
          if (!list.length) return null
          return (
            <section key={b} className="space-y-2">
              <h2 className="text-sm font-semibold text-muted">{t(`age.band.${b}`)}</h2>
              <DeckGrid decks={list} />
            </section>
          )
        })}
        {ageless.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-muted">{t('cards.otherDecks')}</h2>
            <DeckGrid decks={ageless} />
          </section>
        )}
        {!decks.length && (
          <Link to="/settings" className="block rounded-3xl bg-leaf-50 p-6 text-center text-muted">
            {t('cards.noDecks')}
          </Link>
        )}
      </main>
      <FeatureTour id="cards" />
    </>
  )
}
