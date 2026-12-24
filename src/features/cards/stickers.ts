// Word pictures of a flash-card deck: one immutable pack per deck (scripts/pack-stickers.mjs), loaded when
// the deck is shown (offline cache first, else network — and then kept in the cache), sliced per word.
// No pack / pack not loaded (offline, never seen) → url() is undefined and the UI shows the emoji.
import { useQuery } from '@tanstack/react-query'
import type { Deck } from '@/features/content/content'
import { readPack } from '@/features/offline/offline'
import { PackStore } from '@/shared/packs'

const pictures = new PackStore('image/webp', (url) => readPack(url, true))

/** Lookup of a deck's word pictures: `(wordId) => object URL | undefined`. */
export function useStickers(deck: Pick<Deck, 'stickers'> | undefined) {
  const idx = deck?.stickers
  const { isSuccess } = useQuery({
    queryKey: ['stickers', idx?.packs[0]],
    enabled: !!idx,
    retry: false, // offline without the pack: fall back to the emoji, no retries
    queryFn: async () => {
      pictures.register(idx!)
      await pictures.load(idx!.packs[0])
      return true
    },
  })
  return (wordId: string) => (isSuccess ? (pictures.urlNow(wordId) ?? undefined) : undefined)
}
