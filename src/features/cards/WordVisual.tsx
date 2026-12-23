import clsx from 'clsx'
import { useState, type AnimationEvent } from 'react'
import { TopicIcon } from '@/shared/ui/TopicIcon'

type Props = {
  emoji?: string
  icon: string
  size: number
  className?: string
  /**
   * Optional picture (e.g. future `/art/stickers/<id>.webp`). Not wired anywhere yet: if it's missing
   * or fails to load, the emoji (or deck icon) is shown instead.
   */
  image?: string
  /** Idle "breathing" bob (big pictures on cards/game); off for small inline uses. */
  alive?: boolean
}

/**
 * Picture of a word: sticker image → emoji → deck icon (abstract words). Wiggles when tapped
 * (the tap still reaches the parent: flip the card, pick the answer).
 */
export function WordVisual({ emoji, icon, size, className, image, alive = false }: Props) {
  const [broken, setBroken] = useState(false)
  const [wiggle, setWiggle] = useState(false)
  const endWiggle = (e: AnimationEvent) => e.animationName === 'wiggle' && setWiggle(false)

  let art
  if (image && !broken)
    art = <img src={image} alt="" draggable={false} width={size} height={size} onError={() => setBroken(true)} className="object-contain" style={{ width: size, height: size }} />
  else if (emoji)
    art = (
      <span className="leading-none" style={{ fontSize: size }}>
        {emoji}
      </span>
    )
  else art = <TopicIcon name={icon} size={size * 0.8} className="text-leaf-600" />

  // two layers so the bob and the wiggle transforms don't overwrite each other
  return (
    <span aria-hidden className={clsx('inline-block select-none', alive && 'animate-bob', className)}>
      <span className={clsx('inline-grid place-items-center', wiggle && 'animate-wiggle')} onPointerDown={() => setWiggle(true)} onAnimationEnd={endWiggle}>
        {art}
      </span>
    </span>
  )
}
