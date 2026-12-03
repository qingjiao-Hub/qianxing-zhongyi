import { cn } from '../lib/cn'

export function ProgressBar({
  value,
  total,
  className,
  tone = 'cinnabar',
}: {
  value: number
  total: number
  className?: string
  tone?: 'cinnabar' | 'ink' | 'jade'
}) {
  const percent = total > 0 ? Math.min(100, Math.max(0, (value / total) * 100)) : 0
  const toneClass =
    tone === 'ink' ? 'bg-ink' : tone === 'jade' ? 'bg-jade' : 'bg-cinnabar'

  return (
    <div
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-ink/10', className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-500 ease-out', toneClass)}
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}
