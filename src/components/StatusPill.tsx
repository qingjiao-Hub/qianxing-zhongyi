import type { StatusKey } from '../types'
import { cn } from '../lib/cn'

const styles: Record<StatusKey, { label: string; className: string; dot: string }> = {
  new: {
    label: '未学',
    className: 'bg-ink/[0.055] text-ink-faint',
    dot: 'bg-ink/25',
  },
  review: {
    label: '待复习',
    className: 'bg-cinnabar-soft text-cinnabar-deep',
    dot: 'bg-cinnabar',
  },
  fuzzy: {
    label: '模糊',
    className: 'bg-amber-soft text-amber',
    dot: 'bg-amber',
  },
  familiar: {
    label: '已背熟',
    className: 'bg-jade-soft text-jade',
    dot: 'bg-jade',
  },
}

export function StatusPill({
  status,
  className,
}: {
  status: StatusKey
  className?: string
}) {
  const style = styles[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium',
        style.className,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', style.dot)} />
      {style.label}
    </span>
  )
}

export function statusLabel(status: StatusKey): string {
  return styles[status].label
}
