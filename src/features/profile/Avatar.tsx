// Learner avatar: a friendly animal face on a coloured circle, an optional accessory and an optional
// rarity-tier frame. Pure inline SVG (no images) so it works offline and stays crisp at any size.
import { useState } from 'react'
import type { AvatarAccessory, AvatarAnimal, AvatarConfig } from '@/shared/db'
import { hasHolo, hasShine, isRarity, type Rarity } from '@/shared/rarity'
import { dayKey } from './activity'

export const AVATAR_ANIMALS: AvatarAnimal[] = ['cat', 'dog', 'bunny', 'bear', 'panda', 'fox', 'mouse', 'koala', 'pig', 'tiger', 'lion']
export const AVATAR_ACCESSORIES: AvatarAccessory[] = ['none', 'flower', 'bow', 'glasses', 'headphones', 'party-hat', 'star-clip', 'crown', 'wizard-hat', 'halo']
export const AVATAR_COLORS = [
  '#7cc576', '#5fc4b8', '#6aa9e9', '#8fb8f0', '#a58be0', '#e57fa8',
  '#f08a8c', '#f2a65a', '#e0c04d', '#c9b08a', '#9aa7b4', '#4d6b8a',
]

/**
 * Accessories unlock by earning a sticker of that tier (or higher); `null` = free.
 * Old streak unlocks map onto the same tiers (bow 3 days = common, glasses 7 = uncommon,
 * party hat 14 = rare, crown 30 = epic), so nobody loses what they had.
 */
export const ACCESSORY_TIER: Record<AvatarAccessory, Rarity | null> = {
  none: null,
  flower: null,
  bow: 'common',
  glasses: 'uncommon',
  headphones: 'uncommon',
  'party-hat': 'rare',
  'star-clip': 'rare',
  crown: 'epic',
  'wizard-hat': 'legendary',
  halo: 'mythic',
}

export const DEFAULT_AVATAR: AvatarConfig = { animal: 'cat', accessory: 'none' }

type Face = { fur: string; inner: string; muzzle: string; outline?: boolean }
const FACE: Record<AvatarAnimal, Face> = {
  cat: { fur: '#f6dfb8', inner: '#f7b6b8', muzzle: '#fff8ec' },
  dog: { fur: '#d9a066', inner: '#a8703f', muzzle: '#fbe9d4' },
  bunny: { fur: '#f4f1ee', inner: '#f7c6c7', muzzle: '#ffffff', outline: true },
  bear: { fur: '#a9785a', inner: '#7d5641', muzzle: '#e6c9a8' },
  panda: { fur: '#ffffff', inner: '#2d2d2d', muzzle: '#ffffff', outline: true },
  fox: { fur: '#f29a4a', inner: '#ffffff', muzzle: '#fff4e8' },
  mouse: { fur: '#cfc8d6', inner: '#f5b3c0', muzzle: '#f3eff6' },
  koala: { fur: '#b3bbc4', inner: '#f2e8ec', muzzle: '#dfe3e8' },
  pig: { fur: '#f9c9cd', inner: '#ef9ea9', muzzle: '#f3a5b0' },
  tiger: { fur: '#f5a442', inner: '#fff2e0', muzzle: '#fff6ea' },
  lion: { fur: '#f4c66a', inner: '#e39a3b', muzzle: '#fff3dc' },
}

function Ears({ animal }: { animal: AvatarAnimal }) {
  const { fur, inner } = FACE[animal]
  switch (animal) {
    case 'cat':
    case 'fox':
      return (
        <>
          <path d="M22 46 Q22 22 27 14 Q38 22 46 32 Z" fill={fur} />
          <path d="M78 46 Q78 22 73 14 Q62 22 54 32 Z" fill={fur} />
          <path d="M28 39 Q28 27 30 22 Q37 27 41 32 Z" fill={inner} />
          <path d="M72 39 Q72 27 70 22 Q63 27 59 32 Z" fill={inner} />
        </>
      )
    case 'dog':
      return (
        <>
          <ellipse cx="22" cy="46" rx="10" ry="20" fill={inner} transform="rotate(18 22 46)" />
          <ellipse cx="78" cy="46" rx="10" ry="20" fill={inner} transform="rotate(-18 78 46)" />
        </>
      )
    case 'bunny':
      return (
        <>
          <ellipse cx="37" cy="20" rx="8" ry="20" fill={fur} stroke="#e4e0dc" />
          <ellipse cx="63" cy="20" rx="8" ry="20" fill={fur} stroke="#e4e0dc" transform="rotate(8 63 36)" />
          <ellipse cx="37" cy="22" rx="4" ry="14" fill={inner} />
          <ellipse cx="63" cy="22" rx="4" ry="14" fill={inner} transform="rotate(8 63 36)" />
        </>
      )
    case 'bear':
    case 'panda':
    case 'tiger':
      return (
        <>
          <circle cx="28" cy="31" r="11" fill={animal === 'panda' ? inner : fur} />
          <circle cx="72" cy="31" r="11" fill={animal === 'panda' ? inner : fur} />
          {animal !== 'panda' && (
            <>
              <circle cx="28" cy="31" r="5.5" fill={inner} />
              <circle cx="72" cy="31" r="5.5" fill={inner} />
            </>
          )}
        </>
      )
    case 'mouse':
      return (
        <>
          <circle cx="24" cy="32" r="16" fill={fur} />
          <circle cx="76" cy="32" r="16" fill={fur} />
          <circle cx="24" cy="32" r="10" fill={inner} />
          <circle cx="76" cy="32" r="10" fill={inner} />
        </>
      )
    case 'koala':
      return (
        <>
          <circle cx="20" cy="40" r="16" fill={fur} />
          <circle cx="80" cy="40" r="16" fill={fur} />
          <circle cx="21" cy="41" r="9" fill={inner} />
          <circle cx="79" cy="41" r="9" fill={inner} />
        </>
      )
    case 'pig':
      return (
        <>
          <path d="M24 40 Q20 22 32 20 Q38 28 40 34 Z" fill={inner} />
          <path d="M76 40 Q80 22 68 20 Q62 28 60 34 Z" fill={inner} />
        </>
      )
    case 'lion':
      return (
        <>
          {/* mane: scalloped ring behind the face */}
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2
            return <circle key={i} cx={50 + Math.cos(a) * 30} cy={56 + Math.sin(a) * 27} r="13" fill="#d98a2f" />
          })}
          <circle cx="29" cy="35" r="8" fill={FACE.lion.fur} />
          <circle cx="71" cy="35" r="8" fill={FACE.lion.fur} />
          <circle cx="29" cy="35" r="4" fill={inner} />
          <circle cx="71" cy="35" r="4" fill={inner} />
        </>
      )
  }
}

/** Marks drawn on the face (stripes, patches) before eyes/nose. */
function Markings({ animal }: { animal: AvatarAnimal }) {
  switch (animal) {
    case 'panda':
      return (
        <>
          <ellipse cx="39" cy="54" rx="8" ry="10" fill="#2d2d2d" transform="rotate(-20 39 54)" />
          <ellipse cx="61" cy="54" rx="8" ry="10" fill="#2d2d2d" transform="rotate(20 61 54)" />
        </>
      )
    case 'tiger':
      return (
        <g fill="#c4621d">
          <path d="M46 31 Q50 40 54 31 Z" />
          <path d="M20 54 L30 56 L20 59 Z M80 54 L70 56 L80 59 Z M22 64 L30 64 L23 68 Z M78 64 L70 64 L77 68 Z" />
        </g>
      )
    case 'fox':
      return <path d="M50 44 Q34 52 30 72 Q40 80 50 80 Q60 80 70 72 Q66 52 50 44 Z" fill="#fff4e8" opacity=".9" />
    default:
      return null
  }
}

function Accessory({ kind }: { kind: AvatarAccessory }) {
  switch (kind) {
    case 'flower':
      return (
        <g transform="translate(70 33)">
          {[0, 72, 144, 216, 288].map((r) => (
            <ellipse key={r} cy="-5.5" rx="4" ry="5.5" fill="#ffffff" stroke="#f3c2d2" strokeWidth="1" transform={`rotate(${r})`} />
          ))}
          <circle r="3.5" fill="#f5c242" />
        </g>
      )
    case 'bow':
      return (
        <g transform="translate(68 31)">
          <path d="M0 0 Q-8 -10 -13 -6 Q-15 0 -13 6 Q-8 10 0 0 Z M0 0 Q8 -10 13 -6 Q15 0 13 6 Q8 10 0 0 Z" fill="#ec5f8f" />
          <circle r="3.5" fill="#c9305f" />
        </g>
      )
    case 'glasses':
      return (
        <g fill="rgb(255 255 255 / 0.25)" stroke="#2b2b2b" strokeWidth="2.5">
          <circle cx="39" cy="54" r="8.5" />
          <circle cx="61" cy="54" r="8.5" />
          <path d="M47.5 54 Q50 52 52.5 54" fill="none" />
        </g>
      )
    case 'headphones':
      return (
        <g>
          <path d="M20 56 Q18 22 50 22 Q82 22 80 56" fill="none" stroke="#5a6b7d" strokeWidth="5" strokeLinecap="round" />
          <rect x="13" y="50" width="12" height="18" rx="6" fill="#6aa9e9" />
          <rect x="75" y="50" width="12" height="18" rx="6" fill="#6aa9e9" />
        </g>
      )
    case 'party-hat':
      return (
        <g>
          <path d="M50 4 L37 31 Q50 35 63 31 Z" fill="#6aa9e9" />
          <path d="M45 15 L55 15 M41 23 L59 23" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="50" cy="5" r="4.5" fill="#f5c242" />
        </g>
      )
    case 'star-clip':
      return (
        <path
          d="M70 22 L73 29 L80.5 29.5 L74.8 34.4 L76.7 41.7 L70 37.6 L63.3 41.7 L65.2 34.4 L59.5 29.5 L67 29 Z"
          fill="#ffd45c"
          stroke="#e0a91b"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )
    case 'crown':
      return (
        <g>
          <path d="M33 30 L35 12 L43.5 21 L50 8 L56.5 21 L65 12 L67 30 Q50 34 33 30 Z" fill="#f5c242" stroke="#d9a21b" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="50" cy="25" r="2.6" fill="#e5487a" />
          <circle cx="40" cy="27" r="2" fill="#6aa9e9" />
          <circle cx="60" cy="27" r="2" fill="#6aa9e9" />
        </g>
      )
    case 'wizard-hat':
      return (
        <g>
          <path d="M30 32 Q48 -6 62 2 Q56 12 70 32 Q50 37 30 32 Z" fill="#7b5fd0" />
          <path d="M26 33 Q50 40 74 33 Q74 28 70 28 Q50 33 30 28 Q26 28 26 33 Z" fill="#5c43a8" />
          <path d="M48 16 l1.6 3.4 3.6 .4 -2.7 2.4 .8 3.6 -3.3 -1.9 -3.3 1.9 .8 -3.6 -2.7 -2.4 3.6 -.4 Z" fill="#ffd45c" />
        </g>
      )
    case 'halo':
      return <ellipse cx="50" cy="12" rx="20" ry="6" fill="none" stroke="#ffd45c" strokeWidth="4.5" />
    default:
      return null
  }
}

/** Rarity ring: tier fill + border, a still sheen from rare, a spinning highlight from legendary, a gem at the bottom. */
function Frame({ tier }: { tier: Rarity }) {
  return (
    <g data-tier={tier} aria-hidden>
      <circle cx="50" cy="50" r="46" fill="none" strokeWidth="7" style={{ stroke: 'var(--tier-fill)' }} />
      <circle cx="50" cy="50" r="49" fill="none" strokeWidth="2" style={{ stroke: 'var(--tier-border)' }} />
      <circle cx="50" cy="50" r="42.5" fill="none" strokeWidth="1" style={{ stroke: 'var(--tier-border)' }} opacity=".6" />
      {hasShine(tier) && <path d="M13 34 A40 40 0 0 1 34 13" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity=".75" />}
      {hasHolo(tier) && (
        <g className="frame-spin">
          <path d="M50 4 A46 46 0 0 1 82 17" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" opacity=".85" />
        </g>
      )}
      <path d="M50 87 L56 93 L50 99 L44 93 Z" strokeWidth="1.5" style={{ fill: 'var(--tier-ribbon)', stroke: 'var(--tier-border)' }} />
    </g>
  )
}

type Props = {
  avatar?: AvatarConfig
  color?: string
  size?: number
  className?: string
  title?: string
  /** Wave hello on the first open of the day (home header). */
  greet?: boolean
  /** Hide the tier frame (pickers show the face alone). */
  noFrame?: boolean
}

const WAVE_KEY = 'bean.avatarWaveDay'

/** CSS blink loop (styles.css `.avatar-eyes`); a random period/offset per avatar so they don't blink in sync. */
function useBlinkStyle() {
  const [style] = useState(() => ({ animationDuration: `${4 + Math.random() * 3}s`, animationDelay: `-${Math.random() * 4}s` }))
  return style
}

/** True once per day (date kept in localStorage), for the hello wave. */
function useFirstOpenToday(enabled: boolean) {
  const [wave] = useState(() => {
    if (!enabled) return false
    try {
      const today = dayKey()
      if (localStorage.getItem(WAVE_KEY) === today) return false
      localStorage.setItem(WAVE_KEY, today)
      return true
    } catch {
      return false
    }
  })
  return wave
}

export function Avatar({ avatar = DEFAULT_AVATAR, color = '#7cc576', size = 48, className, title, greet = false, noFrame = false }: Props) {
  // unknown values (e.g. a backup from a newer version) fall back instead of crashing
  const animal: AvatarAnimal = avatar.animal in FACE ? avatar.animal : 'cat'
  const frame = !noFrame && isRarity(avatar.frame) ? avatar.frame : null
  const { fur, muzzle, outline } = FACE[animal]
  const blinkStyle = useBlinkStyle()
  const wave = useFirstOpenToday(greet)
  const dark = animal === 'panda'
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={[className, wave && 'animate-wave'].filter(Boolean).join(' ') || undefined}
      role="img"
      aria-label={title ?? animal}
      overflow="visible"
    >
      <circle cx="50" cy="50" r="50" fill={color} />
      <Ears animal={animal} />
      <ellipse cx="50" cy="58" rx="32" ry="28" fill={fur} stroke={outline ? '#e4e0dc' : 'none'} />
      <Markings animal={animal} />
      {animal === 'pig' ? (
        <>
          <ellipse cx="50" cy="67" rx="11" ry="8" fill={muzzle} />
          <ellipse cx="46" cy="67" rx="2" ry="3" fill="#c46a78" />
          <ellipse cx="54" cy="67" rx="2" ry="3" fill="#c46a78" />
        </>
      ) : (
        <ellipse cx="50" cy="68" rx="15" ry="11" fill={muzzle} />
      )}
      <g className="avatar-eyes" style={blinkStyle}>
        <circle cx="39" cy="54" r="4.2" fill={dark ? '#ffffff' : '#22412a'} />
        <circle cx="61" cy="54" r="4.2" fill={dark ? '#ffffff' : '#22412a'} />
        <circle cx="40.6" cy="52.4" r="1.5" fill={dark ? '#22412a' : '#ffffff'} />
        <circle cx="62.6" cy="52.4" r="1.5" fill={dark ? '#22412a' : '#ffffff'} />
      </g>
      {animal === 'koala' ? (
        <ellipse cx="50" cy="63" rx="6" ry="7.5" fill="#3f3a40" />
      ) : animal !== 'pig' ? (
        <path d="M45.5 62.5 Q50 60.5 54.5 62.5 Q53 66.5 50 66.5 Q47 66.5 45.5 62.5 Z" fill="#3a2a2a" />
      ) : null}
      <path
        d={animal === 'pig' ? 'M44 75 Q50 79 56 75' : 'M50 67 Q46 73 42 71 M50 67 Q54 73 58 71'}
        stroke="#3a2a2a"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="30" cy="66" r="4.5" fill="#f7a8b0" opacity=".6" />
      <circle cx="70" cy="66" r="4.5" fill="#f7a8b0" opacity=".6" />
      {frame && <Frame tier={frame} />}
      <Accessory kind={avatar.accessory} />
    </svg>
  )
}
