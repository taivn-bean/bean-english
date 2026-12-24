import clsx from 'clsx'
import { useTranslation } from 'react-i18next'

export type WordStatus = 'new' | 'learning' | 'learned'

export function StatusPill({ status }: { status: WordStatus }) {
  const { t } = useTranslation()
  return (
    <span
      className={clsx(
        'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold',
        status === 'learned' && 'bg-leaf-100 text-leaf-700',
        status === 'learning' && 'bg-peach/20 text-peach-700',
        status === 'new' && 'bg-ink/5 text-muted',
      )}
    >
      {t(`cards.status.${status}`)}
    </span>
  )
}
