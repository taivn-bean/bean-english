import { m, type HTMLMotionProps } from 'motion/react'
import { PRESS_SCALE, pressTransition } from './motion'

/**
 * Button that dips to 0.97 while pressed (100ms ease-out, no overshoot) (iOS has no vibration API, so the bounce
 * is the tap feedback). Plain buttons/links get the same feel from the global CSS rule in styles.css;
 * use this where the element is already a motion component or needs more than a press.
 */
export function Pressable({ type = 'button', ...props }: HTMLMotionProps<'button'>) {
  return <m.button type={type} data-pressable="" whileTap={{ scale: PRESS_SCALE }} transition={pressTransition} {...props} />
}
