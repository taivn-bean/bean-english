import clsx from 'clsx'
import { m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useGroupT } from '@/features/profile/useProfile'
import { spring, staggerItem, useStagger } from '@/shared/ui/motion'
import { useStickers } from './useStickers'

/**
 * Avatar page: every sticker, earned ones in color, locked ones as silhouettes with progress.
 * A just-earned sticker keeps its silhouette until the "new sticker" popup is closed; then it flies
 * from the popup into its slot (shared `layoutId`) and gets a shimmer.
 */
export function StickerAlbum() {
  const { t, tg } = useGroupT()
  const list = useStagger('sticker-album')
  const { all, fresh } = useStickers()
  const earned = all.filter((s) => s.earned).length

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

  return (
    <section className="space-y-3" aria-labelledby="stickers-title">
      <div className="flex items-end justify-between gap-2">
        <h2 id="stickers-title" className="text-lg font-bold">
          {tg('rewards.title')}
        </h2>
        <span className="text-xs text-muted">{t('rewards.count', { earned, total: all.length })}</span>
      </div>
      <m.ul {...list} className="grid grid-cols-4 gap-2">
        {all.map((s) => {
          const placed = s.earned && !freshIds.has(s.id)
          return (
            <m.li
              key={s.id}
              variants={staggerItem}
              className={clsx('flex flex-col items-center gap-1 rounded-2xl border p-2 text-center', placed ? 'border-leaf-200 bg-leaf-50' : 'border-line bg-surface')}
              aria-label={`${t(`rewards.kind.${s.kind}`, { count: s.need })}${s.earned ? '' : ` (${s.value}/${s.need})`}`}
            >
              {placed ? (
                <m.span
                  layoutId={`sticker-${s.id}`}
                  transition={spring.soft}
                  aria-hidden
                  className={clsx('inline-block rounded-xl text-4xl leading-none', landed.includes(s.id) && 'shimmer')}
                >
                  {s.emoji}
                </m.span>
              ) : (
                <span aria-hidden className="silhouette text-4xl leading-none">
                  {s.emoji}
                </span>
              )}
              <span className="text-[11px] leading-tight font-medium">{t(`rewards.kind.${s.kind}`, { count: s.need })}</span>
              {!s.earned && (
                <span className="text-[10px] text-muted">
                  {s.value}/{s.need}
                </span>
              )}
            </m.li>
          )
        })}
      </m.ul>
    </section>
  )
}
