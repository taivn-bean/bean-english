import { createFileRoute, Link } from '@tanstack/react-router'
import clsx from 'clsx'
import { BookHeart, Lock, Snowflake, Trophy } from 'lucide-react'
import { CardsSection } from '@/features/cards/CardsSection'
import { StickerAlbum } from '@/features/rewards/StickerAlbum'
import { tierUnlocked, topEarnedTier, useStickers } from '@/features/rewards/useStickers'
import { ACCESSORY_TIER, Avatar, AVATAR_ACCESSORIES, AVATAR_ANIMALS, AVATAR_COLORS, DEFAULT_AVATAR } from '@/features/profile/Avatar'
import { StreakFlame, WeekStrip } from '@/features/profile/StreakFlame'
import { MAX_FREEZES } from '@/features/profile/streak'
import { PageHeader } from '@/shared/ui/Layout'
import { useActiveProfile, useGroupT, useStreak } from '@/features/profile/useProfile'
import { addDays, dayKey } from '@/features/profile/activity'
import { db, type AvatarConfig } from '@/shared/db'
import { RARITIES, type Rarity } from '@/shared/rarity'
import { FeatureTour } from '@/features/tour/FeatureTour'

export const Route = createFileRoute('/avatar')({ component: AvatarPage })

function AvatarPage() {
  const { t, tg } = useGroupT()
  const profile = useActiveProfile()
  const streak = useStreak()
  const { all } = useStickers()
  if (!profile) return null

  const avatar = profile.avatar ?? DEFAULT_AVATAR
  const save = (patch: Partial<AvatarConfig>) => db.profiles.update(profile.id, { avatar: { ...avatar, ...patch } })
  const top = topEarnedTier(all)
  const unlocked = (tier: Rarity | null) => tier == null || tierUnlocked(tier, top)
  const lockLabel = (tier: Rarity) => t('avatar.unlockTier', { tier: t(`rarity.${tier}`) })

  // last 4 weeks, oldest first
  const today = dayKey()
  const last28 = Array.from({ length: 28 }, (_, i) => addDays(today, i - 27))

  return (
    <>
      <PageHeader back title={t('avatar.title')} subtitle={profile.name} />
      <main className="space-y-5 px-4">
        <section className="flex flex-col items-center gap-4 rounded-3xl border border-line bg-surface p-5" data-tour="avatar-streak">
          <Avatar avatar={avatar} color={profile.color} size={128} title={profile.name} />
          <div className="grid w-full grid-cols-2 gap-3">
            <StatCard icon={<StreakFlame days={streak.current} alive={streak.activeToday} size={30} />} value={streak.current} label={t('streak.current')} />
            <StatCard icon={<Trophy size={26} className="text-[#e0b020]" />} value={streak.best} label={t('streak.best')} />
          </div>
          <WeekStrip streak={streak} />
          <p className="text-center text-sm text-muted">{streak.activeToday ? tg('streak.doneToday') : tg('streak.notYet')}</p>
          <div className="flex w-full items-center gap-3 rounded-2xl bg-(image:--tier-rare-bg) p-3" data-tour="avatar-freeze">
            <span className="flex gap-1" aria-hidden>
              {Array.from({ length: MAX_FREEZES }, (_, i) => (
                <Snowflake key={i} size={22} className={i < streak.freezes ? 'text-(--tier-rare-label)' : 'text-(--tier-rare-label) opacity-25'} />
              ))}
            </span>
            <span className="min-w-0 flex-1 text-sm">
              <span className="block font-semibold text-(--tier-rare-label)">{t('streak.freezes', { count: streak.freezes, max: MAX_FREEZES })}</span>
              <span className="block text-xs text-muted">
                {streak.nextFreezeIn ? t('streak.nextFreeze', { count: streak.nextFreezeIn }) : t('streak.freezesFull')}
              </span>
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5" aria-label={t('streak.calendar')}>
            {last28.map((d) => (
              <span
                key={d}
                title={d}
                className={clsx(
                  'size-6 rounded-md',
                  streak.days.has(d) ? 'bg-leaf-500' : streak.frozen.has(d) ? 'bg-(--tier-rare-border) opacity-60' : 'bg-leaf-100',
                  d === today && 'ring-2 ring-leaf-700',
                )}
              />
            ))}
          </div>
        </section>

        <CardsSection />

        <div data-tour="avatar-stickers">
          <StickerAlbum />
        </div>

        <Link to="/diary" className="flex min-h-12 items-center gap-3 rounded-2xl border border-line bg-surface px-4 font-semibold text-leaf-700">
          <BookHeart size={22} /> {t('diary.title')}
        </Link>

        <div data-tour="avatar-look">
          <Picker label={t('avatar.animal')}>
            {AVATAR_ANIMALS.map((a) => (
              <Choice key={a} active={avatar.animal === a} onClick={() => save({ animal: a })} label={t(`avatar.animals.${a}`)}>
                <Avatar avatar={{ animal: a, accessory: 'none' }} color={profile.color} size={56} />
              </Choice>
            ))}
          </Picker>
        </div>

        <Picker label={t('avatar.color')}>
          {AVATAR_COLORS.map((c) => (
            <button
              key={c}
              onClick={() => db.profiles.update(profile.id, { color: c })}
              aria-label={c}
              aria-pressed={profile.color === c}
              className={clsx('size-11 rounded-full', profile.color === c && 'ring-4 ring-leaf-700 ring-offset-2 ring-offset-bg')}
              style={{ background: c }}
            />
          ))}
        </Picker>

        <div data-tour="avatar-frame">
          <Picker label={t('avatar.frame')} hint={tg('avatar.frameHint')}>
            <Choice active={!avatar.frame} onClick={() => save({ frame: undefined })} label={t('avatar.accessories.none')}>
              <Avatar avatar={{ ...avatar, frame: undefined }} color={profile.color} size={56} />
            </Choice>
            {RARITIES.map((r) => {
              const locked = !unlocked(r)
              return (
                <Choice key={r} active={avatar.frame === r} disabled={locked} onClick={() => save({ frame: r })} label={locked ? lockLabel(r) : t(`rarity.${r}`)}>
                  <Locked locked={locked}>
                    <Avatar avatar={{ ...avatar, frame: r }} color={profile.color} size={56} />
                  </Locked>
                </Choice>
              )
            })}
          </Picker>
        </div>

        <Picker label={t('avatar.accessory')}>
          {AVATAR_ACCESSORIES.map((acc) => {
            const tier = ACCESSORY_TIER[acc]
            const locked = !unlocked(tier)
            return (
              <Choice
                key={acc}
                active={avatar.accessory === acc}
                disabled={locked}
                onClick={() => save({ accessory: acc })}
                label={locked && tier ? lockLabel(tier) : t(`avatar.accessories.${acc}`)}
              >
                <Locked locked={locked}>
                  <Avatar avatar={{ animal: avatar.animal, accessory: acc }} color={profile.color} size={56} />
                </Locked>
              </Choice>
            )
          })}
        </Picker>
      </main>
      <FeatureTour id="avatar" />
    </>
  )
}

function Locked({ locked, children }: { locked: boolean; children: React.ReactNode }) {
  return (
    <span className="relative">
      <span className={clsx('block', locked && 'opacity-40 grayscale')}>{children}</span>
      {locked && <Lock size={18} className="absolute inset-0 m-auto text-ink" />}
    </span>
  )
}

function StatCard({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-leaf-50 p-3">
      {icon}
      <div>
        <p className="text-2xl leading-none font-bold">{value}</p>
        <p className="text-xs text-muted">{label}</p>
      </div>
    </div>
  )
}

function Picker({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold text-muted">{label}</h2>
      {hint && <p className="text-xs text-muted">{hint}</p>}
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  )
}

function Choice({ active, disabled, onClick, label, children }: { active: boolean; disabled?: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={clsx(
        'flex w-[4.75rem] flex-col items-center gap-1 rounded-2xl border p-2 text-xs',
        active ? 'border-leaf-500 bg-leaf-50 font-semibold' : 'border-line bg-surface',
        disabled && 'cursor-not-allowed text-muted',
      )}
    >
      {children}
      <span className="text-center leading-tight">{label}</span>
    </button>
  )
}
