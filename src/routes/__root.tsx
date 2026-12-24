import { type QueryClient, useQuery } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet, redirect, useLocation, useNavigate } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { BottomNav, ErrorState } from '@/shared/ui/Layout'
import { PlaylistBar } from '@/features/audio/PlaylistBar'
import { UpdateBanner } from '@/features/pwa/PwaPrompts'
import { recordActivity } from '@/features/profile/activity'
import { contentIndexQuery } from '@/features/content/content'
import { syncOffline } from '@/features/offline/offline'
import { useAudioState } from '@/features/audio/audio'
import { db, ensureDefaultProfile, requestPersistentStorage } from '@/shared/db'
import { useSettings } from '@/shared/settings'
import { useDueCount } from '@/features/cards/useCards'
import { useAppBadge } from '@/features/cards/useAppBadge'
import { useActiveProfile } from '@/features/profile/useProfile'
import { NewStickerPopup } from '@/features/rewards/NewStickerPopup'
import { StreakToast } from '@/features/profile/StreakToast'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Fresh install: go straight to /onboarding instead of rendering (and fetching for) the home page first.
  // Only when the app opens (the root route is entered once); afterwards the effect in RootLayout handles it.
  beforeLoad: async ({ location, cause }) => {
    if (cause !== 'enter' || location.pathname === '/onboarding') return
    const { activeProfileId } = useSettings.getState()
    const profile = (activeProfileId != null && (await db.profiles.get(activeProfileId))) || (await db.profiles.orderBy('createdAt').first())
    if (!profile || profile.onboarding) throw redirect({ to: '/onboarding', replace: true })
  },
  component: RootLayout,
  errorComponent: ({ error, reset }) => <ErrorState message={error instanceof Error ? error.message : String(error)} onRetry={reset} />,
})

function RootLayout() {
  const { t } = useTranslation()
  const { activeProfileId, set } = useSettings()

  // Make sure there is always an active child profile.
  useEffect(() => {
    ;(async () => {
      if (activeProfileId != null && (await db.profiles.get(activeProfileId))) return
      set({ activeProfileId: await ensureDefaultProfile(t('common.defaultChild')) })
    })()
  }, [activeProfileId, set, t])

  useEffect(() => {
    requestPersistentStorage()
  }, [])

  // Fresh install: the first profile waits for "who is learning?" (existing profiles are never sent here).
  // Once per profile: right after finishing, the live query can still report the old flag for a moment.
  const active = useActiveProfile()
  const pendingId = active?.onboarding ? active.id : null
  const onOnboarding = useLocation({ select: (l) => l.pathname === '/onboarding' })
  const navigate = useNavigate()
  const redirectedFor = useRef<number | null>(null)
  // (Already on /onboarding — e.g. sent there by beforeLoad — counts as the one redirect.)
  useEffect(() => {
    if (pendingId == null || redirectedFor.current === pendingId) return
    redirectedFor.current = pendingId
    if (!onOnboarding) navigate({ to: '/onboarding', replace: true })
  }, [pendingId, onOnboarding, navigate])

  // Offline audio: pull new patches for downloaded topics, drop packs no longer needed.
  const { data: index } = useQuery(contentIndexQuery)
  useEffect(() => {
    if (index) syncOffline(index)
  }, [index])

  const dueCards = useDueCount()
  useAppBadge()

  // Streaks: a day counts once something is actually played with the child.
  const playing = useAudioState().current
  useEffect(() => {
    if (playing) recordActivity(activeProfileId)
  }, [playing, activeProfileId])

  return (
    <div className="mx-auto min-h-dvh max-w-xl pb-24">
      <Outlet />
      <PlaylistBar />
      <UpdateBanner />
      <NewStickerPopup />
      <StreakToast />
      {!onOnboarding && <BottomNav badges={{ '/cards': dueCards }} />}
    </div>
  )
}
