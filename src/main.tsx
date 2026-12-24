import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { i18nReady } from '@/i18n'
import { useSettings } from '@/shared/settings'
import { preventZoom } from '@/shared/noZoom'
import { applyTheme } from '@/shared/theme'
import { MotionProvider } from '@/shared/ui/MotionProvider'
import { PageSkeleton } from '@/shared/ui/Layout'
import { routeTree } from './routeTree.gen'
import './styles.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Content is static & precached: serve from cache/SW first, never refetch in the background.
      networkMode: 'offlineFirst',
      staleTime: Infinity,
      gcTime: Infinity,
      retry: 1,
    },
  },
})

// Page transitions (View Transitions API, CSS in styles.css): tabs cross-fade, going deeper fades in
// with a small slide from the right, going back with a small slide from the left. Only where transition *types* are supported
// (Safari 18.2+): without them every search-param change (typing in search) would cross-fade.
const TABS = new Set(['/', '/cards', '/favorites', '/progress', '/settings'])
const depth = (path: string) => path.split('/').filter(Boolean).length
const historyIndex = (state: unknown) => (state as { __TSR_index?: number } | undefined)?.__TSR_index
const viewTransitionTypes = 'startViewTransition' in document && !!CSS.supports?.('selector(:active-view-transition-type(a))')

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
  defaultPendingComponent: PageSkeleton,
  // The view transition only starts once loaders + lazy chunks resolve (content is cached, so that's
  // usually instant). If anything is slow, show the skeleton almost at once instead of a frozen page,
  // and never hold the real page back to satisfy a minimum skeleton time.
  defaultPendingMs: 50,
  defaultPendingMinMs: 0,
  defaultViewTransition: viewTransitionTypes && {
    types: ({ fromLocation: from, toLocation: to, pathChanged }) => {
      if (!pathChanged || !from) return false
      if (TABS.has(from.pathname) && TABS.has(to.pathname)) return ['tab']
      const a = historyIndex(from.state)
      const b = historyIndex(to.state)
      const back = a != null && b != null && a !== b ? b < a : depth(to.pathname) < depth(from.pathname)
      return [back ? 'back' : 'forward']
    },
  },
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// Fade out the inline splash from index.html once the first route has rendered (or after 8s at worst).
const hideSplash = () => {
  const el = document.getElementById('splash')
  if (!el || el.classList.contains('out')) return
  el.classList.add('out')
  setTimeout(() => el.remove(), 250)
}
const unsubscribe = router.subscribe('onRendered', () => {
  hideSplash()
  unsubscribe()
})
setTimeout(hideSplash, 8000)

// Theme: re-apply when changed in Settings (the saved one was applied before paint by index.html).
applyTheme(useSettings.getState().theme)
useSettings.subscribe((s, prev) => s.theme !== prev.theme && applyTheme(s.theme))

// iOS Safari only applies :active (the press bounce in styles.css) when a touch listener exists —
// preventZoom() adds one (and blocks pinch/double-tap zoom in the installed app).
preventZoom()

void i18nReady.then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <MotionProvider>
          <RouterProvider router={router} />
        </MotionProvider>
      </QueryClientProvider>
    </StrictMode>,
  ),
)
