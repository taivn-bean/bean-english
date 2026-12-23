// Shared motion tokens. Rules: animate transform + opacity only, short tweens for UI (100–200ms), springs only for celebrations.
// Reduced motion: <MotionProvider> sets reducedMotion="user" (motion then keeps only opacity);
// CSS animations are switched off/faded in styles.css under prefers-reduced-motion.
import { useEffect, useRef, useState } from 'react'
import type { Transition, Variants } from 'motion/react'

export const dur = { fast: 0.15, base: 0.25, slow: 0.35 } as const

export const spring = {
  /** taps, toggles: settles in ~250ms with a hint of overshoot */
  snappy: { type: 'spring', stiffness: 600, damping: 30 },
  /** entrances, bars, layout moves */
  soft: { type: 'spring', stiffness: 320, damping: 30 },
  /** celebratory pops (correct answer, new sticker, heart) */
  bouncy: { type: 'spring', stiffness: 500, damping: 14 },
} satisfies Record<string, Transition>

/** Scale while pressed (tappable cards and buttons). */
export const PRESS_SCALE = 0.97
/** Press down/up: short ease-out tween, no overshoot (never delays the click). */
export const pressTransition: Transition = { type: 'tween', duration: 0.1, ease: 'easeOut' }

/** Parent of a staggered list: children use `staggerItem`. 20ms apart, capped at 150ms total. */
export const staggerList: Variants = {
  hidden: {},
  show: { transition: { delayChildren: (i: number) => Math.min(i * 0.02, 0.15) } },
}

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { type: 'tween', duration: 0.18, ease: 'easeOut' } },
}

/** Always-animating list container (game rounds). Lists on pages use `useStagger` instead. */
export const staggerProps = { variants: staggerList, initial: 'hidden', animate: 'show' } as const

// List keys that already animated this app session: revisits render instantly.
const seenLists = new Set<string>()

/**
 * Props for a staggered list container (`<m.ul {...useStagger('home-topics')}>`). Animates only the first
 * time `key` is shown per session; afterwards `initial={false}` (children start in their final state).
 * `initial` is only read on mount, so flipping it after the effect marks the key seen is harmless.
 */
export function useStagger(key: string) {
  const first = !seenLists.has(key)
  useEffect(() => void seenLists.add(key), [key])
  return first ? staggerProps : ({ variants: staggerList, initial: false, animate: 'show' } as const)
}

export const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Number that counts up from its previous value (0 on mount) to `value` in ~`ms`.
 * Plain rAF (no motion import) so it stays tiny on the home screen. Instant with reduced motion.
 */
export function useCountUp(value: number, ms = 600) {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? value : 0))
  const from = useRef(shown)
  useEffect(() => {
    const start = from.current
    if (start === value || prefersReducedMotion()) {
      from.current = value
      setShown(value)
      return
    }
    const t0 = performance.now()
    let raf = requestAnimationFrame(function frame(now) {
      const k = Math.min(1, (now - t0) / ms)
      const v = Math.round(start + (value - start) * (1 - (1 - k) ** 3))
      from.current = v
      setShown(v)
      if (k < 1) raf = requestAnimationFrame(frame)
    })
    return () => cancelAnimationFrame(raf)
  }, [value, ms])
  return shown
}
