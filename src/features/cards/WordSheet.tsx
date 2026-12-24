import { AnimatePresence, LazyMotion, m } from 'motion/react'
import { ChevronDown, ChevronLeft, ChevronRight, Volume2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Sheet } from 'react-modal-sheet'
import { play } from '@/features/audio/audio'
import { useGroupT } from '@/features/profile/useProfile'
import type { Word } from '@/features/content/content'
import { useSettings } from '@/shared/settings'
import { dur } from '@/shared/ui/motion'
import { Pressable } from '@/shared/ui/Pressable'
import { StatusPill, type WordStatus } from './StatusPill'
import { WordExamples } from './WordExamples'
import { WordVisual } from './WordVisual'

const loadFeatures = () => import('@/shared/ui/motionFeatures').then((r) => r.default)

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
 * Word details in a draggable bottom sheet (react-modal-sheet: drag handle, swipe down to close,
 * sized to its content, scroll-vs-drag handled for iOS). The 5 examples sit in a collapsible
 * section with Previous/Next right below (← → also step). Plays the word on open and on every step.
 * Loaded lazily by the deck page, so the library stays out of the startup bundle.
 */
export function WordSheet({ words, index, onIndex, icon, sticker, status }: Props) {
  const { t } = useTranslation()
  const { tg } = useGroupT()
  const showIpa = useSettings((s) => s.showIpa)
  const [dir, setDir] = useState(0)
  // examples open/closed sticks while stepping through words
  const [examplesOpen, setExamplesOpen] = useState(false)
  // keep the last word while the sheet animates out
  const [shownIndex, setShownIndex] = useState(index ?? 0)
  if (index != null && index !== shownIndex) setShownIndex(index)
  const w = words[shownIndex]
  const open = index != null
  const close = () => onIndex(null)
  const go = (step: number) => {
    if (index == null) return
    const next = index + step
    if (next < 0 || next >= words.length) return
    setDir(step)
    onIndex(next)
  }

  useEffect(() => {
    if (open && w) void play(w.audio)
  }, [open, w])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'ArrowRight') go(1)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  if (!w) return null
  return (
    // the library renders `motion.*`; the app's LazyMotion is strict, so relax it for this subtree only
    <LazyMotion features={loadFeatures}>
      <Sheet isOpen={open} onClose={close} detent="content" avoidKeyboard={false} unstyled>
        <Sheet.Container
          role="dialog"
          aria-modal="true"
          aria-labelledby="word-sheet-title"
          className="mx-auto max-w-lg rounded-t-3xl bg-surface shadow-[0_-4px_24px_rgb(0_0_0/0.18)] right-0"
        >
          <Sheet.Header className="relative flex items-center justify-between px-4 pt-2 pb-1">
            <span className="w-12 text-sm font-semibold text-muted tabular-nums">
              {shownIndex + 1}/{words.length}
            </span>
            <span aria-hidden className="h-1.5 w-11 rounded-full bg-ink/15" />
            <span className="flex w-12 justify-end">
              <button onClick={close} aria-label={t('common.close')} className="grid size-10 place-items-center rounded-full bg-ink/5 text-muted">
                <X size={20} />
              </button>
            </span>
          </Sheet.Header>

          <Sheet.Content scrollClassName="overscroll-contain px-4 pb-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.5rem))]">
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
                className="space-y-3"
              >
                <button onClick={() => void play(w.audio)} className="flex w-full flex-col items-center gap-1.5 text-center">
                  <span className="grid size-40 place-items-center rounded-3xl bg-leaf-50">
                    <WordVisual emoji={w.emoji} icon={icon} size={80} image={sticker(w.id)} imageSize={148} alt={w.en} alive />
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
                <details
                  open={examplesOpen}
                  onToggle={(e) => setExamplesOpen(e.currentTarget.open)}
                  className="group rounded-2xl border border-line"
                >
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 font-semibold [&::-webkit-details-marker]:hidden">
                    {tg('cards.examples')}
                    <ChevronDown size={20} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="space-y-2 px-3 pb-3">
                    <WordExamples word={w} title={false} />
                  </div>
                </details>
              </m.div>
            </AnimatePresence>
            <div className="mt-4 flex gap-3">
              <Pressable
                onClick={() => go(-1)}
                disabled={shownIndex === 0}
                className="flex min-h-13 flex-1 items-center justify-center gap-1 rounded-2xl bg-leaf-100 text-lg font-semibold text-leaf-700 disabled:opacity-40"
              >
                <ChevronLeft size={22} /> {t('cards.prevWord')}
              </Pressable>
              <Pressable
                onClick={() => go(1)}
                disabled={shownIndex === words.length - 1}
                className="flex min-h-13 flex-1 items-center justify-center gap-1 rounded-2xl bg-leaf-500 text-lg font-semibold text-white disabled:opacity-40"
              >
                {t('cards.nextWord')} <ChevronRight size={22} />
              </Pressable>
            </div>
          </Sheet.Content>
        </Sheet.Container>
        <Sheet.Backdrop onTap={close} className="bg-ink/40" />

      </Sheet>
    </LazyMotion>
  )
}
