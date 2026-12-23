// Daily-use streaks. A day counts when the parent actually uses the app with a child
// (plays a phrase or marks progress) — just opening it doesn't count. Streak maths: ./streak.ts.
import { db } from '@/shared/db'
import { dayKey } from './streak'

export { addDays, dayKey } from './streak'

export async function recordActivity(profileId: number | null | undefined) {
  if (profileId == null) return
  const day = dayKey()
  await db.transaction('rw', db.activity, async () => {
    const row = await db.activity.get([profileId, day])
    await db.activity.put({ profileId, day, count: (row?.count ?? 0) + 1 })
  })
}

/** Games finished (all rounds) — a counter on the profile, for the "games won" stickers. */
export async function recordGameWon(profileId: number | null | undefined) {
  if (profileId == null) return
  await db.profiles.where('id').equals(profileId).modify((p) => void (p.gamesWon = (p.gamesWon ?? 0) + 1))
}
