import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import clsx from 'clsx'
import { ChevronRight, CloudDownload, Ear, GraduationCap, Loader } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { WordVisual } from '@/features/cards/WordVisual'
import { useStickers } from '@/features/cards/stickers'
import { StatusPill, type WordStatus } from '@/features/cards/StatusPill'
import { PageHeader, ProgressBar } from '@/shared/ui/Layout'
import { OfflineTag } from '@/features/offline/OfflineStatus'
import { useCardMap } from '@/features/cards/useCards'
import { formatMB, useTopicOffline } from '@/features/offline/useOfflineStatus'
import { useAudience } from '@/features/profile/useProfile'
import { usePlaying } from '@/features/audio/audio'
import { isLearned } from '@/features/cards/cards'
import { canPlay, choicesFor } from '@/features/cards/game'
import { contentIndexQuery, deckQuery, type Word } from '@/features/content/content'
import { downloadTopics, topicBytes } from '@/features/offline/offline'
import { useSettings } from '@/shared/settings'
import { dayKey } from '@/features/profile/activity'
import { FeatureTour } from '@/features/tour/FeatureTour'

// the sheet library loads on the first tap, not with the page
const WordSheet = lazy(() => import('@/features/cards/WordSheet').then((r) => ({ default: r.WordSheet })))

export const Route = createFileRoute('/cards/$deckId')({
  loader: ({ context, params }) =>
    Promise.all([context.queryClient.ensureQueryData(deckQuery(params.deckId)), context.queryClient.ensureQueryData(contentIndexQuery)]),
  component: DeckPage,
})

function DeckPage() {
  const { t } = useTranslation()
  const { deckId } = Route.useParams()
  const { data: deck } = useSuspenseQuery(deckQuery(deckId))
  const { data: index } = useSuspenseQuery(contentIndexQuery)
  const summary = index.decks.find((d) => d.id === deckId)
  const lang = useSettings((s) => s.lang)
  const showIpa = useSettings((s) => s.showIpa)
  const { ageBand: band, fits } = useAudience()
  const cards = useCardMap(deckId)
  const sticker = useStickers(deck)
  const playing = usePlaying()
  const { offline, downloading } = useTopicOffline(summary)
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const [sheetUsed, setSheetUsed] = useState(false)

  const words = deck.words.filter((w) => fits(w))
  const learned = words.filter((w) => isLearned(cards.get(w.id))).length
  const today = dayKey()
  const due = [...cards.values()].filter((c) => c.due <= today).length
  const fresh = words.filter((w) => !cards.has(w.id)).length
  const statusOf = (w: Word): WordStatus => {
    const c = cards.get(w.id)
    return !c ? 'new' : isLearned(c) ? 'learned' : 'learning'
  }

  return (
    <>
      <PageHeader back title={lang === 'vi' ? deck.titleVi : deck.titleEn} subtitle={t('cards.learnedOf', { learned, total: words.length })} />
      <main className="space-y-4 px-4">
        <section className="space-y-3 rounded-3xl border border-line bg-surface p-4">
          <ProgressBar value={learned} total={words.length} />
          <p className="text-sm text-muted">{t('cards.deckStatus', { due, fresh })}</p>
          <Link
            to="/cards/study"
            search={{ deck: deckId }}
            disabled={!due && !fresh}
            data-tour="deck-study"
            className={clsx(
              'flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-leaf-500 text-lg font-semibold text-white active:brightness-90',
              !due && !fresh && 'pointer-events-none opacity-50',
            )}
          >
            <GraduationCap size={22} /> {t('cards.study')}
          </Link>
          {canPlay(words, choicesFor(band), (id) => !!sticker(id)) && (
            <Link
              to="/cards/game"
              search={{ deck: deckId }}
              data-tour="deck-game"
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-leaf-100 font-semibold text-leaf-700 active:brightness-95"
            >
              <Ear size={20} /> {t('game.open')}
            </Link>
          )}
          {summary && !offline && (
            <div className="flex items-center justify-between gap-2" data-tour="deck-offline">
              <OfflineTag topic={summary} />
              <button
                disabled={downloading || !navigator.onLine}
                onClick={() => downloadTopics([summary]).catch(() => {})}
                className="flex min-h-10 items-center gap-1.5 rounded-full bg-leaf-100 px-3 text-sm font-semibold text-leaf-700 disabled:opacity-50"
              >
                {downloading ? <Loader size={16} className="animate-spin" /> : <CloudDownload size={16} />}
                {t('offline.download')} · {formatMB(topicBytes(summary, index))}
              </button>
            </div>
          )}
        </section>

        <ul className="space-y-2">
          {words.map((w, i) => (
            <li key={w.id} data-tour={i === 0 ? 'deck-word' : undefined} className="rounded-2xl border border-line bg-surface">
              <button
                onClick={() => (setSheetUsed(true), setOpenIndex(i))}
                aria-haspopup="dialog"
                className={clsx('flex w-full items-center gap-3 rounded-2xl p-3 text-left', playing === w.audio && 'is-playing')}
              >
                <span className="grid size-15 shrink-0 place-items-center rounded-2xl bg-leaf-50">
                  <WordVisual emoji={w.emoji} icon={deck.icon} size={32} image={sticker(w.id)} imageSize={56} />
                </span>
                <span className="min-w-0 flex-1">
                  <span lang="en" className="block text-lg leading-tight font-semibold">
                    {w.en}
                  </span>
                  {showIpa && <span className="block font-mono text-xs text-muted">{w.ipa}</span>}
                  <span className="block text-sm text-muted">{w.vi}</span>
                </span>
                <StatusPill status={statusOf(w)} />
                <ChevronRight size={18} className="shrink-0 text-muted" />
              </button>
            </li>
          ))}
        </ul>
        {sheetUsed && (
          <Suspense fallback={null}>
            <WordSheet words={words} index={openIndex} onIndex={setOpenIndex} icon={deck.icon} sticker={sticker} status={statusOf} />
          </Suspense>
        )}
      </main>
      <FeatureTour id="deck" />
    </>
  )
}
