import { useRouterState } from '@tanstack/react-router'
import { AnimatePresence, m } from 'motion/react'
import { useGroupT } from '@/features/profile/useProfile'
import { Confetti } from '@/features/cards/Celebration'
import { useTourActive } from '@/features/tour/tourState'
import { spring } from '@/shared/ui/motion'
import { Pressable } from '@/shared/ui/Pressable'
import { markStickersSeen, useStickers } from './useStickers'

/**
 * Celebrates stickers the child just earned (once each). Waits while a card session is running.
 * Each sticker shares a `layoutId` with its album slot: closing the popup on the avatar page makes
 * the sticker fly into place (see StickerAlbum).
 */
export function NewStickerPopup() {
  const { t, tg } = useGroupT()
  const { fresh, profileId } = useStickers()
  const path = useRouterState({ select: (s) => s.location.pathname })
  const touring = useTourActive((s) => s.active)
  const open = fresh.length > 0 && profileId != null && path !== '/cards/study' && !touring
  const close = () => profileId != null && markStickersSeen(profileId, fresh.map((s) => s.id))
  return (
    <AnimatePresence>
      {open && (
        <m.div
          key="sticker-popup"
          className="fixed inset-0 z-50 grid place-items-center p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sticker-title"
        >
          <m.div className="absolute inset-0 bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
          <Confetti />
          <m.div
            className="relative w-full max-w-xs space-y-4 rounded-3xl bg-surface p-6 text-center shadow-xl"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0, transition: { duration: 0.2 } }}
            transition={spring.bouncy}
          >
            <p id="sticker-title" className="text-lg font-bold">
              {tg('rewards.newTitle', { count: fresh.length })}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {fresh.slice(0, 6).map((s, i) => (
                <span key={s.id} className="flex w-24 flex-col items-center gap-1">
                  <m.span
                    layoutId={`sticker-${s.id}`}
                    aria-hidden
                    className="shimmer inline-block rounded-2xl text-6xl leading-none"
                    initial={{ scale: 0, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ ...spring.bouncy, delay: 0.15 + i * 0.08 }}
                  >
                    {s.emoji}
                  </m.span>
                  <span className="text-xs font-semibold">{t(`rewards.kind.${s.kind}`, { count: s.need })}</span>
                </span>
              ))}
            </div>
            <Pressable autoFocus onClick={close} className="min-h-12 w-full rounded-2xl bg-leaf-500 font-bold text-white">
              {t('rewards.ok')}
            </Pressable>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
