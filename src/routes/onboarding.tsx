// "Ai học?" onboarding (AA-07): who → level (not for kids) → goals / age band + optional name.
// Opens by itself for a fresh install (profile flagged `onboarding`) and from Settings "Add profile" (?new=1).
// Existing profiles never come here unless the user chooses to. No birthdate, name optional.
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ChevronLeft } from 'lucide-react'
import { m } from 'motion/react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AgeBand } from '@/features/content/content'
import { AgeBandPicker, GoalPicker, GroupPicker, LevelPicker } from '@/features/profile/LearnerPickers'
import { useActiveProfile, useProfiles } from '@/features/profile/useProfile'
import { FeatureTour } from '@/features/tour/FeatureTour'
import { db, newProfile } from '@/shared/db'
import { type CefrLevel, type Goal, type LearnerGroup, learnerOf } from '@/shared/learner'
import { useSettings } from '@/shared/settings'
import { dur } from '@/shared/ui/motion'

export const Route = createFileRoute('/onboarding')({
  validateSearch: (s: Record<string, unknown>): { new?: boolean } => (s.new ? { new: true } : {}),
  component: Onboarding,
})

type Step = 'who' | 'level' | 'finish'

function Onboarding() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isNew = !!Route.useSearch().new
  const active = useActiveProfile()
  const profiles = useProfiles()
  const setSettings = useSettings((s) => s.set)
  const start = isNew ? undefined : active
  const [step, setStep] = useState<Step>('who')
  const [group, setGroup] = useState<LearnerGroup>()
  const [level, setLevel] = useState<CefrLevel>(learnerOf(start).level)
  const [goals, setGoals] = useState<Goal[]>([])
  const [ageBand, setAgeBand] = useState<AgeBand>(learnerOf(start).ageBand)
  const [name, setName] = useState('')

  const pickGroup = (g: LearnerGroup) => {
    setGroup(g)
    setGoals(g === 'kids' ? ['parenting'] : [])
    setStep(g === 'kids' ? 'finish' : 'level')
  }
  const back = () => setStep(step === 'finish' && group !== 'kids' ? 'level' : 'who')

  const finish = async (e?: FormEvent) => {
    e?.preventDefault()
    const g = group ?? 'kids'
    const fields = { group: g, level: g === 'kids' ? 'A1' : level, goals, ageBand } as const
    const typed = name.trim()
    const fallback = g === 'kids' ? t('common.defaultChild') : t('common.defaultChild_learner')
    if (isNew || !active) {
      const id = await db.profiles.add(newProfile(typed || fallback, profiles.length, fields))
      setSettings({ activeProfileId: id })
    } else {
      // first-run profile: rename only if the user typed a name or it still has the kids default name
      const rename = typed || (active.name === t('common.defaultChild') ? fallback : active.name)
      await db.profiles.update(active.id, { ...fields, name: rename, onboarding: undefined })
    }
    navigate({ to: '/', replace: true })
  }

  /** Skip: keep the profile as it is (kids defaults) and never ask again. */
  const skip = async () => {
    if (!isNew && active) await db.profiles.update(active.id, { onboarding: undefined })
    navigate({ to: isNew ? '/settings' : '/', replace: true })
  }

  const stepNo = { who: 1, level: 2, finish: group === 'kids' ? 2 : 3 }[step]
  const steps = group === 'kids' ? 2 : 3

  return (
    <>
      <header className="pt-safe flex items-center gap-2 px-4 pb-2">
        {step !== 'who' ? (
          <button onClick={back} aria-label={t('common.back')} className="-ml-2 grid size-11 place-items-center rounded-full text-leaf-700 active:bg-leaf-100">
            <ChevronLeft size={26} />
          </button>
        ) : (
          <span className="size-11" />
        )}
        <span className="flex-1 text-center text-sm text-muted">{t('onboarding.step', { n: stepNo, total: steps })}</span>
        <button onClick={skip} className="min-h-11 px-2 text-sm font-semibold text-muted" data-tour="onboarding-skip">
          {isNew ? t('progress.cancel') : t('onboarding.skip')}
        </button>
      </header>

      <m.main
        key={step}
        // first screen paints at once (it is the page's LCP); only later steps slide in
        initial={step === 'who' && !group ? false : { opacity: 0, x: 12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: 'tween', duration: dur.fast, ease: 'easeOut' }}
        className="space-y-4 px-4 pb-8"
      >
        {step === 'who' && (
          <>
            <Title title={t('onboarding.whoTitle')} desc={t('onboarding.whoDesc')} />
            <div data-tour="onboarding-who">
              <GroupPicker value={group} onChange={pickGroup} />
            </div>
          </>
        )}

        {step === 'level' && (
          <>
            <Title title={t('onboarding.levelTitle')} desc={t('onboarding.levelDesc')} />
            <LevelPicker
              value={level}
              onChange={(l) => {
                setLevel(l)
                setStep('finish')
              }}
            />
          </>
        )}

        {step === 'finish' && (
          <form onSubmit={finish} className="space-y-4">
            {group === 'kids' ? (
              <>
                <Title title={t('onboarding.ageTitle')} desc={t('onboarding.ageDesc')} />
                <AgeBandPicker value={ageBand} onChange={setAgeBand} />
              </>
            ) : (
              <>
                <Title title={t('onboarding.goalsTitle')} desc={t('onboarding.goalsDesc')} />
                <GoalPicker value={goals} onChange={setGoals} />
              </>
            )}
            <label className="block space-y-1">
              <span className="text-sm font-semibold">{t(group === 'kids' ? 'onboarding.nameKids' : 'onboarding.name')}</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('onboarding.namePlaceholder')}
                maxLength={30}
                className="min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-base"
              />
            </label>
            <button type="submit" className="min-h-12 w-full rounded-2xl bg-leaf-500 font-semibold text-white">
              {t('onboarding.done')}
            </button>
          </form>
        )}
      </m.main>
      <FeatureTour id="onboarding" />
    </>
  )
}

function Title({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="space-y-1 pt-2">
      <h1 className="text-2xl leading-tight font-bold">{title}</h1>
      <p className="text-muted">{desc}</p>
    </div>
  )
}
