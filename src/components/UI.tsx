import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

export function SectionHeading({
  title,
  hint,
  action,
  className,
}: {
  title: string
  hint?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-3 flex items-end justify-between gap-3', className)}>
      <div>
        <h2 className="text-[15px] font-semibold tracking-wide text-ink">{title}</h2>
        {hint ? <p className="mt-0.5 text-xs text-ink-faint">{hint}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function StatTile({
  label,
  value,
  unit,
  hint,
  tone = 'ink',
  className,
}: {
  label: string
  value: number | string
  unit?: string
  hint?: string
  tone?: 'ink' | 'cinnabar' | 'jade' | 'amber'
  className?: string
}) {
  const toneClass = {
    ink: 'text-ink',
    cinnabar: 'text-cinnabar',
    jade: 'text-jade',
    amber: 'text-amber',
  }[tone]

  return (
    <div className={cn('min-w-0', className)}>
      <p className="text-[11px] tracking-wide text-ink-faint">{label}</p>
      <p className={cn('mt-1 flex items-baseline gap-0.5 font-serif leading-none', toneClass)}>
        <span className="text-[26px] font-semibold tabular-nums">{value}</span>
        {unit ? <span className="text-xs text-ink-faint">{unit}</span> : null}
      </p>
      {hint ? <p className="mt-1.5 truncate text-[10px] text-ink-faint">{hint}</p> : null}
    </div>
  )
}
