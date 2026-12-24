import { useRouterState } from '@tanstack/react-router'
import clsx from 'clsx'
import { AnimatePresence, m } from 'motion/react'
import { useGroupT } from '@/features/profile/useProfile'
import { Confetti } from '@/features/cards/Celebration'
import { useTourActive } from '@/features/tour/tourState'
import { highestRarity, rarityRank, type Rarity } from '@/shared/rarity'
import { Burst } from '@/shared/ui/Burst'
import { dur, spring } from '@/shared/ui/motion'
import { Pressable } from '@/shared/ui/Pressable'
import { BadgeArt, tierClasses, TierRibbon, useStickerLabel } from './Badge'
import { markStickersSeen, useStickers } from './useStickers'

/** Reveal intensity by the best tier in the batch: more confetti, a bigger burst and aura — same timing. */
const REVEAL: Record<Rarity, { confetti: number; burst: number; aura: boolean }> = {
  common: { confetti: 40, burst: 0, aura: false },
  uncommon: { confetti: 60, burst: 6, aura: false },
  rare: { confetti: 80, burst: 8, aura: true },
  epic: { confetti: 100, burst: 10, aura: true },
  legendary: { confetti: 130, burst: 12, aura: true },
  mythic: { confetti: 160, burst: 14, aura: true },
}

/**
 * Celebrates stickers the learner just earned (once each). Waits while a card session is running.
 * Each sticker shares a `layoutId` with its album slot: closing the popup on the avatar page makes
 * the sticker fly into place (see StickerAlbum).
 */
export function NewStickerPopup() {
  const { t, tg } = useGroupT()
  const label = useStickerLabel()
  const { fresh, profileId } = useStickers()
  const path = useRouterState({ select: (s) => s.location.pathname })
  const touring = useTourActive((s) => s.active)
  const open = fresh.length > 0 && profileId != null && path !== '/cards/study' && !touring
  const close = () => profileId != null && markStickersSeen(profileId, fresh.map((s) => s.id))
  // rarest first, so the big one is what the eye lands on
  const shown = [...fresh].sort((a, b) => rarityRank(b.tier) - rarityRank(a.tier)).slice(0, 6)
  const top = highestRarity(fresh.map((s) => s.tier)) ?? 'common'
  const fx = REVEAL[top]
  return (
    <AnimatePresence>
      {open && (
        <m.div key="sticker-popup" className="fixed inset-0 z-50 grid place-items-center p-6" role="dialog" aria-modal="true" aria-labelledby="sticker-title">
          <m.div className="absolute inset-0 bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: dur.base }} />
          <Confetti pieces={fx.confetti} />
          <m.div
            data-tier={top}
            className={clsx('relative w-full max-w-xs space-y-4 rounded-3xl bg-surface p-6 text-center shadow-xl', rarityRank(top) >= rarityRank('rare') && 'tier-card')}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0, transition: { duration: dur.fast } }}
            transition={spring.bouncy}
          >
            <p id="sticker-title" className="relative text-lg font-bold">
              {tg('rewards.newTitle', { count: fresh.length })}
            </p>
            <div className="relative flex flex-wrap justify-center gap-3">
              {shown.map((s, i) => (
                <span key={s.id} className="flex w-24 flex-col items-center gap-1.5">
                  <span data-tier={s.tier} className="tier-label relative grid size-20 place-items-center">
                    {i === 0 && fx.aura && <span aria-hidden className="tier-aura absolute -inset-5 rounded-full" />}
                    {i === 0 && fx.burst > 0 && (
                      <Burst count={fx.burst} distance={52 + fx.burst * 2} size={14}>
                        ✦
                      </Burst>
                    )}
                    <span className={clsx('relative grid size-20 place-items-center rounded-2xl', tierClasses(s.tier))}>
                      <m.span
                        layoutId={`sticker-${s.id}`}
                        aria-hidden
                        className="relative inline-block"
                        initial={{ scale: 0, rotate: -20 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ ...spring.bouncy, delay: 0.12 + i * 0.06 }}
                      >
                        <BadgeArt sticker={s} className="size-16 text-5xl" />
                      </m.span>
                    </span>
                  </span>
                  <TierRibbon tier={s.tier} />
                  <span className="text-xs font-semibold">{label(s)}</span>
                </span>
              ))}
            </div>
            <Pressable autoFocus onClick={close} className="relative min-h-12 w-full rounded-2xl bg-leaf-500 font-bold text-white">
              {t('rewards.ok')}
            </Pressable>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
