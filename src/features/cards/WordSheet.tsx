import { AnimatePresence, LazyMotion, m, type PanInfo } from 'motion/react'
import { ChevronLeft, ChevronRight, Volume2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Sheet } from 'react-modal-sheet'
import { play } from '@/features/audio/audio'
import type { Word } from '@/features/content/content'
import { useSettings } from '@/shared/settings'
import { dur } from '@/shared/ui/motion'
import { Pressable } from '@/shared/ui/Pressable'
import { StatusPill, type WordStatus } from './StatusPill'
import { WordExamples } from './WordExamples'
import { WordVisual } from './WordVisual'

const loadFeatures = () => import('@/shared/ui/motionFeatures').then((r) => r.default)
/** closed · half (picture, word, hear button) · full (all examples) */
const SNAPS = [0, 0.6, 1]
const HALF = 1
const SWIPE = 70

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
 * snaps at 60% and full height, scroll-vs-drag handled for iOS). Previous/Next stay pinned to the
 * screen bottom; a horizontal swipe or ← → also steps. Plays the word on open and on every step.
 * Loaded lazily by the deck page, so the library stays out of the startup bundle.
 */
export function WordSheet({ words, index, onIndex, icon, sticker, status }: Props) {
  const { t } = useTranslation()
  const showIpa = useSettings((s) => s.showIpa)
  const [dir, setDir] = useState(0)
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
  const onPanEnd = (_: unknown, info: PanInfo) => {
    const { x, y } = info.offset
    if (Math.abs(x) > SWIPE && Math.abs(x) > Math.abs(y) * 2) go(x < 0 ? 1 : -1)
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
      <Sheet isOpen={open} onClose={close} snapPoints={SNAPS} initialSnap={HALF} unstyled>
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

          <Sheet.Content scrollClassName="overscroll-contain px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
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
                onPanEnd={onPanEnd}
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
                <WordExamples word={w} />
              </m.div>
            </AnimatePresence>
          </Sheet.Content>
        </Sheet.Container>
        <Sheet.Backdrop onTap={close} className="bg-ink/40" />

        {/* pinned to the screen (not the sheet), so it stays reachable at the 60% snap */}
        <m.div
          className="pointer-events-auto absolute inset-x-0 bottom-0 z-[3] mx-auto flex max-w-lg gap-3 border-t border-line bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          initial={{ y: '100%' }}
          animate={{ y: open ? 0 : '100%' }}
          transition={{ duration: dur.base }}
        >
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
        </m.div>
      </Sheet>
    </LazyMotion>
  )
}
