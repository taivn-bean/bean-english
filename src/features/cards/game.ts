// "Listen & pick" game: the child hears a word and taps the matching picture.
// Only words with a picture can be played (a picture is the whole point): a word sticker (when the deck's
// picture pack is loaded) or an emoji. One word per emoji so two choices never look the same.
import { shuffle } from './cards'
import type { Word } from '@/features/content/content'

export const GAME_ROUNDS = 8
/** Fewer pictures for the youngest children. */
export const choicesFor = (band: string) => (band === '3-5' ? 3 : 4)

export type Round = { answer: Word; choices: Word[] }

/** Does this word have its own sticker picture available right now? */
export type HasImage = (wordId: string) => boolean
const noImages: HasImage = () => false

/** Words that can be shown as a picture, one per spelling; emoji-only words also one per emoji. */
export function pictureWords(words: readonly Word[], hasImage: HasImage = noImages) {
  const seen = new Set<string>()
  return words.filter((w) => {
    // a sticker is unique to its word; an emoji may be shared by several words
    const look = hasImage(w.id) ? `img:${w.id}` : w.emoji
    if (!look || seen.has(look) || seen.has(w.en)) return false
    seen.add(look)
    seen.add(w.en)
    return true
  })
}

/** Enough different pictures to play at all. */
export const canPlay = (words: readonly Word[], choices: number, hasImage?: HasImage) => pictureWords(words, hasImage).length >= choices

/**
 * Rounds for one game: words the child already studied come first (recall beats novelty), the rest
 * fill up. Each answer appears once; the other choices are random pictures from the same deck.
 */
export function buildRounds(words: readonly Word[], studied: ReadonlySet<string>, choices: number, hasImage?: HasImage, rounds = GAME_ROUNDS): Round[] {
  const pool = pictureWords(words, hasImage)
  if (pool.length < choices) return []
  const known = shuffle(pool.filter((w) => studied.has(w.id)))
  const fresh = shuffle(pool.filter((w) => !studied.has(w.id)))
  const answers = [...known, ...fresh].slice(0, rounds)
  // mixed order, so studied words aren't all at the start
  return shuffle(answers).map((answer) => ({
    answer,
    choices: shuffle([answer, ...shuffle(pool.filter((w) => w.id !== answer.id)).slice(0, choices - 1)]),
  }))
}

/** 1–3 stars from first-try answers. */
export const starsFor = (firstTry: number, total: number) => (total && firstTry / total >= 0.85 ? 3 : total && firstTry / total >= 0.5 ? 2 : 1)
