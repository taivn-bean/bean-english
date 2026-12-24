#!/usr/bin/env node
// Pack the reward badge images art/stickers/b-<stickerId>.webp (one per item in art/badges.json) into
// ONE immutable, content-addressed file — same format as the audio packs (scripts/lib/packs.mjs):
//
//   badges/badges-<sha8>.bin   the webp files back to back (committed; the shipped artifact)
//   badges/pack.json           { file, bytes, items: { stickerId: [offset, length] } } (committed)
//
// build-content copies the pack to public/badges/ (precached by the service worker) and puts its index
// into public/content/index.json. Re-running with unchanged images is a no-op (same hash).
// Usage: node scripts/pack-badges.mjs   (pnpm badges:pack)
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, concatPack } from './lib/packs.mjs'

const BADGE_DIR = join(ROOT, 'badges')
const SRC = join(ROOT, 'art/stickers')
const ids = JSON.parse(readFileSync(join(ROOT, 'art/badges.json'), 'utf8')).items.map((b) => b.id)

const isWebp = (buf) => buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP'
const missing = ids.filter((id) => !existsSync(join(SRC, `b-${id}.webp`)))
if (missing.length) {
  console.error(`✗ missing badge images: ${missing.map((id) => `art/stickers/b-${id}.webp`).join(', ')}`)
  process.exit(1)
}
const bufs = ids.map((id) => readFileSync(join(SRC, `b-${id}.webp`)))
const bad = ids.filter((_, i) => !isWebp(bufs[i]))
if (bad.length) {
  console.error(`✗ not webp: ${bad.join(', ')}`)
  process.exit(1)
}

const { data, ranges, file } = concatPack('badges', bufs)
mkdirSync(BADGE_DIR, { recursive: true })
for (const f of readdirSync(BADGE_DIR)) if (f.endsWith('.bin') && f !== file) rmSync(join(BADGE_DIR, f)) // old packs
writeFileSync(join(BADGE_DIR, file), data)
// one item per line → small git diffs
const itemLines = ids.map((id, i) => `  ${JSON.stringify(id)}: ${JSON.stringify(ranges[i])}`).join(',\n')
writeFileSync(join(BADGE_DIR, 'pack.json'), `{\n "file": "${file}",\n "bytes": ${data.length},\n "items": {\n${itemLines}\n }\n}\n`)
console.log(`✓ ${ids.length} badges → badges/${file} (${(data.length / 1024).toFixed(0)} KB)`)
