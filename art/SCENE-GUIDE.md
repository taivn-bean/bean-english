# Writing image scenes for vocab stickers

Each deck `content/vocab/<deckId>.json` has a matching `art/scenes/<deckId>.json`:

```json
{
  "deckId": "v-actions",
  "items": [
    { "id": "v-actions-001", "en": "run", "picturable": true,
      "scene": "Bean running fast with arms pumping and legs stretched wide mid-stride, hair bouncing, two small motion lines behind." }
  ]
}
```

The full prompt is assembled by `node scripts/art-prompts.mjs` as
`style + scene + cast descriptions + composition + background` (see `art/style.json`).
Only write the **scene**; never repeat style, border, background or composition words.

## Rules for `scene`
1. **English, one sentence, 12–40 words.** Concrete and visual: who, doing what, with what, expression.
2. **Never write the target word as text** and never ask for letters, numbers, signs, speech bubbles or labels.
   Do not quote the word. (Numbers: show *countable objects*, e.g. "three red apples in a row".)
3. **One idea only.** One subject (or one tiny group), max 1–2 helper props that explain the meaning.
4. **Use the cast by name** (Bean, Bin, Mom, Dad, Grandma, Grandpa, Baby, Mochi) — the script injects their looks.
   - Human actions, feelings, body parts, clothes, manners → Bean (adults only when the word needs them).
   - Family words → the matching cast member.
   - A same-age friend (friend, share, take turns, playdate…) → Bin (boy). Never a generic "little girl/boy".
   - Objects, food, animals, vehicles → the object/animal alone, no cast, true-to-life colors, front or 3/4 view.
   - Mochi only for animal-ish actions or when a second character is needed.
5. **Make meaning unambiguous at 128 px**: exaggerated pose, big facial expression, the key object large.
   - Verbs: mid-action pose + small motion lines when movement matters.
   - Adjectives/opposites: show the quality by contrast inside ONE subject (e.g. *heavy*: Bean straining to lift a huge box, knees bent, sweat drops).
   - Feelings: Bean's face and body fill most of the frame.
   - Prepositions/position: a simple object relation (ball **under** a small chair), arrows are NOT allowed.
   - Weather/time: one iconic element (sun with rays, raindrop umbrella), not a landscape.
6. **Safe and kind**: no weapons, blood, scary faces, brands, copyrighted characters, real people.
7. Vietnamese daily life is fine (rice bowl, conical hat, motorbike) when that is the natural picture for the child.

## `picturable`
Set `false` when no single picture explains the word without confusion
(e.g. *because, maybe, already, think about, the, very*). Then use `"scene": ""` and add
`"reason"` (short English). The app keeps the emoji for those. When unsure but a clear picture
exists, prefer `true`.

## Lettering stickers (for `picturable: false`)
Words that can't be pictured get a lettering sticker: the word in chubby bubble letters + one small cute icon.
```json
{ "id": "v-time-001", "en": "today", "picturable": false, "reason": "abstract time word",
  "lettering": { "text": "Today", "decoration": "a tiny smiling sun" } }
```
- `text` must spell the word (case/punctuation free, e.g. "How much?"), max 14 characters.
  Numerals/symbols instead of the word (`"11"`, `"+"`, `"ABC"`) need `"symbol": true`.
- `decoration`: 4–30 words, ONE tiny object or pair that hints the meaning; never letters or numbers.
- Without `lettering` the app falls back to the emoji.
- FLUX schnell spells short words well; always check spelling on generated lettering images.
