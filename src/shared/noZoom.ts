// Blocks page zoom in the installed iPhone app (user request: pinch / double-tap kept zooming the PWA).
// The viewport meta deliberately has no `maximum-scale` / `user-scalable=no`: iOS Safari ignores both since
// iOS 10 (accessibility), and Lighthouse fails the page for them. What actually blocks zoom on iOS is this file —
// cancelling WebKit's pinch gesture events and a second quick tap — plus `touch-action: manipulation`
// (styles.css). Inputs stay ≥16px (text-base) so focusing a field never triggers Safari's auto-zoom.
// Accessibility trade-off: no zoom for low vision. Acceptable here because text is already large (EN ≥22px)
// and sized in rem, so iOS Dynamic Type / Settings → Text size still scale the app.

const DOUBLE_TAP_MS = 300
/** A touch that moved more than this is a drag/scroll, not a tap (SwipeCard, lists). */
const TAP_SLOP_PX = 10

export function preventZoom() {
  // WebKit-only pinch events; must be non-passive to be cancellable
  const stop = (e: Event) => e.preventDefault()
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, stop, { passive: false })

  let lastTap = 0
  let startX = 0
  let startY = 0
  document.addEventListener(
    'touchstart',
    (e) => {
      const t = e.touches[0]
      if (t) [startX, startY] = [t.clientX, t.clientY]
    },
    { passive: true },
  )
  document.addEventListener(
    'touchend',
    (e) => {
      const t = e.changedTouches[0]
      // only single-finger taps that didn't move: drags, scrolls and pinches are left alone
      if (e.touches.length || !t || Math.hypot(t.clientX - startX, t.clientY - startY) > TAP_SLOP_PX) return
      const target = e.target as Element
      // text fields keep native double-tap (select word / place caret)
      if (target.closest('input, textarea, select, [contenteditable]')) return
      const now = e.timeStamp
      if (now - lastTap < DOUBLE_TAP_MS) {
        // cancelling the 2nd tap stops the zoom but also its click → deliver the click ourselves
        e.preventDefault()
        target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: t.clientX, clientY: t.clientY }))
        lastTap = 0
      } else lastTap = now
    },
    { passive: false },
  )
}
