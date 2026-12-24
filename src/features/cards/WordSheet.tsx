import clsx from 'clsx'
import { AnimatePresence, m } from 'motion/react'
import { ChevronLeft, ChevronRight, Volume2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { play } from '@/features/audio/audio'
import type { Word } from '@/features/content/content'
import { useSettings } from '@/shared/settings'
import { dur, spring } from '@/shared/ui/motion'
import { Pressable } from '@/shared/ui/Pressable'
import { WordExamples } from './WordExamples'
import { WordVisual } from './WordVisual'

export type WordStatus = 'new' | 'learning' | 'learned'

export function StatusPill({ status }: { status: WordStatus }) {
  const { t } = useTranslation()
  return (
    <span
      className={clsx(
        'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold',
        status === 'learned' && 'bg-leaf-100 text-leaf-700',
        status === 'learning' && 'bg-peach/20 text-peach-700',
        status === 'new' && 'bg-ink/5 text-muted',
      )}
    >
      {t(`cards.status.${status}`)}
    </span>
  )
}

type Props = {
  words: Word[]
  /** index of the open word, null = closed */
  index: number | null
  onIndex: (i: number | null) => void
  icon: string
  sticker: (id: string) => string | undefined
  status: (w: Word) => WordStatus
}

/**
 * Word details in a bottom sheet: big picture, word, examples, and Previous/Next to walk the deck
 * (also ← → keys and a horizontal swipe). Plays the word on open and on every step.
 */
export function WordSheet({ words, index, onIndex, icon, sticker, status }: Props) {
  const { t } = useTranslation()
  const showIpa = useSettings((s) => s.showIpa)
  const [dir, setDir] = useState(0)
  const w = index == null ? undefined : words[index]
  const go = (step: number) => {
    if (index == null) return
    const next = index + step
    if (next < 0 || next >= words.length) return
    setDir(step)
    onIndex(next)
  }

  useEffect(() => {
    if (w) void play(w.audio)
  }, [w])

  const open = w != null
  useEffect(() => {
    if (!open) return
    const body = document.body.style
    const prev = body.overflow
    body.overflow = 'hidden'
    return () => void (body.overflow = prev)
  }, [open])

  useEffect(() => {
    if (index == null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onIndex(null)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'ArrowRight') go(1)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  return (
    <AnimatePresence>
      {w && index != null && (
        <m.div key="word-sheet" className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-labelledby="word-sheet-title">
          <m.div
            className="absolute inset-0 bg-ink/40"
            onClick={() => onIndex(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: dur.fast }}
          />
          <m.div
            className="relative mx-auto flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-3xl bg-surface shadow-xl"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%', transition: { duration: dur.fast } }}
            transition={spring.soft}
          >
            <div className="flex items-center justify-between px-4 pt-3">
              <span className="text-sm font-semibold text-muted tabular-nums">
                {index + 1}/{words.length}
              </span>
              <button onClick={() => onIndex(null)} aria-label={t('common.close')} className="grid size-10 place-items-center rounded-full bg-ink/5 text-muted">
                <X size={20} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-3">
              <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                <m.div
                  key={w.id}
                  custom={dir}
                  variants={{
                    enter: (d: number) => ({ x: d * 60, opacity: 0 }),
                    center: { x: 0, opacity: 1 },
                    exit: (d: number) => ({ x: d * -60, opacity: 0 }),
                  }}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: dur.fast }}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.25}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -70) go(1)
                    else if (info.offset.x > 70) go(-1)
                  }}
                  className="space-y-3"
                >
                  <button onClick={() => void play(w.audio)} className="flex w-full flex-col items-center gap-2 pt-1 text-center">
                    <span className="grid size-44 place-items-center rounded-3xl bg-leaf-50">
                      <WordVisual emoji={w.emoji} icon={icon} size={88} image={sticker(w.id)} imageSize={160} alt={w.en} alive />
                    </span>
                    <span id="word-sheet-title" lang="en" className="text-3xl leading-tight font-bold">
                      {w.en}
                    </span>
                    {showIpa && <span className="font-mono text-sm text-muted">{w.ipa}</span>}
                    <span className="text-lg text-muted">{w.vi}</span>
                    <StatusPill status={status(w)} />
                  </button>
                  <Pressable
                    onClick={() => void play(w.audio)}
                    className="mx-auto flex min-h-11 items-center gap-2 rounded-full bg-leaf-500 px-5 font-semibold text-white"
                  >
                    <Volume2 size={20} /> {t('cards.hearWord')}
                  </Pressable>
                  <WordExamples word={w} />
                </m.div>
              </AnimatePresence>
            </div>

            <div className="flex gap-3 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <Pressable
                onClick={() => go(-1)}
                disabled={index === 0}
                className="flex min-h-13 flex-1 items-center justify-center gap-1 rounded-2xl bg-leaf-100 text-lg font-semibold text-leaf-700 disabled:opacity-40"
              >
                <ChevronLeft size={22} /> {t('cards.prevWord')}
              </Pressable>
              <Pressable
                onClick={() => go(1)}
                disabled={index === words.length - 1}
                className="flex min-h-13 flex-1 items-center justify-center gap-1 rounded-2xl bg-leaf-500 text-lg font-semibold text-white disabled:opacity-40"
              >
                {t('cards.nextWord')} <ChevronRight size={22} />
              </Pressable>
            </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
