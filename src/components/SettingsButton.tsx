import { Link } from 'react-router-dom'
import { cn } from '../lib/cn'
import { IconSettings } from './Icons'

export function SettingsButton({ className }: { className?: string }) {
  return (
    <Link
      to="/settings"
      aria-label="设置"
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft transition hover:border-cinnabar/30 hover:text-cinnabar',
        className,
      )}
    >
      <IconSettings className="h-4 w-4" />
    </Link>
  )
}
