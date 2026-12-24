#!/usr/bin/env node
// Validate content/**, add IPA + audio keys, write public/content/** for the app, copy the audio packs
// in use to public/audio-packs/ (see scripts/lib/packs.mjs), and write scripts/.generated/utterances.json
// for gen-audio. Each topic JSON carries `audio`: its pack URLs + key → [packIdx, offset, length].
// Also copies the reward badge pack (badges/, made by pack-badges.mjs) to public/badges/ and puts its
// index into index.json as `badges`, and the per-deck word picture packs (stickers/, made by
// pack-stickers.mjs) to public/sticker-packs/: each deck JSON gets `stickers` (its pack URL + word id → range).
// Usage: node scripts/build-content.mjs [--strict]   (--strict: fail on missing audio / unknown IPA words)
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { AGE_BANDS, CategoryMeta, CEFR_LEVELS, DeckContent, DeckMeta, LEARNER_GROUPS, TopicContent, TopicMeta, audienceIssues, fill, levelOf } from './lib/schema.mjs'
import { toIpa } from './lib/ipa.mjs'
import { PACK_DIR, loadLedger, sha8 } from './lib/packs.mjs'

const ROOT = new URL('..', import.meta.url).pathname
const SRC = join(ROOT, 'content')
const OUT = join(ROOT, 'public/content')
const GEN = join(ROOT, 'scripts/.generated')
const PUBLIC_PACKS = join(ROOT, 'public/audio-packs')
const BADGE_DIR = join(ROOT, 'badges')
const PUBLIC_BADGES = join(ROOT, 'public/badges')
const STICKER_DIR = join(ROOT, 'stickers')
const PUBLIC_STICKERS = join(ROOT, 'public/sticker-packs')
const strict = process.argv.includes('--strict')

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
const errors = []
const unknownWords = new Set()
const utterances = [] // { key, text } — one voice for everything (scripts/voices.json)
const seenIds = new Set()

const ipaFor = (text, override) => {
  if (override) return override
  const { ipa, unknown } = toIpa(text)
  unknown.forEach((w) => unknownWords.add(w))
  return ipa
}
const ledger = loadLedger()
let topicId = ''
let topicKeys = [] // audio keys of the topic being built
const addUtt = (key, text) => {
  utterances.push({ key, text, topicId })
  topicKeys.push(key)
  return key
}

/** Where each of the topic's clips lives: pack URLs + key → [packIdx, offset, length]. */
function audioIndex(keys) {
  const packs = []
  const index = {}
  for (const key of keys) {
    const clip = ledger.clips[key]
    if (!clip) continue
    let i = packs.indexOf(clip.pack)
    if (i < 0) i = packs.push(clip.pack) - 1
    index[key] = [i, ...clip.range]
  }
  packs.forEach((file) => usedPacks.add(file))
  return { packs: packs.map((f) => `/audio-packs/${f}`), index }
}
const usedPacks = new Set()

const unique = (id) => (seenIds.has(id) ? errors.push(`duplicate id ${id}`) : seenIds.add(id))

/**
 * Resolve an item's audience (own → topic/deck default → kids), check the audience rules and return the
 * fields the app filters on: always `audience` + `ages` (empty outside kids content), `cefr` when set.
 */
function audienceOf(label, item, fallback) {
  const audience = item.audience ?? fallback
  errors.push(...audienceIssues(label, item, audience))
  return { audience, ages: item.ages ?? [], ...(item.cefr ? { cefr: item.cefr } : {}) }
}
/** Summary fields for a topic/deck: groups + CEFR levels present, in canonical order. */
const summaryAudience = (items) => ({
  audience: LEARNER_GROUPS.filter((g) => items.some((x) => x.audience.includes(g))),
  cefrs: CEFR_LEVELS.filter((l) => items.some((x) => x.cefr === l)),
})

const topics = TopicMeta.array().parse(readJson(join(SRC, 'topics.json'))).sort((a, b) => a.order - b.order)
const categoryList = CategoryMeta.array().parse(readJson(join(SRC, 'categories.json'))).sort((a, b) => a.order - b.order)
// every topic belongs to exactly one known category (home screen groups topics by it)
for (const t of topics)
  if (!categoryList.some((c) => c.id === t.category)) errors.push(`${t.id}: category ${t.category ? `"${t.category}" unknown` : 'missing'} (see content/categories.json)`)

rmSync(OUT, { recursive: true, force: true })
rmSync(PUBLIC_PACKS, { recursive: true, force: true })
mkdirSync(PUBLIC_PACKS, { recursive: true })
rmSync(PUBLIC_BADGES, { recursive: true, force: true })
mkdirSync(PUBLIC_BADGES, { recursive: true })
rmSync(PUBLIC_STICKERS, { recursive: true, force: true })
mkdirSync(PUBLIC_STICKERS, { recursive: true })
mkdirSync(join(OUT, 'topics'), { recursive: true })
mkdirSync(join(OUT, 'vocab'), { recursive: true })
mkdirSync(GEN, { recursive: true })

const index = []
const versionHash = createHash('sha1')
for (const meta of topics) {
  const file = join(SRC, 'topics', `${meta.id}.json`)
  if (!existsSync(file)) {
    console.warn(`⚠ skip ${meta.id}: ${file} missing`)
    continue
  }
  const parsed = TopicContent.safeParse(readJson(file))
  if (!parsed.success) {
    errors.push(`${meta.id}: ${parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`)
    continue
  }
  const src = parsed.data
  topicKeys = []
  topicId = meta.id
  const topicAudience = meta.audience ?? ['kids']

  const phrases = src.phrases.map((p) => {
    unique(p.id)
    const aud = audienceOf(p.id, p, topicAudience)
    if (aud.audience.includes('kids') && (!p.speaker || !p.level)) errors.push(`${p.id}: kids phrases need speaker + level`)
    const base = {
      ...p,
      ...aud,
      level: p.level ?? levelOf(p.en),
      ...(p.reply ? { reply: { ...p.reply, ipa: ipaFor(p.reply.en, p.reply.ipa), audio: addUtt(`${p.id}-r`, p.reply.en) } } : {}),
    }
    if (!p.slots) return { ...base, ipa: ipaFor(p.en, p.ipa), audio: addUtt(p.id, p.en) }
    return {
      ...base,
      slots: p.slots.map((s, i) => {
        const en = fill(p.en, s.en)
        return { ...s, fullEn: en, fullVi: fill(p.vi, s.vi), ipa: ipaFor(en, s.ipa), audio: addUtt(`${p.id}-s${i}`, en) }
      }),
    }
  })

  const dialogues = src.dialogues.map((d) => {
    unique(d.id)
    const aud = audienceOf(d.id, d, topicAudience)
    const neutralRoles = d.lines.every((l) => l.speaker === 'A' || l.speaker === 'B')
    const familyRoles = d.lines.every((l) => l.speaker !== 'A' && l.speaker !== 'B')
    if (aud.audience.includes('kids') ? !familyRoles : !neutralRoles)
      errors.push(`${d.id}: speakers must be mom/dad/child for kids content, A/B otherwise`)
    return {
      ...d,
      ...aud,
      lines: d.lines.map((l, i) => {
        const id = `${d.id}-l${i + 1}`
        return { ...l, id, ipa: ipaFor(l.en, l.ipa), audio: addUtt(id, l.en) }
      }),
    }
  })

  const audio = audioIndex(topicKeys)
  const topicJson = JSON.stringify({ ...meta, audio, phrases, dialogues })
  versionHash.update(topicJson)
  writeFileSync(join(OUT, 'topics', `${meta.id}.json`), topicJson)
  index.push({
    ...meta,
    phraseIds: phrases.map((p) => p.id),
    // first sentence, shown under the title in category lists (slot phrases: first filled-in sentence)
    previewEn: phrases[0] ? (phrases[0].slots?.[0].fullEn ?? phrases[0].en) : '',
    dialogueCount: dialogues.length,
    // packs this topic needs for offline audio (base + any patches); the app downloads them on demand
    packs: audio.packs,
    ...summaryAudience([...phrases, ...dialogues]),
    phrasesByCefr: Object.fromEntries(CEFR_LEVELS.map((l) => [l, phrases.filter((p) => p.cefr === l).map((p) => p.id)])),
    // topic shows up for a band when it has content for it
    ages: AGE_BANDS.filter((b) => [...phrases, ...dialogues].some((x) => x.ages.includes(b))),
    phrasesByAge: Object.fromEntries(AGE_BANDS.map((b) => [b, phrases.filter((p) => p.ages.includes(b)).map((p) => p.id)])),
  })
}

// ── Vocabulary flash-card decks (content/vocab.json + content/vocab/<deckId>.json) ──
// Clip keys: word → <wordId>, examples → <wordId>-e<1..5>. Packs are grouped per deck (topicId = deckId).
const decks = []
const headwords = new Map()
// word pictures: one committed pack per deck (pnpm stickers:pack), replaced when the deck is repacked
const stickerLedger = existsSync(join(STICKER_DIR, 'packs.json')) ? readJson(join(STICKER_DIR, 'packs.json')) : {}
const stickerPacks = [] // { url, bytes, file } of the packs in use
/** A deck's picture index (same shape as `audio`), or undefined if it has no pictures yet. */
function stickerIndex(deckId, wordIds) {
  const p = stickerLedger[deckId]
  if (!p) return undefined
  const bin = existsSync(join(STICKER_DIR, p.file)) ? readFileSync(join(STICKER_DIR, p.file)) : null
  if (!bin || p.file !== `${deckId}-${sha8(bin)}.bin` || bin.length !== p.bytes) errors.push(`stickers/${p.file}: missing or hash/size mismatch, run: pnpm stickers:pack ${deckId}`)
  const stray = Object.keys(p.items).filter((id) => !wordIds.has(id))
  if (stray.length) errors.push(`stickers/packs.json ${deckId}: not words of the deck: ${stray.join(', ')} (run: pnpm stickers:pack ${deckId})`)
  const url = `/sticker-packs/${p.file}`
  stickerPacks.push({ url, bytes: p.bytes, file: p.file })
  return { packs: [url], index: Object.fromEntries(Object.entries(p.items).map(([id, [off, len]]) => [id, [0, off, len]])) }
}
const deckList = existsSync(join(SRC, 'vocab.json')) ? DeckMeta.array().parse(readJson(join(SRC, 'vocab.json'))).sort((a, b) => a.order - b.order) : []
for (const meta of deckList) {
  const file = join(SRC, 'vocab', `${meta.id}.json`)
  if (!existsSync(file)) continue
  const parsed = DeckContent.safeParse(readJson(file))
  if (!parsed.success) {
    errors.push(`${meta.id}: ${parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`)
    continue
  }
  topicKeys = []
  topicId = meta.id
  const deckAudience = meta.audience ?? ['kids']
  const words = parsed.data.words.map((w) => {
    unique(w.id)
    const aud = audienceOf(w.id, w, deckAudience)
    // same rule as check-vocab: capitalised names (March) stay distinct from common words (march)
    const hw = (/^[A-Z][a-z]/.test(w.en.trim()) ? "Cap:" : "") + w.en.toLowerCase()
    if (headwords.has(hw)) errors.push(`duplicate word "${w.en}": ${headwords.get(hw)}, ${w.id}`)
    headwords.set(hw, w.id)
    return {
      ...w,
      ...aud,
      ipa: ipaFor(w.en, w.ipa),
      audio: addUtt(w.id, w.en),
      examples: w.examples.map((e, i) => ({ ...e, ipa: ipaFor(e.en, e.ipa), audio: addUtt(`${w.id}-e${i + 1}`, e.en) })),
    }
  })
  const audio = audioIndex(topicKeys)
  const stickers = stickerIndex(meta.id, new Set(words.map((w) => w.id)))
  const deckJson = JSON.stringify({ ...meta, audio, ...(stickers && { stickers }), words })
  versionHash.update(deckJson)
  writeFileSync(join(OUT, 'vocab', `${meta.id}.json`), deckJson)
  decks.push({
    ...meta,
    wordCount: words.length,
    ...summaryAudience(words),
    ages: AGE_BANDS.filter((b) => words.some((w) => w.ages.includes(b))),
    wordsByAge: Object.fromEntries(AGE_BANDS.map((b) => [b, words.filter((w) => w.ages.includes(b)).length])),
    // everything the deck needs offline: audio + its picture pack
    packs: [...audio.packs, ...(stickers?.packs ?? [])],
  })
}

// categories with their topics (in topic order) and the groups those topics are for
const categories = categoryList.map((c) => {
  const list = index.filter((t) => t.category === c.id)
  if (!list.length) errors.push(`category ${c.id}: no topics`)
  return { ...c, topicIds: list.map((t) => t.id), audience: LEARNER_GROUPS.filter((g) => list.some((t) => t.audience.includes(g))) }
})

// reward badge images: one committed pack (pnpm badges:pack), same [packIdx, offset, length] index as audio
const badgePack = readJson(join(BADGE_DIR, 'pack.json'))
const badgeBin = readFileSync(join(BADGE_DIR, badgePack.file))
if (badgePack.file !== `badges-${sha8(badgeBin)}.bin` || badgeBin.length !== badgePack.bytes) errors.push(`badges/${badgePack.file}: hash/size mismatch, run: pnpm badges:pack`)
const badges = {
  packs: [`/badges/${badgePack.file}`],
  index: Object.fromEntries(Object.entries(badgePack.items).map(([id, [off, len]]) => [id, [0, off, len]])),
}

if (errors.length) {
  console.error('✗ content errors:\n  ' + errors.join('\n  '))
  process.exit(1)
}

const body = JSON.stringify([index, decks, categories, badges])
const contentVersion = versionHash.update(body).digest('hex').slice(0, 10)
for (const file of usedPacks) copyFileSync(join(PACK_DIR, file), join(PUBLIC_PACKS, file))
const audioPacks = [...usedPacks].map((f) => ({ url: `/audio-packs/${f}`, bytes: ledger.packs[f].bytes }))
writeFileSync(join(PUBLIC_BADGES, badgePack.file), badgeBin)
for (const { file } of stickerPacks) copyFileSync(join(STICKER_DIR, file), join(PUBLIC_STICKERS, file))
writeFileSync(
  join(OUT, 'index.json'),
  JSON.stringify({ contentVersion, audioPacks, stickerPacks: stickerPacks.map(({ url, bytes }) => ({ url, bytes })), badges, categories, topics: index, decks }),
)
writeFileSync(join(GEN, 'utterances.json'), JSON.stringify(utterances, null, 1))

const missingAudio = utterances.filter((u) => !ledger.clips[u.key])
console.log(
  `✓ ${index.length} topics, ${index.reduce((n, t) => n + t.phraseIds.length, 0)} phrases, ` +
    `${decks.length} decks / ${decks.reduce((n, d) => n + d.wordCount, 0)} words, ${utterances.length} audio clips (${missingAudio.length} missing), ${stickerPacks.length} picture packs · version ${contentVersion}`,
)
if (unknownWords.size) console.warn(`⚠ IPA unknown words (add "ipa" override): ${[...unknownWords].join(', ')}`)
if (strict && missingAudio.length) {
  console.error(`✗ missing audio, run: pnpm audio`)
  process.exit(1)
}
