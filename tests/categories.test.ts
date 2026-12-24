// Home categories, category topic lists, "continue" card. Run: node --test tests/categories.test.ts
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { categoryRows, categoryStat, continueTopic, visibleCategories, type TopicStats } from '../src/features/content/categories.ts'
import { audienceOf } from '../src/shared/learner.ts'
import type { Category, TopicSummary } from '../src/features/content/content.ts'

const cat = (id: string, audience: Category['audience'], topicIds: string[] = []): Category =>
  ({ id, order: 0, icon: 'house', color: '#000000', titleEn: id, titleVi: id, topicIds, audience })
const topic = (id: string, extra: Partial<TopicSummary> = {}) =>
  ({ id, order: 0, icon: 'house', titleEn: id, titleVi: id, audience: ['kids'], ages: ['3-5'], cefrs: [], ...extra }) as TopicSummary
const cats = [cat('daily', ['kids']), cat('explore', ['kids']), cat('cp-basics', ['teens', 'students', 'adults'])]

test('kids see only kids categories; adults see cp only; show-all puts own group first', () => {
  assert.deepEqual(visibleCategories(cats, audienceOf({ group: 'kids' })).map((c) => c.id), ['daily', 'explore'])
  assert.deepEqual(visibleCategories(cats, audienceOf({ group: 'adults', level: 'B1' })).map((c) => c.id), ['cp-basics'])
  assert.deepEqual(visibleCategories(cats, audienceOf({ group: 'adults' }, true)).map((c) => c.id), ['cp-basics', 'daily', 'explore'])
  assert.deepEqual(visibleCategories(cats, audienceOf({ group: 'kids' }, true)).map((c) => c.id), ['daily', 'explore', 'cp-basics'])
})

test('category rows: own audience first, unfinished before done, filters', () => {
  const topics = [topic('a'), topic('b', { ages: ['7-9'] }), topic('c'), topic('d')]
  const stats: TopicStats = new Map([
    ['a', { learned: 5, total: 5 }],
    ['b', { learned: 0, total: 4 }],
    ['c', { learned: 2, total: 6 }],
    ['d', { learned: 0, total: 3 }],
  ])
  const { fits } = audienceOf({ group: 'kids', ageBand: '3-5' })
  const rows = (filter: Parameters<typeof categoryRows>[1]['filter']) =>
    categoryRows(topics, { fits, stats, favoriteTopics: new Set(['b']), filter })
  const all = rows('all')
  assert.deepEqual(all.map((r) => r.topic.id), ['c', 'd', 'a', 'b'])
  assert.deepEqual(all.map((r) => [r.done, r.dim]), [[false, false], [false, false], [true, false], [false, true]])
  assert.deepEqual(rows('new').map((r) => r.topic.id), ['d', 'b'])
  assert.deepEqual(rows('started').map((r) => r.topic.id), ['c'])
  assert.deepEqual(rows('favorites').map((r) => r.topic.id), ['b'])
  assert.deepEqual(categoryStat(cat('x', ['kids'], ['a', 'c', 'zz']), stats), { learned: 7, total: 11 })
})

test('continue: last opened unfinished topic, else newest progress; none without history', () => {
  const topics = [topic('a'), topic('b'), topic('c')]
  const stats: TopicStats = new Map([
    ['a', { learned: 1, total: 5 }],
    ['b', { learned: 4, total: 4 }],
    ['c', { learned: 2, total: 6 }],
  ])
  const progress = [
    { topicId: 'a', updatedAt: 10 },
    { topicId: 'c', updatedAt: 20 },
    { topicId: 'b', updatedAt: 30 },
  ]
  assert.equal(continueTopic(topics, stats, null, progress)?.id, 'c') // b is newest but finished
  assert.equal(continueTopic(topics, stats, 'a', progress)?.id, 'a')
  assert.equal(continueTopic(topics, stats, 'b', progress)?.id, 'c')
  assert.equal(continueTopic(topics, stats, null, []), undefined)
})

test('content: every topic has exactly one known category', () => {
  const topics = JSON.parse(readFileSync(new URL('../content/topics.json', import.meta.url), 'utf8')) as { id: string; category?: string }[]
  const ids = new Set((JSON.parse(readFileSync(new URL('../content/categories.json', import.meta.url), 'utf8')) as { id: string }[]).map((c) => c.id))
  assert.deepEqual(topics.filter((t) => !t.category || !ids.has(t.category)).map((t) => t.id), [])
})
