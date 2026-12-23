// Learner model + audience filter (AA-01, AA-06). Run: node --test tests/learner.test.ts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { audienceOf, cefrRange, learnerOf, visiblePhraseIds } from '../src/shared/learner.ts'

test('profile without group → kids, 3-5, A1, parenting', () => {
  assert.deepEqual(learnerOf({}), { group: 'kids', level: 'A1', goals: ['parenting'], ageBand: '3-5' })
  assert.deepEqual(learnerOf(undefined), learnerOf({}))
  assert.deepEqual(learnerOf({ group: 'adults' }).goals, [])
})

test('kids filter matches the pre-AA age-band behaviour', () => {
  const kid = audienceOf({ ageBand: '5-7' })
  assert.equal(kid.fits({ ages: ['5-7'] }), true) // legacy item: no audience → kids
  assert.equal(kid.fits({ ages: ['3-5'] }), false)
  assert.equal(kid.fits({ audience: ['adults'], ages: [], cefr: 'A1' }), false)
  assert.equal(audienceOf({ ageBand: '5-7' }, true).fits({ ages: ['3-5'] }), true) // show all
})

test('adults see their group within ±1 CEFR step, never kids content', () => {
  const adult = audienceOf({ group: 'adults', level: 'B1' })
  assert.equal(adult.fits({ ages: ['3-5'] }), false)
  assert.equal(adult.fits({ audience: ['teens', 'adults'], ages: [], cefr: 'A2' }), true)
  assert.equal(adult.fits({ audience: ['adults'], ages: [], cefr: 'B2' }), true)
  assert.equal(adult.fits({ audience: ['adults'], ages: [], cefr: 'C1' }), false)
  assert.equal(adult.fits({ audience: ['adults'], ages: [], cefr: 'A1' }), false)
  assert.equal(adult.fits({ audience: ['students'], ages: [], cefr: 'B1' }), false)
  // summaries: any level in range
  assert.equal(adult.fits({ audience: ['adults'], ages: [], cefrs: ['A1', 'C1'] }), false)
  assert.equal(adult.fits({ audience: ['adults'], ages: [], cefrs: ['A1', 'B2'] }), true)
})

test('visible phrase ids follow the same rules', () => {
  const topic = {
    phraseIds: ['a', 'b', 'c'],
    phrasesByAge: { '3-5': ['a'], '5-7': [], '7-9': [] },
    phrasesByCefr: { A1: ['a'], A2: [], B1: ['b'], B2: [], C1: ['c'] },
  }
  assert.deepEqual(visiblePhraseIds(topic, audienceOf({})), ['a'])
  assert.deepEqual(visiblePhraseIds(topic, audienceOf({ group: 'teens', level: 'A2' })), ['a', 'b'])
  assert.deepEqual(visiblePhraseIds(topic, audienceOf({ group: 'teens' }, true)), ['a', 'b', 'c'])
})

test('cefrRange', () => {
  assert.equal(cefrRange(['A1', 'B1', 'C1']), 'A1–C1')
  assert.equal(cefrRange(['B2']), 'B2')
  assert.equal(cefrRange([]), '')
})
