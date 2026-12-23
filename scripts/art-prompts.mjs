// Validate art/scenes/*.json against content/vocab and assemble full image prompts.
// Usage: node scripts/art-prompts.mjs [deckId] [--print] [--out file.jsonl]
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const style = JSON.parse(readFileSync(join(root, 'art/style.json'), 'utf8'))
const args = process.argv.slice(2)
const only = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--out')
const print = args.includes('--print')
const outIdx = args.indexOf('--out')
const outFile = outIdx >= 0 ? args[outIdx + 1] : null

const castNames = Object.keys(style.cast)
const banned = /\b(text|letters?|words?|label|sign|speech bubble|caption|written|logo|brand|arrow)\b/i

export function buildPrompt(scene) {
  const used = castNames.filter((n) => new RegExp(`\\b${n}\\b`).test(scene))
  const castText = used.map((n) => style.cast[n] + '.').join(' ')
  const sceneWithCast = [scene.trim(), castText].filter(Boolean).join(' ')
  return style.template
    .replace('{style}', style.style)
    .replace('{sceneWithCast}', sceneWithCast)
    .replace('{composition}', style.composition)
    .replace('{background}', style.background)
}

export function buildLettering({ text, decoration }) {
  const deco = decoration.trim().replace(/\.?$/, '.')
  const castText = castNames.filter((n) => new RegExp(`\\b${n}\\b`).test(deco)).map((n) => style.cast[n] + '.').join(' ')
  return style.lettering.template
    .replace('{text}', text)
    .replace('{decoration}', [deco, castText].filter(Boolean).join(' '))
    .replace('{background}', style.background)
}

const decks = readdirSync(join(root, 'content/vocab'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.replace(/\.json$/, ''))
  .filter((d) => !only || d === only)

let errors = 0, missing = 0, total = 0, pictured = 0, lettered = 0
const lines = []
const err = (m) => { errors++; console.error('✗ ' + m) }

for (const deckId of decks) {
  const words = JSON.parse(readFileSync(join(root, 'content/vocab', deckId + '.json'), 'utf8')).words
  const file = join(root, 'art/scenes', deckId + '.json')
  if (!existsSync(file)) { missing += words.length; console.warn(`… ${deckId}: no scene file (${words.length} words)`); continue }
  const items = JSON.parse(readFileSync(file, 'utf8')).items
  const byId = new Map(items.map((i) => [i.id, i]))
  if (byId.size !== items.length) err(`${deckId}: duplicate ids`)
  for (const i of items) if (!words.some((w) => w.id === i.id)) err(`${deckId}: unknown id ${i.id}`)
  for (const w of words) {
    total++
    const i = byId.get(w.id)
    if (!i) { missing++; err(`${w.id} (${w.en}): missing scene`); continue }
    if (i.en !== w.en) err(`${w.id}: en mismatch "${i.en}" vs "${w.en}"`)
    if (typeof i.picturable !== 'boolean') err(`${w.id}: picturable must be boolean`)
    if (!i.picturable) {
      if (!i.reason) err(`${w.id}: non-picturable needs reason`)
      const L = i.lettering
      if (!L) { console.warn(`… ${w.id} (${w.en}): no lettering → emoji`); continue }
      const plain = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim()
      if (!L.symbol && plain(L.text) !== plain(w.en)) err(`${w.id}: lettering text "${L.text}" must spell "${w.en}"`)
      if (L.text.length > style.lettering.maxChars) err(`${w.id}: lettering text too long (${L.text.length} > ${style.lettering.maxChars})`)
      const dn = (L.decoration || '').trim().split(/\s+/).filter(Boolean).length
      if (dn < 4 || dn > 30) err(`${w.id} (${w.en}): decoration has ${dn} words (4–30)`)
      if (/\b(text|letters?|words?|numbers?|digits?)\b/i.test(L.decoration || '')) err(`${w.id}: decoration must not contain text`)
      lettered++
      const prompt = buildLettering(L)
      lines.push(JSON.stringify({ id: w.id, en: w.en, kind: 'lettering', prompt }))
      if (print) console.log(`\n# ${w.id} ${w.en} [lettering]\n${prompt}`)
      continue
    }
    const n = (i.scene || '').trim().split(/\s+/).filter(Boolean).length
    if (n < 8 || n > 50) err(`${w.id} (${w.en}): scene has ${n} words (8–50)`)
    if (banned.test(i.scene)) err(`${w.id} (${w.en}): scene mentions text/sign/arrow: "${i.scene}"`)
    if (new RegExp(`["“]${w.en}["”]`, 'i').test(i.scene)) err(`${w.id}: scene quotes the target word`)
    pictured++
    const prompt = buildPrompt(i.scene)
    lines.push(JSON.stringify({ id: w.id, en: w.en, prompt }))
    if (print) console.log(`\n# ${w.id} ${w.en}\n${prompt}`)
  }
}

if (outFile) writeFileSync(outFile, lines.join('\n') + '\n')
console.log(`\n${decks.length} decks · ${total} words · ${pictured} picturable · ${lettered} lettering · ${total - pictured - lettered - missing} emoji-only · ${missing} missing · ${errors} errors`)
process.exit(errors ? 1 : 0)
