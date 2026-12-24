// Reward badge pack (badges/pack.json + .bin from scripts/pack-badges.mjs). Run: node --test tests/badges.test.ts
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { STICKERS } from '../src/features/rewards/stickers.ts'

const dir = new URL('../badges/', import.meta.url)
const pack: { file: string; bytes: number; items: Record<string, [number, number]> } = JSON.parse(readFileSync(new URL('pack.json', dir), 'utf8'))
const bin = readFileSync(new URL(pack.file, dir))

test('pack has exactly one picture per sticker', () => {
  assert.equal(STICKERS.length, 35)
  assert.deepEqual(Object.keys(pack.items).sort(), STICKERS.map((s) => s.id).sort())
})

test('ranges are in bounds, do not overlap and cover the whole file', () => {
  const ranges = Object.values(pack.items).sort((a, b) => a[0] - b[0])
  let end = 0
  for (const [off, len] of ranges) {
    assert.ok(len > 0)
    assert.equal(off, end, 'contiguous: no gap, no overlap')
    end = off + len
  }
  assert.equal(end, pack.bytes)
  assert.equal(bin.length, pack.bytes)
})

test('file name is the content hash and every slice is a webp', () => {
  assert.equal(pack.file, `badges-${createHash('sha1').update(bin).digest('hex').slice(0, 8)}.bin`)
  for (const [id, [off, len]] of Object.entries(pack.items)) {
    const img = bin.subarray(off, off + len)
    assert.equal(img.toString('latin1', 0, 4) + img.toString('latin1', 8, 12), 'RIFFWEBP', id)
    assert.equal(img.readUInt32LE(4) + 8, len, `${id}: RIFF size matches range`)
  }
})
