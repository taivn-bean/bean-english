import { m } from 'motion/react'
import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '@/shared/ui/motion'

const COLORS = ['#7cc576', '#f2a65a', '#6aa9e9', '#e57fa8', '#f5c242', '#a58be0']
const LIFE_MS = 2800

type Bit = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; w: number; h: number; color: string; round: boolean; wobble: number }

/**
 * Confetti burst on a <canvas> (no library, offline): pieces shoot up from two points near the
 * bottom corners, then fall with gravity, air drag, spin and a little flutter. Stops by itself after
 * ~3s and frees the canvas. Nothing is drawn with reduced motion.
 */
export function Confetti({ pieces = 90 }: { pieces?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || prefersReducedMotion()) return
    const dpr = Math.min(devicePixelRatio || 1, 2)
    const w = innerWidth
    const h = innerHeight
    canvas.width = w * dpr
    canvas.height = h * dpr
    ctx.scale(dpr, dpr)

    const bits: Bit[] = Array.from({ length: pieces }, (_, i) => {
      const left = i % 2 === 0
      const angle = (left ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.9
      const speed = 11 + Math.random() * 9
      const size = 6 + Math.random() * 6
      return {
        x: left ? w * 0.1 : w * 0.9,
        y: h * 0.85,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.35,
        w: size,
        h: size * (Math.random() > 0.5 ? 1 : 1.7),
        color: COLORS[i % COLORS.length],
        round: Math.random() > 0.6,
        wobble: Math.random() * Math.PI * 2,
      }
    })

    const t0 = performance.now()
    let last = t0
    let raf = requestAnimationFrame(function frame(now) {
      const k = Math.min(2, (now - last) / 16.67) // frame-rate independent (60/120Hz)
      last = now
      const age = now - t0
      ctx.clearRect(0, 0, w, h)
      ctx.globalAlpha = age > LIFE_MS - 600 ? Math.max(0, (LIFE_MS - age) / 600) : 1
      for (const b of bits) {
        b.vy += 0.35 * k // gravity
        b.vx *= 0.985 ** k // air drag
        b.vy *= 0.985 ** k
        b.wobble += 0.12 * k
        b.x += (b.vx + Math.sin(b.wobble) * 0.8) * k
        b.y += b.vy * k
        b.rot += b.vr * k
        ctx.save()
        ctx.translate(b.x, b.y)
        ctx.rotate(b.rot)
        ctx.scale(1, Math.cos(b.wobble)) // flip in 3D-ish as it flutters
        ctx.fillStyle = b.color
        if (b.round) {
          ctx.beginPath()
          ctx.arc(0, 0, b.w / 2, 0, Math.PI * 2)
          ctx.fill()
        } else ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h)
        ctx.restore()
      }
      if (age < LIFE_MS) raf = requestAnimationFrame(frame)
      else ctx.clearRect(0, 0, w, h)
    })
    return () => cancelAnimationFrame(raf)
  }, [pieces])
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-50 size-full" />
}

/** Mochi the puppy (🐶 placeholder until the sticker art exists) hopping with joy. */
export function Mascot({ className, size = 48 }: { className?: string; size?: number }) {
  return (
    <m.span
      aria-hidden
      className={`inline-block leading-none select-none ${className ?? ''}`}
      style={{ fontSize: size }}
      initial={{ scale: 0, y: 20 }}
      animate={{ scale: 1, y: [0, -18, 0], rotate: [0, -8, 8, 0] }}
      transition={{
        scale: { type: 'spring', stiffness: 500, damping: 14, delay: 0.2 },
        y: { duration: 0.6, ease: 'easeOut', repeat: 3, repeatDelay: 0.25, delay: 0.4 },
        rotate: { duration: 0.6, repeat: 3, repeatDelay: 0.25, delay: 0.4 },
      }}
    >
      🐶
    </m.span>
  )
}
