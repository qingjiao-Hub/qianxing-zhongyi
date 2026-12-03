import { cn } from '../lib/cn'

const sizes = {
  sm: 'h-9 w-9 text-lg',
  md: 'h-11 w-11 text-xl',
  lg: 'h-16 w-16 text-3xl',
  xl: 'h-20 w-20 text-4xl',
}

export function Seal({
  char = '伤',
  size = 'md',
  className,
}: {
  char?: string
  size?: keyof typeof sizes
  className?: string
}) {
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 select-none items-center justify-center rounded-[0.28em] bg-cinnabar font-serif font-semibold leading-none text-paper-light shadow-seal',
        'after:absolute after:inset-[0.12em] after:rounded-[0.18em] after:border after:border-paper-light/45',
        sizes[size],
        className,
      )}
      aria-hidden="true"
    >
      {char}
    </span>
  )
}
