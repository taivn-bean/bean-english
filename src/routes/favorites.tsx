import { useQueries, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { AnimatePresence, m } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/shared/ui/Layout'
import { staggerItem, useStagger } from '@/shared/ui/motion'
import { PhraseCard } from '@/features/content/PhraseCard'
import { PlayAllButton } from '@/features/audio/PlaylistBar'
import { useFavorites, useProgressMap } from '@/features/profile/useProfile'
import { contentIndexQuery, topicQuery, toPlaylist, type Phrase } from '@/features/content/content'

export const Route = createFileRoute('/favorites')({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentIndexQuery),
  component: FavoritesPage,
})

function FavoritesPage() {
  const { t } = useTranslation()
  const list = useStagger('favorites')
  const favorites = useFavorites()
  const progress = useProgressMap()
  const { data: index } = useSuspenseQuery(contentIndexQuery)

  // Only load topics that actually contain favorites.
  const topicIds = [...new Set(favorites.map((f) => f.topicId))].filter((id) => index.topics.some((tp) => tp.id === id))
  const topics = useQueries({ queries: topicIds.map((id) => topicQuery(id)) })
  const phrases = new Map(topics.flatMap((q) => q.data?.phrases.map((p) => [p.id, p] as const) ?? []))

  const favPhrases = favorites.map((f) => phrases.get(f.phraseId)).filter((p): p is Phrase => !!p)

  return (
    <>
      <PageHeader
        title={t('favorites.title')}
        right={<PlayAllButton id="favorites" label={t('favorites.title')} items={toPlaylist(favPhrases)} />}
      />
      <m.main {...list} className="space-y-3 px-4">
        {favorites.length === 0 && <p className="rounded-3xl bg-leaf-50 p-6 text-center text-muted">{t('favorites.empty')}</p>}
        {/* un-starring fades the phrase out (no layout animation: the list can be long) */}
        <AnimatePresence initial={false}>
          {favorites.map((f) => {
            const phrase = phrases.get(f.phraseId)
            return phrase ? (
              <m.div key={f.phraseId} variants={staggerItem} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                <PhraseCard phrase={phrase} topicId={f.topicId} progress={progress.get(f.phraseId)} favorite />
              </m.div>
            ) : null
          })}
        </AnimatePresence>
      </m.main>
    </>
  )
}
