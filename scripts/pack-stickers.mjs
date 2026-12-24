#!/usr/bin/env node
// Pack the vocab word pictures art/stickers/<wordId>.webp into ONE immutable pack per flash-card deck,
// same byte-range format as the audio/badge packs (scripts/lib/packs.mjs):
//
//   stickers/<deckId>-<sha8>.bin   the deck's webp files back to back (committed; the shipped artifact)
//   stickers/packs.json            { deckId: { file, bytes, items: { wordId: [offset, length] } } } (committed)
//
// Repacking a deck REPLACES its pack (the old file is deleted) instead of adding patches like audio does:
// a deck's pictures are small (≈0.7 MB) and arrive together (the renderer works deck by deck), so a client
// re-downloading one deck file is cheap, and there are no dead bytes / compaction to manage.
// Words without a picture are left out (the app shows their emoji); a deck with no pictures has no pack.
// build-content copies the packs to public/sticker-packs/ and puts each deck's index into its JSON.
// Usage: node scripts/pack-stickers.mjs [deckId…]   (no ids: every deck)   — pnpm stickers:pack
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, concatPack } from './lib/packs.mjs'

const DIR = join(ROOT, 'stickers')
const LEDGER = join(DIR, 'packs.json')
const SRC = join(ROOT, 'art/stickers')
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
const isWebp = (buf) => buf.length > 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP'

const allDecks = readJson(join(ROOT, 'content/vocab.json')).map((d) => d.id)
const args = process.argv.slice(2)
const unknown = args.filter((id) => !allDecks.includes(id))
if (unknown.length) {
  console.error(`✗ unknown deck(s): ${unknown.join(', ')}`)
  process.exit(1)
}

/** @type {Record<string, { file: string, bytes: number, items: Record<string, [number, number]> }>} */
const ledger = existsSync(LEDGER) ? readJson(LEDGER) : {}
mkdirSync(DIR, { recursive: true })

for (const deckId of args.length ? args : allDecks) {
  const file = join(ROOT, 'content/vocab', `${deckId}.json`)
  const wordIds = existsSync(file) ? readJson(file).words.map((w) => w.id) : []
  const have = wordIds.filter((id) => existsSync(join(SRC, `${id}.webp`)))
  const bufs = have.map((id) => readFileSync(join(SRC, `${id}.webp`)))
  const bad = have.filter((_, i) => !isWebp(bufs[i]))
  if (bad.length) {
    console.error(`✗ ${deckId}: not webp: ${bad.join(', ')}`)
    process.exit(1)
  }
  const old = ledger[deckId]?.file
  if (!have.length) {
    delete ledger[deckId]
    console.log(`· ${deckId}: no pictures yet`)
  } else {
    const { data, ranges, file: packFile } = concatPack(deckId, bufs)
    writeFileSync(join(DIR, packFile), data)
    ledger[deckId] = { file: packFile, bytes: data.length, items: Object.fromEntries(have.map((id, i) => [id, ranges[i]])) }
    console.log(`✓ ${deckId}: ${have.length}/${wordIds.length} pictures → stickers/${packFile} (${(data.length / 1024).toFixed(0)} KB)`)
  }
  if (old && old !== ledger[deckId]?.file) rmSync(join(DIR, old), { force: true })
}

// drop pack files nothing points to (e.g. a deck removed from content)
const live = new Set(Object.values(ledger).map((p) => p.file))
for (const f of readdirSync(DIR)) if (f.endsWith('.bin') && !live.has(f)) rmSync(join(DIR, f))

// stable deck order, one item per line → small git diffs
const decks = Object.keys(ledger).sort((a, b) => allDecks.indexOf(a) - allDecks.indexOf(b))
const body = decks
  .map((id) => {
    const p = ledger[id]
    const items = Object.entries(p.items).map(([w, r]) => `   ${JSON.stringify(w)}: ${JSON.stringify(r)}`).join(',\n')
    return ` ${JSON.stringify(id)}: {\n  "file": "${p.file}",\n  "bytes": ${p.bytes},\n  "items": {\n${items}\n  }\n }`
  })
  .join(',\n')
writeFileSync(LEDGER, decks.length ? `{\n${body}\n}\n` : '{}\n')
const total = decks.reduce((n, id) => n + ledger[id].bytes, 0)
console.log(`  ${decks.length} deck packs, ${(total / 1024 / 1024).toFixed(2)} MB total`)
