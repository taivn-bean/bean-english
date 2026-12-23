// Rarity tiers, sticker tier assignment, streak + freeze maths. Run: node --test tests/rewards.test.ts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { computeStreak, weekMarks } from '../src/features/profile/streak.ts'
import { STICKERS } from '../src/features/rewards/stickers.ts'
import { highestRarity, RARITIES, rarityRank, streakMilestone, streakTier } from '../src/shared/rarity.ts'

const T = '2026-12-23'
/** consecutive days ending at `end` */
const run = (end: string, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(`${end}T12:00:00`)
    d.setDate(d.getDate() - i)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })

test('tiers ascend white → red in the order the user listed', () => {
  assert.deepEqual(RARITIES, ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'])
  assert.equal(highestRarity(['rare', 'common', 'epic']), 'epic')
  assert.equal(highestRarity([]), null)
})

test('every sticker has a valid tier, unique id, and tiers never drop as a kind gets harder', () => {
  assert.equal(new Set(STICKERS.map((s) => s.id)).size, STICKERS.length)
  const byKind = new Map<string, typeof STICKERS>()
  for (const s of STICKERS) {
    assert.ok(RARITIES.includes(s.tier), s.id)
    byKind.set(s.kind, [...(byKind.get(s.kind) ?? []), s])
  }
  for (const [kind, list] of byKind) {
    for (let i = 1; i < list.length; i++) {
      assert.ok(list[i].need > list[i - 1].need, `${kind} need ascending`)
      assert.ok(rarityRank(list[i].tier) >= rarityRank(list[i - 1].tier), `${kind} tier ascending at ${list[i].id}`)
    }
  }
})

test('each tier has at least 3 stickers; old sticker ids are kept', () => {
  for (const r of RARITIES) assert.ok(STICKERS.filter((s) => s.tier === r).length >= 3, r)
  for (const id of ['studied-1', 'studied-1000', 'learned-200', 'streak-3', 'streak-7', 'streak-30', 'said-1', 'said-50'])
    assert.ok(STICKERS.some((s) => s.id === id), id)
})

test('streak stickers follow the flame colours', () => {
  for (const s of STICKERS.filter((x) => x.kind === 'bestStreak')) assert.equal(s.tier, streakTier(s.need), s.id)
})

test('flame tier and milestones by streak length', () => {
  assert.equal(streakTier(0), null)
  assert.equal(streakTier(2), null)
  assert.equal(streakTier(3), 'common')
  assert.equal(streakTier(7), 'uncommon')
  assert.equal(streakTier(13), 'uncommon')
  assert.equal(streakTier(14), 'rare')
  assert.equal(streakTier(30), 'epic')
  assert.equal(streakTier(60), 'legendary')
  assert.equal(streakTier(100), 'mythic')
  assert.equal(streakTier(365), 'mythic')
  assert.equal(streakMilestone(2), 0)
  assert.equal(streakMilestone(8), 7)
  assert.equal(streakMilestone(400), 365)
})

test('no activity → empty streak', () => {
  const s = computeStreak([], T)
  assert.equal(s.current, 0)
  assert.equal(s.best, 0)
  assert.equal(s.freezes, 0)
  assert.equal(s.nextFreezeIn, 7)
})

test('today not done yet does not break the streak', () => {
  const s = computeStreak(run('2026-12-22', 5), T)
  assert.equal(s.current, 5)
  assert.equal(s.activeToday, false)
  assert.equal(s.frozen.size, 0)
})

test('a missed day without a freeze resets the current run, best is kept', () => {
  const s = computeStreak([...run('2026-12-20', 5), T], T)
  assert.equal(s.current, 1)
  assert.equal(s.best, 5)
})

test('7 days earn a freeze; one missed day is covered automatically', () => {
  // 7 days to Dec 20, miss Dec 21, back Dec 22 + 23
  const s = computeStreak([...run('2026-12-20', 7), '2026-12-22', T], T)
  assert.equal(s.current, 9) // frozen day keeps the run but doesn't count
  assert.deepEqual([...s.frozen], ['2026-12-21'])
  assert.equal(s.freezes, 0)
  assert.equal(s.best, 9)
})

test('freeze also covers yesterday while today is still open', () => {
  const s = computeStreak(run('2026-12-21', 7), T)
  assert.equal(s.current, 7)
  assert.deepEqual([...s.frozen], ['2026-12-22'])
  assert.equal(s.freezes, 0)
})

test('freezes cap at 2 and a 2-day gap uses both', () => {
  const s21 = computeStreak(run('2026-12-20', 21), '2026-12-20')
  assert.equal(s21.freezes, 2)
  assert.equal(s21.nextFreezeIn, 0)
  const s = computeStreak([...run('2026-12-20', 21), T], T) // miss 21 + 22
  assert.equal(s.current, 22)
  assert.equal(s.frozen.size, 2)
  assert.equal(s.freezes, 0)
})

test('a gap longer than the freezes resets but keeps the freezes', () => {
  const s = computeStreak([...run('2026-12-10', 7), T], T)
  assert.equal(s.current, 1)
  assert.equal(s.freezes, 1)
  assert.equal(s.frozen.size, 0)
})

test('future days (clock change) are ignored', () => {
  const s = computeStreak([T, '2026-12-30'], T)
  assert.equal(s.current, 1)
})

test('week strip: done / frozen / missed / today, never "missed" for today', () => {
  const s = computeStreak([...run('2026-12-20', 7), '2026-12-22'], T)
  const marks = weekMarks(s, T).map((m) => m.mark)
  assert.deepEqual(marks, ['done', 'done', 'done', 'done', 'frozen', 'done', 'today'])
  assert.equal(weekMarks(computeStreak([], T), T)[0].mark, 'missed')
})
