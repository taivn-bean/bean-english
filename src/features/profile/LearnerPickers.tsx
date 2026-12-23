// Pickers for the learner model (AA-07): who is learning, CEFR level, goals, child's age band.
// Used by the onboarding page (big, one tap per step) and Settings (compact).
import clsx from 'clsx'
import { Baby, Backpack, Briefcase, Check, GraduationCap, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { AGE_BANDS, type AgeBand } from '@/features/content/content'
import { CEFR_LEVELS, type CefrLevel, GOALS, type Goal, LEARNER_GROUPS, type LearnerGroup } from '@/shared/learner'

const GROUP_ICON: Record<LearnerGroup, LucideIcon> = { kids: Baby, teens: Backpack, students: GraduationCap, adults: Briefcase }

const optionClass = (on: boolean) =>
  clsx('rounded-2xl border transition-colors', on ? 'border-leaf-500 bg-leaf-500 text-white' : 'border-line bg-surface text-ink')

/** "Ai học?" — 4 big choices with a one-line description. */
export function GroupPicker({ value, onChange, compact }: { value?: LearnerGroup; onChange: (g: LearnerGroup) => void; compact?: boolean }) {
  const { t } = useTranslation()
  return (
    <div className={clsx('grid gap-2', compact ? 'grid-cols-2' : 'grid-cols-1')} role="radiogroup" aria-label={t('learner.who')}>
      {LEARNER_GROUPS.map((g) => {
        const Icon = GROUP_ICON[g]
        const on = value === g
        return (
          <button
            key={g}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(g)}
            className={clsx(optionClass(on), 'flex items-center gap-3 text-left', compact ? 'min-h-12 p-2' : 'min-h-16 p-3')}
          >
            <Icon size={compact ? 20 : 26} className={clsx('shrink-0', on ? 'text-white' : 'text-leaf-600')} />
            <span className="min-w-0">
              <span className="block font-semibold">{t(`learner.group.${g}`)}</span>
              {!compact && <span className={clsx('block text-sm', on ? 'text-white/85' : 'text-muted')}>{t(`learner.groupDesc.${g}`)}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** Self-chosen CEFR level (D38): short Vietnamese description + one example sentence per level, no test. */
export function LevelPicker({ value, onChange, compact }: { value?: CefrLevel; onChange: (l: CefrLevel) => void; compact?: boolean }) {
  const { t } = useTranslation()
  if (compact)
    return (
      <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label={t('learner.level')}>
        {CEFR_LEVELS.map((l) => (
          <button key={l} role="radio" aria-checked={value === l} onClick={() => onChange(l)} className={clsx(optionClass(value === l), 'min-h-11 text-center text-sm font-semibold')}>
            {l}
          </button>
        ))}
      </div>
    )
  return (
    <div className="grid gap-2" role="radiogroup" aria-label={t('learner.level')}>
      {CEFR_LEVELS.map((l) => {
        const on = value === l
        return (
          <button
            key={l}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(l)}
            className={clsx(optionClass(on), 'flex min-h-16 items-start gap-3 p-3 text-left')}
          >
            <span className={clsx('grid size-10 shrink-0 place-items-center rounded-xl font-bold', on ? 'bg-white/20' : 'bg-leaf-100 text-leaf-700')}>{l}</span>
            <span className="min-w-0">
              <span className="block font-semibold">{t(`learner.levelDesc.${l}`)}</span>
              <span lang="en" className={clsx('block text-sm italic', on ? 'text-white/85' : 'text-muted')}>“{t(`learner.levelExample.${l}`)}”</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** Goals: pick any (or none). */
export function GoalPicker({ value, onChange }: { value: Goal[]; onChange: (g: Goal[]) => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t('learner.goals')}>
      {GOALS.map((g) => {
        const on = value.includes(g)
        return (
          <button
            key={g}
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== g) : [...value, g])}
            className={clsx('flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors', on ? 'border-leaf-500 bg-leaf-500 text-white' : 'border-line bg-surface text-ink')}
          >
            {on && <Check size={16} />}
            {t(`learner.goal.${g}`)}
          </button>
        )
      })}
    </div>
  )
}

/** Manual age band of a child (drives which kids phrases/topics are shown). */
export function AgeBandPicker({ value, onChange }: { value: AgeBand; onChange: (b: AgeBand) => void }) {
  const { t } = useTranslation()
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('age.label')}>
      {AGE_BANDS.map((b) => (
        <button key={b} role="radio" aria-checked={value === b} onClick={() => onChange(b)} className={clsx(optionClass(value === b), 'min-h-11 text-center text-sm font-semibold')}>
          {t(`age.band.${b}`)}
        </button>
      ))}
    </div>
  )
}
