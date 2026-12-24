import { m, useMotionValue, useReducedMotion, useSpring, useTransform, type PanInfo, type Variants } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { prefersReducedMotion, spring } from '@/shared/ui/motion'

/** Horizontal drag (px) that counts as a swipe answer. */
const SWIPE_AT = 90
/** ...or a quick flick (px/s), even if shorter. */
const FLICK_AT = 600

type Props = {
  flipped: boolean
  onFlip: () => void
  /** Called once the user swipes a flipped card: right = known, left = not yet. Runs inside the gesture (audio may start). */
  onSwipe: (known: boolean) => void
  front: ReactNode
  back: ReactNode
  labels: { flip: string; flipBack: string; known: string; again: string }
}

/**
 * Enter: the next card rises from underneath the one leaving. Exit: flies off towards the answer
 * (`custom` on the parent <AnimatePresence>: 1 = known/right, -1 = again/left), staying on top.
 */
const swipeCardVariants: Variants = {
  enter: { opacity: 0, scale: 0.9, y: 28 },
  center: { opacity: 1, scale: 1, y: 0, zIndex: 1, transition: spring.soft },
  exit: (dir: number) => ({ x: dir * 420, rotate: dir * 18, opacity: 0, zIndex: 2, transition: { ...spring.soft, opacity: { duration: 0.3 } } }),
}

/**
 * Flash-card: tap to flip (3D, spring with a little overshoot); once flipped, drag right/left to
 * answer. While dragging the card follows the finger, rotates and tilts, and tints green (know) or
 * peach (again). Drag is horizontal only, so a long back side still scrolls vertically.
 * Render inside <AnimatePresence custom={dir}> with a `key` per card.
 */
export function SwipeCard({ flipped, onFlip, onSwipe, front, back, labels }: Props) {
  const x = useMotionValue(0)
  // reduced motion: the card still follows the finger, but without rotation/tilt
  const still = !!useReducedMotion()
  const rotate = useTransform(x, [-240, 240], still ? [0, 0] : [-12, 12])
  const knownHint = useTransform(x, [0, SWIPE_AT], [0, 1])
  const againHint = useTransform(x, [-SWIPE_AT, 0], [1, 0])
  const knownTint = useTransform(knownHint, (v) => v * 0.35)
  const againTint = useTransform(againHint, (v) => v * 0.35)

  // flip angle springs (overshoot), plus a small 3D tilt that follows the drag
  const flip = useSpring(flipped ? 180 : 0, { stiffness: 260, damping: 17 })
  useEffect(() => {
    if (prefersReducedMotion()) flip.jump(flipped ? 180 : 0)
    else flip.set(flipped ? 180 : 0)
  }, [flipped, flip])
  const tilt = useTransform(x, [-240, 240], still ? [0, 0] : [10, -10])
  const rotateY = useTransform(() => flip.get() + tilt.get())

  const dragged = useRef(false)
  const end = (_: unknown, info: PanInfo) => {
    const { offset, velocity } = info
    if (Math.abs(offset.x) >= SWIPE_AT || Math.abs(velocity.x) >= FLICK_AT) onSwipe(offset.x > 0)
  }

  const face = 'flex min-h-[52dvh] flex-col items-center justify-center gap-4 rounded-[2rem] border-2 border-leaf-200 bg-surface p-5 text-center shadow-sm [backface-visibility:hidden] [grid-area:1/1]'

  return (
    <m.div
      variants={swipeCardVariants}
      initial="enter"
      animate="center"
      exit="exit"
      role="button"
      tabIndex={0}
      aria-label={flipped ? labels.flipBack : labels.flip}
      data-no-press=""
      drag={flipped ? 'x' : false}
      dragSnapToOrigin
      dragElastic={0.9}
      dragTransition={{ bounceStiffness: 500, bounceDamping: 28 }}
      onPointerDown={() => (dragged.current = false)}
      onDragStart={() => (dragged.current = true)}
      onDragEnd={end}
      onClick={() => !dragged.current && onFlip()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onFlip())}
      whileTap={flipped ? undefined : { scale: 0.97 }}
      style={{ x, rotate }}
      className="relative select-none [grid-area:1/1]"
    >
      <m.div className="grid [transform-style:preserve-3d]" style={{ rotateY, transformPerspective: 1200 }}>
        <div className={face} inert={flipped} aria-hidden={flipped}>
          {front}
        </div>
        <div className={`${face} [transform:rotateY(180deg)]`} inert={!flipped} aria-hidden={!flipped}>
          {back}
        </div>
      </m.div>
      {/* direction tint + stamp, opacity only */}
      <m.div aria-hidden className="pointer-events-none absolute inset-0 rounded-[2rem] bg-leaf-400" style={{ opacity: knownTint }} />
      <m.div aria-hidden className="pointer-events-none absolute inset-0 rounded-[2rem] bg-peach" style={{ opacity: againTint }} />
      <m.span
        aria-hidden
        className="pointer-events-none absolute top-5 left-5 -rotate-12 rounded-xl border-4 border-leaf-500 bg-surface/80 px-3 py-1 text-xl font-extrabold text-leaf-600 uppercase"
        style={{ opacity: knownHint }}
      >
        {labels.known}
      </m.span>
      <m.span
        aria-hidden
        className="pointer-events-none absolute top-5 right-5 rotate-12 rounded-xl border-4 border-peach bg-surface/80 px-3 py-1 text-xl font-extrabold text-peach-700 uppercase"
        style={{ opacity: againHint }}
      >
        {labels.again}
      </m.span>
    </m.div>
  )
}
