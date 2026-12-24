import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { contentIndexQuery } from '@/features/content/content'
import { useGroupT } from '@/features/profile/useProfile'
import { PackStore } from '@/shared/packs'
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

// Badge pictures: one precached pack (scripts/pack-badges.mjs), loaded once, sliced per badge.
// Plain fetch: the service worker serves it from the precache (offline from the first load).
const badgePacks = new PackStore('image/webp', async (url) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  return res.blob()
})

/** Object URL of a badge picture, or null while the pack loads / if it failed. */
function useBadgeUrl(id: string) {
  const badges = useQuery(contentIndexQuery).data?.badges
  const { isSuccess } = useQuery({
    queryKey: ['badges', badges?.packs[0]],
    enabled: !!badges,
    queryFn: async () => {
      badgePacks.register(badges!)
      await badgePacks.load(badges!.packs[0])
      return true
    },
  })
  return isSuccess ? badgePacks.urlNow(id) : null
}

/**
 * A sticker's picture in a fixed box (`className` sets the size; text size is for the emoji fallback).
 * Locked: a tier-tinted silhouette of the same picture. Emoji while the pack loads or if it fails.
 * Put it inside the tier frame (`data-tier` on an ancestor).
 */
export function BadgeArt({ sticker, locked = false, className }: { sticker: Pick<Sticker, 'id' | 'emoji'>; locked?: boolean; className: string }) {
  const url = useBadgeUrl(sticker.id)
  if (!url)
    return (
      <span aria-hidden className={clsx('grid place-items-center leading-none', locked && 'tier-silhouette', className)}>
        {sticker.emoji}
      </span>
    )
  if (locked) return <span aria-hidden className={clsx('badge-silhouette block', className)} style={{ maskImage: `url(${url})`, WebkitMaskImage: `url(${url})` }} />
  return <img src={url} alt="" draggable={false} decoding="async" className={clsx('block object-contain select-none', className)} />
}
