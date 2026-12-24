// Word picture packs (stickers/packs.json + .bin from scripts/pack-stickers.mjs). Run: node --test tests/stickers.test.ts
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'

type Pack = { file: string; bytes: number; items: Record<string, [number, number]> }
const dir = new URL('../stickers/', import.meta.url)
const ledger: Record<string, Pack> = existsSync(new URL('packs.json', dir)) ? JSON.parse(readFileSync(new URL('packs.json', dir), 'utf8')) : {}
const deckIds: string[] = JSON.parse(readFileSync(new URL('../content/vocab.json', import.meta.url), 'utf8')).map((d: { id: string }) => d.id)
const wordsOf = (deckId: string): string[] =>
  JSON.parse(readFileSync(new URL(`../content/vocab/${deckId}.json`, import.meta.url), 'utf8')).words.map((w: { id: string }) => w.id)

test('every pack belongs to a real deck and every item is a word of that deck', () => {
  for (const [deckId, pack] of Object.entries(ledger)) {
    assert.ok(deckIds.includes(deckId), `${deckId}: unknown deck`)
    const words = new Set(wordsOf(deckId))
    for (const id of Object.keys(pack.items)) assert.ok(words.has(id), `${deckId}: ${id} is not a word of the deck`)
    assert.ok(Object.keys(pack.items).length > 0, `${deckId}: empty pack`)
  }
})

test('ranges cover each file exactly: in bounds, contiguous, no overlap', () => {
  for (const [deckId, pack] of Object.entries(ledger)) {
    const bin = readFileSync(new URL(pack.file, dir))
    assert.equal(bin.length, pack.bytes, `${deckId}: size`)
    let end = 0
    for (const [off, len] of Object.values(pack.items).sort((a, b) => a[0] - b[0])) {
      assert.ok(len > 0)
      assert.equal(off, end, `${deckId}: contiguous`)
      end = off + len
    }
    assert.equal(end, pack.bytes, `${deckId}: covers the whole file`)
  }
})

test('file names are deck + content hash, every slice is a webp, no stray pack files', () => {
  for (const [deckId, pack] of Object.entries(ledger)) {
    const bin = readFileSync(new URL(pack.file, dir))
    assert.equal(pack.file, `${deckId}-${createHash('sha1').update(bin).digest('hex').slice(0, 8)}.bin`)
    for (const [id, [off, len]] of Object.entries(pack.items)) {
      const img = bin.subarray(off, off + len)
      assert.equal(img.toString('latin1', 0, 4) + img.toString('latin1', 8, 12), 'RIFFWEBP', id)
      assert.equal(img.readUInt32LE(4) + 8, len, `${id}: RIFF size matches range`)
    }
  }
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.bin')) : []
  assert.deepEqual(files.sort(), Object.values(ledger).map((p) => p.file).sort())
})
