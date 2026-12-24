import clsx from 'clsx'
import { useState, type AnimationEvent } from 'react'
import { TopicIcon } from '@/shared/ui/TopicIcon'

type Props = {
  emoji?: string
  icon: string
  /** emoji / icon size (px) */
  size: number
  className?: string
  /** Word picture URL (useStickers). If missing or it fails to load, the emoji (or deck icon) is shown instead. */
  image?: string
  /** picture size (px), default `size`: pictures carry more detail than an emoji, so they are shown bigger */
  imageSize?: number
  /** Accessible name of the picture (the English word). Omit when the text is next to it or must stay hidden (game). */
  alt?: string
  /** Idle "breathing" bob (big pictures on cards/game); off for small inline uses. */
  alive?: boolean
}

/**
 * Picture of a word: sticker image → emoji → deck icon (abstract words). Wiggles when tapped
 * (the tap still reaches the parent: flip the card, pick the answer).
 */
export function WordVisual({ emoji, icon, size, className, image, imageSize = size, alt, alive = false }: Props) {
  const [broken, setBroken] = useState(false)
  const [wiggle, setWiggle] = useState(false)
  const endWiggle = (e: AnimationEvent) => e.animationName === 'wiggle' && setWiggle(false)

  let art
  if (image && !broken)
    art = (
      <img
        src={image}
        alt={alt ?? ''}
        draggable={false}
        decoding="async"
        width={imageSize}
        height={imageSize}
        onError={() => setBroken(true)}
        className="sticker-img object-contain"
        // big pictures shrink on narrow phones (58vw ≈ 65% of the card), still a fixed box → no layout shift
        style={{ width: imageSize, height: imageSize, maxWidth: '58vw', maxHeight: '58vw' }}
      />
    )
  else if (emoji)
    art = (
      <span className="leading-none" style={{ fontSize: size }}>
        {emoji}
      </span>
    )
  else art = <TopicIcon name={icon} size={size * 0.8} className="text-leaf-600" />

  // two layers so the bob and the wiggle transforms don't overwrite each other
  return (
    <span aria-hidden={!(alt && image && !broken)} className={clsx('inline-block select-none', alive && 'animate-bob', className)}>
      <span className={clsx('inline-grid place-items-center', wiggle && 'animate-wiggle')} onPointerDown={() => setWiggle(true)} onAnimationEnd={endWiggle}>
        {art}
      </span>
    </span>
  )
}
