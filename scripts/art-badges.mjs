// Build badge prompts (art/badges.json + art/style.json) → scripts/.generated/art-badges.jsonl, ids prefixed "b-".
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const style = JSON.parse(readFileSync('art/style.json', 'utf8'))
const badges = JSON.parse(readFileSync('art/badges.json', 'utf8'))
const only = process.argv[2]?.split(',')
const rows = badges.items
  .filter((b) => !only || only.includes(b.id))
  .map((b) => ({ id: `b-${b.id}`, en: b.id, kind: 'badge', prompt: `${style.style.replace(/ People are[^.]*./, "")} ${b.subject[0].toUpperCase() + b.subject.slice(1)}. ${badges.composition} ${style.background}.` }))
mkdirSync('scripts/.generated', { recursive: true })
writeFileSync('scripts/.generated/art-badges.jsonl', rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
console.log(`${rows.length} badge prompts → scripts/.generated/art-badges.jsonl`)
