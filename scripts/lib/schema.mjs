// Source content schema (content/**). Keep in sync with .claude/docs/content-schema.md
import { z } from 'zod'

const BLANK = '___'
const id = (re) => z.string().regex(re)

// ── Learner audience (D35, AA-03) ──
// `audience` on a topic/deck is the default for its items; an item may narrow it. Missing → ['kids'].
// Rules (checked in build-content after resolving the default): `ages` only when audience has kids
// (and then required); `cefr` required when audience has no kids.
export const LEARNER_GROUPS = ['kids', 'teens', 'students', 'adults']
export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1']
const Audience = z.array(z.enum(LEARNER_GROUPS)).min(1)
const Cefr = z.enum(CEFR_LEVELS)
/** casual / neutral / formal — drives the Vietnamese pronoun rule (D42), shown as a chip when not neutral. */
const Register = z.enum(['casual', 'neutral', 'formal'])

export const TopicMeta = z.object({
  id: id(/^[a-z0-9-]+$/),
  order: z.number().int(),
  icon: z.string(),
  titleEn: z.string().min(1),
  titleVi: z.string().min(1),
  descriptionVi: z.string().optional(),
  /** groups topics under a heading on the home screen (e.g. "common-phrases"); none = the main list */
  section: id(/^[a-z0-9-]+$/).optional(),
  /** home-screen category (content/categories.json); required for topics, checked in build-content */
  category: id(/^[a-z0-9-]+$/).optional(),
  audience: Audience.optional(),
})

/** content/categories.json: home-screen groups of topics. Audience comes from the topics in it. */
export const CategoryMeta = z.object({
  id: id(/^[a-z0-9-]+$/),
  order: z.number().int(),
  icon: z.string(),
  /** tile tint (hex), mixed with the surface colour so it works in light and dark */
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  titleEn: z.string().min(1),
  titleVi: z.string().min(1),
})

// slot.ipa: optional override for the whole filled sentence
export const AGE_BANDS = ['3-5', '5-7', '7-9']
/** Age bands an item suits (one or more). Topics get the union of their phrases' bands. */
const Ages = z.array(z.enum(AGE_BANDS)).min(1)
/** Fields every content item may carry for audience filtering. */
const audienceFields = { ages: Ages.optional(), audience: Audience.optional(), cefr: Cefr.optional() }

const Slot = z.object({ en: z.string().min(1), vi: z.string().min(1), ipa: z.string().optional() })

const Phrase = z
  .object({
    id: id(/^[a-z0-9-]+-\d{3}$/),
    /** kids content: who says it. Adult content has no speaker (the learner says it). */
    speaker: z.enum(['parent', 'child']).optional(),
    /** 1: 1–3 words, 2: 4–6, 3: 7+. Optional outside kids content (derived from word count). */
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
    ...audienceFields,
    register: Register.optional(),
    en: z.string().min(1),
    vi: z.string().min(1),
    slots: z.array(Slot).min(2).max(8).optional(),
    ipa: z.string().optional(),
    /** short usage tip in Vietnamese */
    noteVi: z.string().optional(),
    /** a typical answer (own audio clip `<phraseId>-r`) */
    reply: z.object({ en: z.string().min(1), vi: z.string().min(1), ipa: z.string().optional() }).optional(),
  })
  .superRefine((p, ctx) => {
    const blanks = (s) => s.split(BLANK).length - 1
    if (p.slots && (blanks(p.en) !== 1 || blanks(p.vi) !== 1))
      ctx.addIssue({ code: 'custom', message: `${p.id}: slot phrases need exactly one ${BLANK} in en and vi` })
    if (!p.slots && (blanks(p.en) || blanks(p.vi)))
      ctx.addIssue({ code: 'custom', message: `${p.id}: has ${BLANK} but no slots` })
  })

const Dialogue = z.object({
  id: id(/^[a-z0-9-]+-d\d{2}$/),
  titleEn: z.string().min(1),
  titleVi: z.string().min(1),
  ...audienceFields,
  register: Register.optional(),
  lines: z
    .array(
      z.object({
        // kids: mom/dad/child · everyone else: neutral roles A and B (A on the left, B on the right)
        speaker: z.enum(['mom', 'dad', 'child', 'A', 'B']),
        en: z.string().min(1),
        vi: z.string().min(1),
        ipa: z.string().optional(),
      }),
    )
    .min(2),
})

export const TopicContent = z.object({
  topicId: z.string(),
  phrases: z.array(Phrase),
  dialogues: z.array(Dialogue),
})

export const fill = (template, word) => template.replace(BLANK, word)

/**
 * Audience rules for one item, after its audience default is resolved. Returns error strings.
 * kids in audience → `ages` required; otherwise `ages` not allowed and `cefr` required.
 */
export function audienceIssues(label, item, audience) {
  const issues = []
  if (audience.includes('kids')) {
    if (!item.ages) issues.push(`${label}: ages required when audience includes kids`)
  } else {
    if (item.ages) issues.push(`${label}: ages only allowed when audience includes kids`)
    if (!item.cefr) issues.push(`${label}: cefr required when audience has no kids`)
  }
  return issues
}

/** Phrase difficulty from its length when not given: 1: 1–3 words, 2: 4–6, 3: 7+. */
export const levelOf = (en) => {
  const n = en.trim().split(/\s+/).length
  return n <= 3 ? 1 : n <= 6 ? 2 : 3
}

// ── Vocabulary flash-cards: content/vocab.json (deck list) + content/vocab/<deckId>.json ──
export const DeckMeta = TopicMeta.extend({ id: id(/^v-[a-z0-9-]+$/) })

const Example = z.object({ en: z.string().min(1), vi: z.string().min(1), ipa: z.string().optional() })

const Word = z.object({
  id: id(/^v-[a-z0-9-]+-\d{3}$/), // <deckId>-NNN, never renumbered
  en: z.string().min(1).max(40), // headword as a child hears it: "dog", "ice cream", "brush your teeth" not allowed (max 3 words)
  vi: z.string().min(1),
  pos: z.enum(['noun', 'verb', 'adjective', 'adverb', 'preposition', 'pronoun', 'number', 'phrase', 'other']),
  emoji: z.string().max(16).optional(), // only when it clearly pictures the word; else the deck icon is shown
  ...audienceFields,
  ipa: z.string().optional(),
  examples: z.array(Example).length(5),
}).superRefine((w, ctx) => {
  if (w.en.split(/\s+/).length > 3) ctx.addIssue({ code: 'custom', message: `${w.id}: headword max 3 words` })
  const seen = new Set()
  for (const e of w.examples) {
    const k = e.en.toLowerCase().replace(/[^a-z ]/g, '')
    if (seen.has(k)) ctx.addIssue({ code: 'custom', message: `${w.id}: duplicate example "${e.en}"` })
    seen.add(k)
  }
})

export const DeckContent = z.object({ deckId: z.string(), words: z.array(Word).min(1) })
