import clsx from 'clsx'
import { useGroupT } from '@/features/profile/useProfile'
import { hasHolo, hasShine, type Rarity } from '@/shared/rarity'
import type { Sticker } from './stickers'

/** Tier-coloured frame classes for any element (`data-tier` must be set on it). */
export const tierClasses = (tier: Rarity) => clsx('tier-card', hasShine(tier) && 'tier-shine', hasHolo(tier) && 'tier-holo')

/** Small ribbon with the tier name ("Hiếm"). */
export function TierRibbon({ tier, className }: { tier: Rarity; className?: string }) {
  const { t } = useGroupT()
  return (
    <span data-tier={tier} className={clsx('tier-ribbon rounded-full px-1.5 py-px text-[9px] leading-tight font-bold tracking-wide uppercase', className)}>
      {t(`rarity.${tier}`)}
    </span>
  )
}

/** Sticker label ("Chuỗi 7 ngày"), group-aware. */
export function useStickerLabel() {
  const { tg } = useGroupT()
  return (s: Pick<Sticker, 'kind' | 'need'>) => tg(`rewards.kind.${s.kind}`, { count: s.need })
}

/** "12/30 ngày": progress toward a locked sticker. */
export function useStickerHint() {
  const { t } = useGroupT()
  return (s: Pick<Sticker, 'kind' | 'need'>, value: number) => t(`rewards.hint.${s.kind}`, { value, need: s.need })
}
