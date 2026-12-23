// Per-browser local data (IndexedDB via Dexie). No account, no sync (phase 2 may add a backend).
import Dexie, { type EntityTable, type Table } from 'dexie'

import type { AgeBand } from '@/features/content/content'
import type { Rarity } from './rarity'
import { type CefrLevel, type Goal, LEGACY_LEARNER, type LearnerGroup } from './learner'

export type AvatarAnimal = 'cat' | 'dog' | 'bunny' | 'bear' | 'panda' | 'fox' | 'mouse' | 'koala' | 'pig' | 'tiger' | 'lion'
export type AvatarAccessory =
  | 'none' | 'flower' | 'bow' | 'glasses' | 'headphones' | 'party-hat' | 'star-clip' | 'crown' | 'wizard-hat' | 'halo'
/** `frame`: rarity-tier ring around the avatar (unlocked by earning a sticker of that tier). Not indexed → no schema bump. */
export type AvatarConfig = { animal: AvatarAnimal; accessory: AvatarAccessory; frame?: Rarity }

/**
 * One learner (AA-01). `group`/`level`/`goals` are set on every row since v4 (older rows are migrated;
 * read them through `learnerOf()` anyway, backups from older versions may lack them).
 * `ageBand` is chosen by hand (no birthdate stored), only meaningful for kids; missing → 3-5.
 * `color` is the avatar background; `avatar` defaults to a cat without accessory.
 * `onboarding: true` = created but "who is learning?" not answered yet → the app opens /onboarding.
 */
export type Profile = {
  id: number
  name: string
  color: string
  createdAt: number
  group: LearnerGroup
  level: CefrLevel
  goals: Goal[]
  ageBand?: AgeBand
  avatar?: AvatarConfig
  onboarding?: boolean
  /** "Listen & pick" games finished (stickers); missing = 0 */
  gamesWon?: number
}

/** Progress of one child on one phrase. */
export type Progress = {
  profileId: number
  phraseId: string
  topicId: string
  parentLearned: boolean // ba mẹ đã thuộc
  childSaid: boolean // bé đã nói được
  /** when the child first said it (diary); older rows fall back to updatedAt */
  childSaidAt?: number
  /** optional parent note for the diary ("said it at the park!") */
  note?: string
  updatedAt: number
}

/** One row per profile per local day the app was actually used (streaks). */
export type Activity = { profileId: number; day: string; count: number }

/**
 * Flash-card state of one word for one child (spaced repetition, Leitner boxes — see lib/cards.ts).
 * `due` is a local day key ("2026-11-24"); string order = date order.
 */
export type Card = {
  profileId: number
  wordId: string
  deckId: string
  box: number
  due: string
  reviews: number
  lapses: number
  updatedAt: number
}

export type Favorite = { profileId: number; phraseId: string; topicId: string; createdAt: number }

export const db = new Dexie('bean-english') as Dexie & {
  profiles: EntityTable<Profile, 'id'>
  progress: Table<Progress, [number, string]>
  favorites: Table<Favorite, [number, string]>
  activity: Table<Activity, [number, string]>
  cards: Table<Card, [number, string]>
}

db.version(1).stores({
  profiles: '++id, createdAt',
  progress: '[profileId+phraseId], profileId, [profileId+topicId]',
  favorites: '[profileId+phraseId], profileId, createdAt',
})
db.version(2).stores({ activity: '[profileId+day], profileId' })
db.version(3).stores({ cards: '[profileId+wordId], profileId, [profileId+deckId], [profileId+due]' })
// v4 (AA-02): learner model. Existing profiles become kids / A1 / parenting; no other table changes.
db.version(4)
  .stores({})
  .upgrade((tx) =>
    tx
      .table('profiles')
      .toCollection()
      .modify((p: Partial<Profile>) => {
        p.group ??= LEGACY_LEARNER.group
        p.level ??= LEGACY_LEARNER.level
        p.goals ??= [...LEGACY_LEARNER.goals]
      }),
  )

export const PROFILE_COLORS = ['#7cc576', '#f2a65a', '#6aa9e9', '#e57fa8', '#a58be0', '#e0c04d']

/** First profile, or a new one waiting for onboarding (fresh install). */
export async function ensureDefaultProfile(defaultName: string) {
  // rw transaction: concurrent calls (StrictMode double effects) serialize, so only one profile is created
  return db.transaction('rw', db.profiles, async () => {
    const first = await db.profiles.orderBy('createdAt').first()
    return first ? first.id : db.profiles.add(newProfile(defaultName, 0, { onboarding: true }))
  })
}

export const newProfile = (name: string, index: number, extra: Partial<Profile> = {}) =>
  ({ name, color: PROFILE_COLORS[index % PROFILE_COLORS.length], createdAt: Date.now(), ...LEGACY_LEARNER, goals: [...LEGACY_LEARNER.goals], ageBand: '3-5', ...extra }) as Profile

export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
  } catch {
    /* not supported */
  }
}
