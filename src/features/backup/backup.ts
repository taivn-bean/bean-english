// Export / import all local data (profiles, progress, favorites, settings) as a JSON file.
// There is no cloud sync, and iOS may evict web storage, so this is the user's safety net.
import { z } from 'zod'
import { db, type Favorite, type Profile, type Progress } from '@/shared/db'
import { CEFR_LEVELS, GOALS, LEARNER_GROUPS, learnerOf } from '@/shared/learner'
import { useSettings } from '@/shared/settings'

const BackupSchema = z.object({
  app: z.literal('bean-english'),
  version: z.literal(1),
  exportedAt: z.string(),
  profiles: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      color: z.string(),
      createdAt: z.number(),
      ageBand: z.enum(['3-5', '5-7', '7-9']).optional(),
      // `frame` (rarity) and `gamesWon` are newer; older backups lack them, older app versions strip them.
      avatar: z.object({ animal: z.string(), accessory: z.string(), frame: z.string().optional() }).optional(),
      gamesWon: z.number().optional(),
      // learner model (v4); absent in older backups → kids / A1 / parenting on restore.
      // Older app versions strip these unknown keys (zod object default), so new files still restore there.
      group: z.enum(LEARNER_GROUPS).optional(),
      level: z.enum(CEFR_LEVELS).optional(),
      goals: z.array(z.enum(GOALS)).optional(),
    }),
  ),
  progress: z.array(
    z.object({
      profileId: z.number(),
      phraseId: z.string(),
      topicId: z.string(),
      parentLearned: z.boolean(),
      childSaid: z.boolean(),
      childSaidAt: z.number().optional(),
      note: z.string().optional(),
      updatedAt: z.number(),
    }),
  ),
  favorites: z.array(z.object({ profileId: z.number(), phraseId: z.string(), topicId: z.string(), createdAt: z.number() })),
  activity: z.array(z.object({ profileId: z.number(), day: z.string(), count: z.number() })).default([]),
  cards: z
    .array(
      z.object({
        profileId: z.number(),
        wordId: z.string(),
        deckId: z.string(),
        box: z.number(),
        due: z.string(),
        reviews: z.number(),
        lapses: z.number(),
        updatedAt: z.number(),
      }),
    )
    .default([]),
  settings: z
    .object({ lang: z.enum(['vi', 'en']), showIpa: z.boolean(), showAllAges: z.boolean(), activeProfileId: z.number().nullable() })
    .partial(),
})
export type Backup = z.infer<typeof BackupSchema>

export async function createBackup(): Promise<Backup> {
  const { lang, showIpa, showAllAges, activeProfileId } = useSettings.getState()
  return {
    app: 'bean-english',
    version: 1,
    exportedAt: new Date().toISOString(),
    profiles: await db.profiles.toArray(),
    progress: await db.progress.toArray(),
    favorites: await db.favorites.toArray(),
    activity: await db.activity.toArray(),
    cards: await db.cards.toArray(),
    settings: { lang, showIpa, showAllAges, activeProfileId },
  }
}

/** Save the backup: share sheet on iOS (Save to Files / AirDrop / Zalo…), download elsewhere. */
export async function exportBackup() {
  const data = await createBackup()
  const name = `bean-english-${data.exportedAt.slice(0, 10)}.json`
  const file = new File([JSON.stringify(data, null, 1)], name, { type: 'application/json' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function parseBackup(file: File): Promise<Backup> {
  return BackupSchema.parse(JSON.parse(await file.text()))
}

/** Replace all local data with the backup. */
export async function restoreBackup(data: Backup) {
  await db.transaction('rw', [db.profiles, db.progress, db.favorites, db.activity, db.cards], async () => {
    await Promise.all([db.profiles.clear(), db.progress.clear(), db.favorites.clear(), db.activity.clear(), db.cards.clear()])
    await db.profiles.bulkPut(data.profiles.map((p) => ({ ...p, ...learnerOf(p), ageBand: p.ageBand }) as Profile))
    await db.progress.bulkPut(data.progress as Progress[])
    await db.favorites.bulkPut(data.favorites as Favorite[])
    await db.activity.bulkPut(data.activity)
    await db.cards.bulkPut(data.cards)
  })
  useSettings.getState().set(data.settings)
}
