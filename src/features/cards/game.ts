// "Listen & pick" game: the child hears a word and taps the matching picture.
// Only words with an emoji can be played (a picture is the whole point); one word per emoji so two
// choices never look the same.
import { shuffle } from './cards'
import type { Word } from '@/features/content/content'

export const GAME_ROUNDS = 8
/** Fewer pictures for the youngest children. */
export const choicesFor = (band: string) => (band === '3-5' ? 3 : 4)

export type Round = { answer: Word; choices: Word[] }

/** Words that can be shown as a picture, one per emoji / spelling. */
export function pictureWords(words: readonly Word[]) {
  const seen = new Set<string>()
  return words.filter((w) => {
    if (!w.emoji || seen.has(w.emoji) || seen.has(w.en)) return false
    seen.add(w.emoji)
    seen.add(w.en)
    return true
  })
}

/** Enough different pictures to play at all. */
export const canPlay = (words: readonly Word[], choices: number) => pictureWords(words).length >= choices

/**
 * Rounds for one game: words the child already studied come first (recall beats novelty), the rest
 * fill up. Each answer appears once; the other choices are random pictures from the same deck.
 */
export function buildRounds(words: readonly Word[], studied: ReadonlySet<string>, choices: number, rounds = GAME_ROUNDS): Round[] {
  const pool = pictureWords(words)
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
