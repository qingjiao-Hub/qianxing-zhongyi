import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../lib/cn'
import { IconX } from './Icons'

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  widthClass = 'sm:max-w-3xl',
  hideClose = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
  widthClass?: string
  hideClose?: boolean
}) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const previousFocus = useRef<Element | null>(null)

  useEffect(() => {
    if (!open) return

    previousFocus.current = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKeyDown = (event: KeyboardEvent) => {
      if (!hideClose && event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 60)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.clearTimeout(focusTimer)
      document.body.style.overflow = previousOverflow
      if (previousFocus.current instanceof HTMLElement) {
        previousFocus.current.focus()
      }
    }
  }, [open, onClose, hideClose])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        className="absolute inset-0 cursor-default bg-ink/45 backdrop-blur-[3px] animate-fade-in"
        aria-label="关闭弹窗"
        onClick={() => {
          if (!hideClose) onClose()
        }}
        tabIndex={-1}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[2rem] border border-paper-line/80 bg-paper shadow-lift animate-sheet-up sm:rounded-[2rem]',
          widthClass,
        )}
      >
        <header className="flex items-start justify-between gap-4 border-b border-paper-line/60 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="font-serif text-lg font-semibold text-ink">
              {title}
            </h2>
            {subtitle ? <p className="mt-0.5 text-xs text-ink-faint">{subtitle}</p> : null}
          </div>
          {!hideClose ? (
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:bg-ink/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinnabar/40"
              aria-label="关闭"
            >
              <IconX className="h-5 w-5" />
            </button>
          ) : null}
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </section>
    </div>,
    document.body,
  )
}
