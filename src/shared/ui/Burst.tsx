import { m } from 'motion/react'
import type { ReactNode } from 'react'

/**
 * Small particle burst radiating from the centre of the (relative) parent: stars on a right answer,
 * hearts on a favorite. Re-mount (change `key`) to play again. Decorative: aria-hidden, no pointer events.
 * With reduced motion, motion drops the movement and the particles just fade.
 */
export function Burst({ children, count = 8, distance = 56, size = 16 }: { children: ReactNode; count?: number; distance?: number; size?: number }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center overflow-visible">
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 - Math.PI / 2
        const d = distance * (0.8 + ((i * 37) % 10) / 25)
        return (
          <m.span
            key={i}
            className="col-start-1 row-start-1 leading-none"
            style={{ fontSize: size }}
            initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
            animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, scale: 1, opacity: 0, rotate: i % 2 ? 40 : -40 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22, opacity: { duration: 0.35, delay: 0.25 } }}
          >
            {children}
          </m.span>
        )
      })}
    </span>
  )
}
