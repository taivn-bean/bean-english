import clsx from 'clsx'
import { m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useGroupT } from '@/features/profile/useProfile'
import { RARITIES, rarityRank, type Rarity } from '@/shared/rarity'
import { spring, staggerItem, useStagger } from '@/shared/ui/motion'
import { tierClasses, TierRibbon, useStickerHint, useStickerLabel } from './Badge'
import { useStickers } from './useStickers'

/**
 * Avatar page: every sticker in a tier-coloured frame, sorted by rarity (filter chips per tier).
 * Locked ones are tier-tinted silhouettes with a progress hint ("12/30 ngày").
 * A just-earned sticker keeps its silhouette until the "new sticker" popup is closed; then it flies
 * from the popup into its slot (shared `layoutId`) and gets a shimmer.
 */
export function StickerAlbum() {
  const { t, tg } = useGroupT()
  const label = useStickerLabel()
  const hint = useStickerHint()
  const [filter, setFilter] = useState<Rarity | 'all'>('all')
  const list = useStagger('sticker-album')
  const { all, fresh } = useStickers()
  const earned = all.filter((s) => s.earned).length
  // by tier (stable: keeps the kind order inside a tier)
  const sorted = [...all].sort((a, b) => rarityRank(a.tier) - rarityRank(b.tier))
  const shown = filter === 'all' ? sorted : sorted.filter((s) => s.tier === filter)

  const freshIds = new Set(fresh.map((s) => s.id))
  const freshKey = [...freshIds].join(',')
  const prevFresh = useRef<string[]>([])
  const [landed, setLanded] = useState<string[]>([])
  useEffect(() => {
    const now = freshKey ? freshKey.split(',') : []
    const gone = prevFresh.current.filter((id) => !now.includes(id))
    if (gone.length) setLanded(gone)
    prevFresh.current = now
  }, [freshKey])

  const chip = (id: Rarity | 'all', text: string, count: string) => (
    <button
      key={id}
      onClick={() => setFilter(id)}
      aria-pressed={filter === id}
      data-tier={id === 'all' ? undefined : id}
      className={clsx(
        'flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-semibold',
        filter !== id ? 'border-line bg-surface text-muted' : id === 'all' ? 'border-leaf-500 bg-leaf-50 text-leaf-700' : 'tier-card tier-label',
      )}
    >
      {id !== 'all' && <span aria-hidden className="size-2.5 rounded-full" style={{ background: 'var(--tier-border)' }} />}
      {text}
      <span className="font-normal opacity-75">{count}</span>
    </button>
  )

  return (
    <section className="space-y-3" aria-labelledby="stickers-title">
      <div className="flex items-end justify-between gap-2">
        <h2 id="stickers-title" className="text-lg font-bold">
          {tg('rewards.title')}
        </h2>
        <span className="text-xs text-muted">{t('rewards.count', { earned, total: all.length })}</span>
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="group" aria-label={t('rarity.filter')}>
        {chip('all', t('rarity.all'), `${earned}/${all.length}`)}
        {RARITIES.map((r) => {
          const inTier = all.filter((s) => s.tier === r)
          return chip(r, t(`rarity.${r}`), `${inTier.filter((s) => s.earned).length}/${inTier.length}`)
        })}
      </div>
      <m.ul {...list} key={filter} className="grid grid-cols-3 gap-2 min-[400px]:grid-cols-4">
        {shown.map((s) => {
          const placed = s.earned && !freshIds.has(s.id)
          return (
            <m.li
              key={s.id}
              variants={staggerItem}
              data-tier={s.tier}
              className={clsx('flex flex-col items-center gap-1 rounded-2xl p-2 pt-2.5 text-center', placed ? tierClasses(s.tier) : 'tier-locked')}
              aria-label={`${label(s)} · ${t(`rarity.${s.tier}`)}${s.earned ? '' : ` (${hint(s, s.value)})`}`}
            >
              {placed ? (
                <m.span
                  layoutId={`sticker-${s.id}`}
                  transition={spring.soft}
                  aria-hidden
                  className={clsx('relative inline-block rounded-xl text-4xl leading-none', landed.includes(s.id) && 'shimmer')}
                >
                  {s.emoji}
                </m.span>
              ) : (
                <span aria-hidden className="tier-silhouette text-4xl leading-none">
                  {s.emoji}
                </span>
              )}
              <span className="relative text-[11px] leading-tight font-medium">{label(s)}</span>
              {placed ? (
                <TierRibbon tier={s.tier} className="relative" />
              ) : (
                <span className="tier-label text-[10px] font-semibold">{hint(s, s.value)}</span>
              )}
            </m.li>
          )
        })}
      </m.ul>
    </section>
  )
}
