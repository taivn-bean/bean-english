import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import clsx from 'clsx'
import { Ear, RotateCcw, Volume2 } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { WordVisual } from '@/features/cards/WordVisual'
import { useStickers } from '@/features/cards/stickers'
import { Confetti, Mascot } from '@/features/cards/Celebration'
import { useCardMap } from '@/features/cards/useCards'
import { buildRounds, canPlay, choicesFor, GAME_ROUNDS, starsFor, type Round } from '@/features/cards/game'
import { sfxFanfare, sfxRight, sfxWrong } from '@/features/cards/sfx'
import { Avatar } from '@/features/profile/Avatar'
import { useActiveProfile, useAudience, useGroupT } from '@/features/profile/useProfile'
import { recordActivity, recordGameWon } from '@/features/profile/activity'
import { play, stop, usePlaying } from '@/features/audio/audio'
import { deckQuery, type Word } from '@/features/content/content'
import { PageHeader, ProgressBar } from '@/shared/ui/Layout'
import { Burst } from '@/shared/ui/Burst'
import { Pressable } from '@/shared/ui/Pressable'
import { spring, staggerItem, staggerProps } from '@/shared/ui/motion'
import { useSettings } from '@/shared/settings'

export const Route = createFileRoute('/cards/game')({
  // plain validator: keeps zod out of the startup bundle
  validateSearch: (s: Record<string, unknown>): { deck: string } => ({ deck: typeof s.deck === 'string' ? s.deck : '' }),
  loaderDeps: ({ search }) => ({ deck: search.deck }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(deckQuery(deps.deck)),
  component: GamePage,
})

type Game = { rounds: Round[]; idx: number; wrong: string[]; solved: boolean; firstTry: number }

/** Pause after the answer's word was said again, before the next round. */
const NEXT_MS = 700
/** After a wrong tap, say the word again (a moment later, so the "boop" doesn't cover it). */
const REPEAT_MS = 450
/** Let the "right" chime ring before the word is said again. */
const CHIME_MS = 250

/**
 * "Listen & pick": the word is spoken, the child taps the matching picture among 3–4.
 * Wrong → soft sound, that picture fades, the word is said again. Right → chime, the word is shown
 * and said once more, then the next round starts by itself. Stars from first-try answers.
 */
function GamePage() {
  const { t } = useTranslation()
  const { deck: deckId } = Route.useSearch()
  const { data: deck } = useSuspenseQuery(deckQuery(deckId))
  const lang = useSettings((s) => s.lang)
  const profileId = useSettings((s) => s.activeProfileId)
  const { ageBand: band, fits } = useAudience()
  const studied = useCardMap(deckId)
  const sticker = useStickers(deck)
  const hasImage = (id: string) => !!sticker(id)
  const playing = usePlaying()
  const [game, setGame] = useState<Game | null>(null)

  // Pending "say again" / "next round" steps; dropped when leaving or restarting.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const token = useRef(0)
  useEffect(
    () => () => {
      token.current++
      clearTimeout(timer.current)
      stop()
    },
    [],
  )
  /** Run `fn` after `ms`, unless something newer was scheduled (or the page was left) meanwhile. */
  const later = (ms: number, fn: () => void) => {
    const mine = ++token.current
    clearTimeout(timer.current)
    timer.current = setTimeout(() => mine === token.current && fn(), ms)
  }

  const words = deck.words.filter((w) => fits(w))
  const choices = choicesFor(band)
  const playable = canPlay(words, choices, hasImage)
  const deckTitle = lang === 'vi' ? deck.titleVi : deck.titleEn

  const start = () => {
    token.current++
    clearTimeout(timer.current)
    const rounds = buildRounds(words, new Set(studied.keys()), choices, hasImage)
    if (!rounds.length) return
    setGame({ rounds, idx: 0, wrong: [], solved: false, firstTry: 0 })
    void play(rounds[0].answer.audio) // inside the tap: unlocks audio on iOS for the whole game
  }

  const pick = (w: Word) => {
    if (!game || game.solved || game.wrong.includes(w.id)) return
    const { answer } = game.rounds[game.idx]
    if (w.id !== answer.id) {
      sfxWrong()
      setGame({ ...game, wrong: [...game.wrong, w.id] })
      later(REPEAT_MS, () => void play(answer.audio))
      return
    }
    sfxRight()
    setGame({ ...game, solved: true, firstTry: game.firstTry + (game.wrong.length ? 0 : 1) })
    if (game.idx === 0) void recordActivity(profileId) // playing counts for the streak
    const next = game.idx + 1
    // say the word once more (after the chime), then move on
    later(CHIME_MS, async () => {
      const mine = token.current
      await play(answer.audio)
      if (mine !== token.current) return
      later(NEXT_MS, () => {
        setGame((g) => g && { ...g, idx: next, wrong: [], solved: false })
        if (next < game.rounds.length) void play(game.rounds[next].answer.audio)
        else {
          sfxFanfare()
          void recordGameWon(profileId)
        }
      })
    })
  }

  const done = !!game && game.idx >= game.rounds.length
  const round = game && !done ? game.rounds[game.idx] : null

  return (
    <>
      <PageHeader back title={t('game.title')} subtitle={round ? `${deckTitle} · ${game!.idx + 1} / ${game!.rounds.length}` : deckTitle} />
      <main className="space-y-4 px-4 pb-6">
        {!game && <Intro playable={playable} onStart={start} deckId={deckId} />}

        {round && game && (
          <>
            <ProgressBar value={game.idx} total={game.rounds.length} />
            <section className="flex flex-col items-center gap-2">
              <button
                onClick={() => void play(round.answer.audio)}
                aria-label={t('game.listenAgain')}
                className={clsx(
                  'grid size-24 place-items-center rounded-full bg-leaf-500 text-white shadow-md active:brightness-90',
                  playing === round.answer.audio && 'is-playing',
                )}
              >
                <Volume2 size={48} />
              </button>
              <div className="grid min-h-14 place-items-center text-center" aria-live="polite">
                {game.solved ? (
                  <p key={game.idx} className="animate-bounce-in">
                    <span lang="en" className="block text-2xl leading-tight font-bold">
                      {round.answer.en}
                    </span>
                    <span className="block text-leaf-700">{round.answer.vi}</span>
                  </p>
                ) : (
                  <p className="text-muted">{game.wrong.length ? t('game.tryAgain') : t('game.hint')}</p>
                )}
              </div>
            </section>

            {/* new round: pictures pop in one after another */}
            <m.ul key={game.idx} {...staggerProps} className="grid grid-cols-2 gap-3">
              {round.choices.map((w, n) => {
                const wrong = game.wrong.includes(w.id)
                const right = game.solved && w.id === round.answer.id
                const isAnswer = w.id === round.answer.id
                const odd = round.choices.length % 2 === 1 && n === round.choices.length - 1
                const faded = wrong || (game.solved && !right)
                return (
                  <m.li key={w.id} variants={staggerItem} className={clsx('relative', odd && 'col-span-2 mx-auto w-[calc(50%-0.375rem)]')}>
                    <m.button
                      onClick={() => pick(w)}
                      disabled={faded}
                      data-pressable=""
                      // the picture is the question: no English label until it's answered
                      aria-label={game.solved || wrong ? w.en : t('game.picture', { n: n + 1 })}
                      whileTap={faded || game.solved ? undefined : { scale: 0.94 }}
                      // right: pop (spring overshoot); others fade out of the way
                      animate={{ scale: right ? 1.08 : 1, opacity: faded ? 0.35 : 1 }}
                      transition={right ? spring.bouncy : spring.snappy}
                      className={clsx(
                        'grid aspect-square w-full place-items-center rounded-3xl border-2 shadow-sm',
                        right ? 'border-leaf-500 bg-leaf-100' : 'border-line bg-surface',
                        wrong && 'animate-shake',
                      )}
                    >
                      {/* hint: after each wrong tap the right picture pulses (re-keyed to replay) */}
                      <span key={isAnswer ? `hint-${game.wrong.length}` : 'pic'} className={clsx(isAnswer && game.wrong.length > 0 && !game.solved && 'animate-hint')}>
                        <WordVisual emoji={w.emoji} icon={deck.icon} size={76} image={sticker(w.id)} imageSize={140} alive={!faded} />
                      </span>
                    </m.button>
                    {right && <Burst count={10} distance={90} size={22}>⭐</Burst>}
                  </m.li>
                )
              })}
            </m.ul>
          </>
        )}

        {done && game && <Finished firstTry={game.firstTry} total={game.rounds.length} onAgain={start} deckId={deckId} />}
      </main>
    </>
  )
}

function Intro({ playable, onStart, deckId }: { playable: boolean; onStart: () => void; deckId: string }) {
  const { t, tg } = useGroupT()
  return (
    <section className="flex flex-col items-center gap-4 rounded-3xl border border-line bg-surface p-6 text-center">
      <span className="grid size-24 place-items-center rounded-full bg-leaf-100 text-leaf-700">
        <Ear size={52} />
      </span>
      <p className="text-xl font-bold">{tg('game.introTitle')}</p>
      <p className="text-muted">{playable ? tg('game.introDesc', { rounds: GAME_ROUNDS }) : t('game.notEnough')}</p>
      {playable ? (
        <Pressable
          onClick={onStart}
          className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-leaf-500 text-lg font-semibold text-white active:brightness-90"
        >
          {t('game.start')}
        </Pressable>
      ) : (
        <Link to="/cards/$deckId" params={{ deckId }} className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-leaf-100 font-semibold text-leaf-700">
          {t('cards.backToDeck')}
        </Link>
      )}
      <p className="text-xs text-muted">{tg('game.parentTip')}</p>
    </section>
  )
}

function Finished({ firstTry, total, onAgain, deckId }: { firstTry: number; total: number; onAgain: () => void; deckId: string }) {
  const { t, tg } = useGroupT()
  const profile = useActiveProfile()
  const stars = starsFor(firstTry, total)
  return (
    <section className="flex flex-col items-center gap-4 rounded-3xl border border-line bg-surface p-6 text-center">
      <Confetti />
      <div className="animate-bounce-in relative">
        <Avatar avatar={profile?.avatar} color={profile?.color} size={112} title={profile?.name} />
        <Mascot className="absolute -bottom-2 -left-12" />
      </div>
      <p className="flex gap-1 text-5xl" role="img" aria-label={t('game.stars', { count: stars })}>
        {[1, 2, 3].map((s) => (
          <span key={s} aria-hidden className={clsx('animate-bounce-in', s > stars && 'opacity-25 grayscale')} style={{ animationDelay: `${s * 0.15}s`, animationFillMode: 'both' }}>
            ⭐
          </span>
        ))}
      </p>
      <p className="text-xl font-bold">{t(stars === 3 ? 'game.doneGreat' : 'game.doneGood')}</p>
      <p className="text-muted">{tg('game.doneDesc', { firstTry, total })}</p>
      <div className="flex w-full flex-col gap-2">
        <Pressable onClick={onAgain} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-leaf-500 font-semibold text-white active:brightness-90">
          <RotateCcw size={18} /> {t('game.again')}
        </Pressable>
        <Link to="/cards/$deckId" params={{ deckId }} className="flex min-h-12 items-center justify-center rounded-2xl bg-leaf-100 font-semibold text-leaf-700">
          {t('cards.backToDeck')}
        </Link>
      </div>
    </section>
  )
}
