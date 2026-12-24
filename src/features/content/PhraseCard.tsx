import clsx from 'clsx'
import { Check, CornerDownRight, Heart, Lightbulb, MessageCircleHeart, Star, Volume2 } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { toggleFavorite, toggleProgress, useGroupT } from '@/features/profile/useProfile'
import { play, useAudioState } from '@/features/audio/audio'
import type { Phrase } from './content'
import type { Progress } from '@/shared/db'
import { useSettings } from '@/shared/settings'
import { Burst } from '@/shared/ui/Burst'
import { spring } from '@/shared/ui/motion'

type Props = {
  phrase: Phrase
  topicId: string
  progress?: Progress
  favorite: boolean
}

export function PhraseCard({ phrase, topicId, progress, favorite }: Props) {
  const { t, tg } = useGroupT()
  const { showIpa, activeProfileId, showAllAges } = useSettings()
  const { current: playing, sequenceId } = useAudioState()
  const ref = useRef<HTMLElement>(null)
  const [slotIdx, setSlotIdx] = useState(0)

  const slot = phrase.slots?.[slotIdx]
  const audioKey = slot?.audio ?? phrase.audio
  const ipa = slot?.ipa ?? phrase.ipa
  const isPlaying = audioKey != null && playing === audioKey
  const isChild = phrase.speaker === 'child'
  const register = phrase.register && phrase.register !== 'neutral' ? phrase.register : null
  const ageChips = showAllAges ? phrase.ages : []
  const replyPlaying = phrase.reply != null && playing === phrase.reply.audio

  // Hands-free playlist: keep the phrase being read on screen.
  useEffect(() => {
    if (isPlaying && sequenceId) ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [isPlaying, sequenceId])

  const [enBefore, enAfter] = phrase.slots ? phrase.en.split('___') : [phrase.en, '']
  const [viBefore, viAfter] = phrase.slots ? phrase.vi.split('___') : [phrase.vi, '']

  // bumps on each "add to favorites" tap: replays the pop + heart burst (not on un-favorite, not on mount)
  const [favPops, setFavPops] = useState(0)

  const toggle = (field: 'parentLearned' | 'childSaid') =>
    activeProfileId != null && toggleProgress(activeProfileId, topicId, phrase.id, field)

  return (
    <article
      ref={ref}
      className={clsx(
        'rounded-3xl border p-3 shadow-sm',
        isPlaying ? 'border-leaf-400 bg-leaf-50' : ['bg-surface', isChild ? 'border-peach/50' : 'border-line'],
      )}
    >
      <div className="flex items-start gap-1">
        <button
          onClick={() => audioKey && play(audioKey)}
          className={clsx('flex min-w-0 flex-1 items-start gap-3 rounded-2xl p-1 text-left', isPlaying && 'is-playing')}
          data-tour="phrase-play"
        >
          {/* accessible name = the visible text (an aria-label must contain it: WCAG 2.5.3 label in name) */}
          <span className="sr-only">{t('topic.tapToHear')}: </span>
          <span className={clsx('mt-0.5 grid size-11 shrink-0 place-items-center rounded-full text-white', isChild ? 'bg-peach' : 'bg-leaf-500')}>
            {isPlaying ? <SoundWave /> : <Volume2 size={22} />}
          </span>
          <span className="min-w-0 flex-1">
            {(isChild || ageChips.length > 0 || phrase.cefr || register) && (
              <span className="mb-1 flex flex-wrap gap-1">
                {isChild && <span className="rounded-full bg-peach/20 px-2 py-0.5 text-xs font-semibold text-peach-700">{t('topic.childSays')}</span>}
                {ageChips.map((b) => (
                  <span key={b} className="rounded-full bg-leaf-100 px-2 py-0.5 text-xs font-semibold text-leaf-700">
                    {b}
                  </span>
                ))}
                {phrase.cefr && <span className="rounded-full bg-leaf-100 px-2 py-0.5 text-xs font-semibold text-leaf-700">{phrase.cefr}</span>}
                {register && <span className="rounded-full bg-peach/15 px-2 py-0.5 text-xs font-semibold text-peach-700">{t(`register.${register}`)}</span>}
              </span>
            )}
            <span lang="en" className="block text-[1.4rem] leading-snug font-semibold">
              {enBefore}
              {slot && <span className="rounded-md bg-leaf-100 px-1 text-leaf-700">{slot.en}</span>}
              {enAfter}
            </span>
            {showIpa && ipa && <span className="block font-mono text-sm text-muted">{ipa}</span>}
            <span className="mt-1 block text-base text-muted">
              {viBefore}
              {slot && <span className="font-semibold text-ink">{slot.vi}</span>}
              {viAfter}
            </span>
            {phrase.noteVi && (
              <span lang="vi" className="mt-1 flex gap-1 text-sm text-muted">
                <Lightbulb size={14} className="mt-0.5 shrink-0 text-peach" aria-hidden /> {phrase.noteVi}
              </span>
            )}
          </span>
        </button>

        {/* compact actions column: parent learned · child said · favorite (legend on the topic page) */}
        <div className="flex shrink-0 flex-col gap-1" data-tour="phrase-actions">
          <IconToggle active={!!progress?.parentLearned} onClick={() => toggle('parentLearned')} label={tg('phrase.parentLearned')} tone="leaf">
            <Check size={20} strokeWidth={2.5} />
          </IconToggle>
          <IconToggle active={!!progress?.childSaid} onClick={() => toggle('childSaid')} label={tg('phrase.childSaid')} tone="peach">
            <MessageCircleHeart size={20} />
          </IconToggle>
          <IconToggle
            active={favorite}
            onClick={() => {
              if (activeProfileId == null) return
              if (!favorite) setFavPops((n) => n + 1)
              toggleFavorite(activeProfileId, topicId, phrase.id)
            }}
            label={t('phrase.favorite')}
            tone="star"
          >
            <m.span key={favPops} className="grid place-items-center" initial={favPops ? { scale: 0.4 } : false} animate={{ scale: 1 }} transition={spring.bouncy}>
              <Star size={20} className={favorite ? 'fill-current' : undefined} />
            </m.span>
            {favPops > 0 && favorite && (
              <Burst key={favPops} count={6} distance={26} size={11}>
                <Heart className="fill-rose text-rose" size={11} />
              </Burst>
            )}
          </IconToggle>
        </div>
      </div>

      {phrase.slots && (
        <div className="mt-2 flex flex-wrap gap-2 pl-1" data-tour="phrase-slots" role="group" aria-label={t('phrase.swapWord')}>
          {phrase.slots.map((s, i) => (
            <button
              key={s.en}
              lang="en"
              onClick={() => {
                setSlotIdx(i)
                play(s.audio)
              }}
              className={clsx(
                'min-h-10 rounded-full border px-3 text-sm font-medium',
                i === slotIdx ? 'border-leaf-500 bg-leaf-500 text-white' : 'border-line bg-leaf-50 text-ink',
              )}
            >
              {s.en}
            </button>
          ))}
        </div>
      )}

      {phrase.reply && (
        <button
          onClick={() => play(phrase.reply!.audio)}
          aria-label={`${t('phrase.reply')}: ${phrase.reply.en}`}
          className={clsx('mt-2 ml-1 flex items-start gap-2 rounded-2xl bg-leaf-50 px-3 py-2 text-left', replyPlaying && 'is-playing')}
        >
          <CornerDownRight size={18} className="mt-0.5 shrink-0 text-leaf-600" aria-hidden />
          <span className="min-w-0">
            <span lang="en" className="block font-semibold">{phrase.reply.en}</span>
            <span className="block text-sm text-muted">{phrase.reply.vi}</span>
          </span>
        </button>
      )}
    </article>
  )
}

/** 40px round toggle; filled when active. `label` is read by screen readers and shown as a tooltip. */
function IconToggle({
  active, onClick, label, tone, children,
}: { active: boolean; onClick: () => void; label: string; tone: 'leaf' | 'peach' | 'star'; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={clsx(
        'relative grid size-10 place-items-center rounded-full transition-[color,background-color,scale]',
        !active && 'text-muted/70 active:bg-leaf-100',
        active && tone === 'leaf' && 'bg-leaf-500 text-white',
        active && tone === 'peach' && 'bg-peach-600 text-white',
        active && tone === 'star' && 'text-[#f5c242]',
      )}
    >
      {children}
    </button>
  )
}

/** Three bouncing bars in place of the speaker icon while this phrase is being read. */
function SoundWave() {
  return (
    <span aria-hidden className="flex h-5 items-center gap-[3px]">
      {[0, 0.2, 0.4, 0.1].map((delay, i) => (
        <span key={i} className="wave-bar h-full w-[3px] rounded-full bg-white" style={{ animationDelay: `${delay}s` }} />
      ))}
    </span>
  )
}
