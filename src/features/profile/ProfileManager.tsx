import { Link } from '@tanstack/react-router'
import clsx from 'clsx'
import { Check, Pencil, Trash2, UserPlus } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { db, type Profile } from '@/shared/db'
import { learnerOf } from '@/shared/learner'
import { useSettings } from '@/shared/settings'
import { Avatar } from './Avatar'
import { AgeBandPicker, GoalPicker, GroupPicker, LevelPicker } from './LearnerPickers'
import { useGroupT, useProfiles } from './useProfile'

/** Learner profiles: switch, rename, delete, add (via onboarding) + the active one's group/level/goals. Lives in Settings. */
export function ProfileManager() {
  const { t, tg } = useGroupT()
  const profiles = useProfiles()
  const { activeProfileId, set } = useSettings()
  const [editing, setEditing] = useState<number | null>(null)
  const [name, setName] = useState('')
  const active = profiles.find((p) => p.id === activeProfileId)

  const startEdit = (p: Profile) => {
    setEditing(p.id)
    setName(p.name)
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    if (editing != null) await db.profiles.update(editing, { name: trimmed })
    setEditing(null)
  }

  const remove = async (p: Profile) => {
    if (!confirm(t('progress.deleteConfirm', { name: p.name }))) return
    await db.transaction('rw', [db.profiles, db.progress, db.favorites, db.activity, db.cards], async () => {
      await db.activity.where({ profileId: p.id }).delete()
      await db.cards.where({ profileId: p.id }).delete()
      await db.progress.where({ profileId: p.id }).delete()
      await db.favorites.where({ profileId: p.id }).delete()
      await db.profiles.delete(p.id)
    })
    if (activeProfileId === p.id) set({ activeProfileId: null }) // root layout picks/creates another
  }

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold text-muted">{tg('progress.profiles')}</h2>
      <ul className="space-y-2">
        {profiles.map((p) => (
          <li key={p.id} className={clsx('flex items-center gap-2 rounded-2xl border p-2', p.id === activeProfileId ? 'border-leaf-400 bg-leaf-50' : 'border-line bg-surface')}>
            {editing === p.id ? (
              <NameForm name={name} setName={setName} onSubmit={save} onCancel={() => setEditing(null)} />
            ) : (
              <>
                <button onClick={() => set({ activeProfileId: p.id })} className="flex min-h-11 flex-1 items-center gap-3 text-left">
                  <Avatar avatar={p.avatar} color={p.color} size={40} title={p.name} />
                  <span className="font-semibold">{p.name}</span>
                  {p.id === activeProfileId && <Check size={18} className="text-leaf-600" aria-label={t('progress.active')} />}
                </button>
                <button onClick={() => startEdit(p)} aria-label={t('progress.rename')} className="grid size-10 place-items-center text-muted">
                  <Pencil size={18} />
                </button>
                {profiles.length > 1 && (
                  <button onClick={() => remove(p)} aria-label={t('progress.delete')} className="grid size-10 place-items-center text-muted">
                    <Trash2 size={18} />
                  </button>
                )}
              </>
            )}
          </li>
        ))}
        {active && <LearnerSettings profile={active} />}
        <li className="flex rounded-2xl border border-dashed border-leaf-200 p-2">
          <Link to="/onboarding" search={{ new: true }} className="flex min-h-11 flex-1 items-center gap-2 px-2 font-semibold text-leaf-600">
            <UserPlus size={20} /> {tg('progress.addProfile')}
          </Link>
        </li>
      </ul>
    </section>
  )
}

/** Who the selected profile is: group, then age band (kids) or CEFR level + goals. Changes apply at once. */
function LearnerSettings({ profile }: { profile: Profile }) {
  const { t } = useTranslation()
  const learner = learnerOf(profile)
  const update = (patch: Partial<Profile>) => db.profiles.update(profile.id, patch)
  return (
    <li className="space-y-3 rounded-2xl border border-line bg-surface p-3" data-tour="settings-learner">
      <p className="text-sm font-semibold">
        {t('learner.who')}: {profile.name}
      </p>
      <GroupPicker compact value={learner.group} onChange={(group) => update({ group })} />
      {learner.group === 'kids' ? (
        <Labeled label={t('age.label')}>
          <AgeBandPicker value={learner.ageBand} onChange={(ageBand) => update({ ageBand })} />
        </Labeled>
      ) : (
        <>
          <Labeled label={t('learner.level')}>
            <LevelPicker compact value={learner.level} onChange={(level) => update({ level })} />
            <p className="text-xs text-muted">{t(`learner.levelDesc.${learner.level}`)}</p>
          </Labeled>
          <Labeled label={t('learner.goals')}>
            <GoalPicker value={learner.goals} onChange={(goals) => update({ goals })} />
          </Labeled>
        </>
      )}
    </li>
  )
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-muted">{label}</p>
      {children}
    </div>
  )
}

function NameForm({ name, setName, onSubmit, onCancel }: { name: string; setName: (v: string) => void; onSubmit: (e: FormEvent) => void; onCancel: () => void }) {
  const { t, tg } = useGroupT()
  return (
    <form onSubmit={onSubmit} className="flex flex-1 gap-2">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={tg('progress.namePlaceholder')}
        maxLength={30}
        className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-base"
      />
      <button type="submit" className="rounded-xl bg-leaf-500 px-3 font-semibold text-white">{t('progress.save')}</button>
      <button type="button" onClick={onCancel} className="px-2 text-muted">{t('progress.cancel')}</button>
    </form>
  )
}
