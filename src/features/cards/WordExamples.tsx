import clsx from 'clsx'
import { Volume2 } from 'lucide-react'
import type { MouseEvent } from 'react'
import { useGroupT } from '@/features/profile/useProfile'
import { play, playSequence, usePlaying } from '@/features/audio/audio'
import type { Word } from '@/features/content/content'

/** The 5 example sentences of a word, each tappable, plus "play all". `title={false}` when the caller shows its own heading. */
export function WordExamples({
  word,
  guard = (fn) => () => fn(),
  title = true,
}: {
  word: Word
  guard?: (fn: () => void) => (e: MouseEvent) => void
  title?: boolean
}) {
  const { t, tg } = useGroupT()
  const playing = usePlaying()
  return (
    <>
      <div className={clsx('flex items-center', title ? 'justify-between' : 'justify-end')}>
        {title && <h3 className="text-sm font-semibold text-muted">{tg('cards.examples')}</h3>}
        <button
          onClick={guard(() => void playSequence(`card-${word.id}`, word.examples.map((e) => ({ key: e.audio, title: e.en })), { gapMs: 900, label: word.en }))}
          className="min-h-9 rounded-full bg-leaf-100 px-3 text-xs font-semibold text-leaf-700"
        >
          {t('cards.playAll')}
        </button>
      </div>
      <ul className="space-y-2">
        {word.examples.map((e) => (
          <li key={e.audio}>
            <button
              onClick={guard(() => void play(e.audio))}
              className={clsx('flex w-full items-start gap-2 rounded-xl bg-leaf-50 p-2.5 text-left', playing === e.audio && 'is-playing')}
            >
              <Volume2 size={18} className="mt-0.5 shrink-0 text-leaf-600" />
              <span className="min-w-0">
                <span lang="en" className="block font-semibold">
                  {e.en}
                </span>
                <span className="block text-sm text-muted">{e.vi}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
