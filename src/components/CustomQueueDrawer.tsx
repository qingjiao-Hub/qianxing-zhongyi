import { useEffect, useMemo, useState } from 'react'
import type { Chapter } from '../types'
import { cn } from '../lib/cn'
import { IconArrowRight, IconCheck, IconChevronRight, IconX } from './Icons'

export function CustomQueueDrawer({
  open,
  onClose,
  bookTitle,
  chapters,
  onStart,
}: {
  open: boolean
  onClose: () => void
  bookTitle: string
  chapters: Chapter[]
  onStart: (itemIds: string[]) => void
}) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!open) return
    setSelectedIds(new Set())
    const first = chapters[0]?.id
    setExpandedIds(new Set(first ? [first] : []))
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = ''
    }
  }, [chapters, onClose, open])

  const selectedCount = selectedIds.size
  const allItems = useMemo(
    () => chapters.flatMap((chapter) => chapter.items.map((item) => item.id)),
    [chapters],
  )

  if (!open) return null

  const toggleItem = (itemId: string) => {
    setSelectedIds((previous) => {
      const next = new Set(previous)
      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)
      return next
    })
  }

  const toggleChapter = (chapter: Chapter) => {
    setSelectedIds((previous) => {
      const next = new Set(previous)
      const ids = chapter.items.map((item) => item.id)
      const allSelected = ids.every((id) => next.has(id))
      ids.forEach((id) => (allSelected ? next.delete(id) : next.add(id)))
      return next
    })
    setExpandedIds((previous) => new Set(previous).add(chapter.id))
  }

  const toggleExpanded = (chapterId: string) => {
    setExpandedIds((previous) => {
      const next = new Set(previous)
      if (next.has(chapterId)) next.delete(chapterId)
      else next.add(chapterId)
      return next
    })
  }

  const start = () => {
    const ordered = allItems.filter((id) => selectedIds.has(id))
    if (ordered.length === 0) return
    onStart(ordered)
  }

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="自由勾选背诵">
      <button
        type="button"
        className="absolute inset-0 bg-ink/45 backdrop-blur-[3px]"
        aria-label="关闭自由勾选背诵"
        onClick={onClose}
      />
      <div className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full max-w-[560px] flex-col rounded-t-[1.75rem] border border-paper-line/70 bg-paper shadow-lift">
        <div className="flex items-start justify-between gap-3 border-b border-paper-line/60 px-5 pb-3 pt-4">
          <div className="min-w-0">
            <p className="text-[9px] tracking-[0.24em] text-ink-faint">自由勾选</p>
            <h2 className="mt-0.5 font-serif text-xl font-semibold text-ink">选择要背的条文</h2>
            <p className="mt-1 text-[10px] text-ink-faint">
              《{bookTitle}》 · 已选 <span className="font-semibold text-cinnabar">{selectedCount}</span> 条
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:bg-ink/[0.06]"
            aria-label="关闭"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2">
          {chapters.map((chapter) => {
            const expanded = expandedIds.has(chapter.id)
            const allSelected =
              chapter.items.length > 0 && chapter.items.every((item) => selectedIds.has(item.id))
            const someSelected =
              !allSelected && chapter.items.some((item) => selectedIds.has(item.id))
            return (
              <div key={chapter.id} className="border-b border-paper-line/50 last:border-0">
                <div className="flex items-center gap-2 px-1 py-2">
                  <button
                    type="button"
                    onClick={() => toggleChapter(chapter)}
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition',
                      allSelected || someSelected
                        ? 'border-cinnabar bg-cinnabar text-paper-light'
                        : 'border-paper-line bg-paper-light text-transparent',
                    )}
                    aria-label={`${allSelected ? '取消' : ''}全选${chapter.title}`}
                  >
                    <IconCheck className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleExpanded(chapter.id)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 py-1 text-left"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-serif text-sm font-medium text-ink">
                        {chapter.title}
                      </span>
                      <span className="mt-0.5 block text-[9px] text-ink-faint">
                        {chapter.items.length} 条
                      </span>
                    </span>
                    <IconChevronRight
                      className={cn(
                        'h-4 w-4 shrink-0 text-ink-faint transition-transform',
                        expanded && 'rotate-90',
                      )}
                    />
                  </button>
                </div>

                {expanded ? (
                  <div className="mb-2 ml-7 overflow-hidden rounded-xl border border-paper-line/60 bg-paper-light/60">
                    {chapter.items.map((item) => (
                      <label
                        key={item.id}
                        className="flex cursor-pointer items-center gap-2 border-b border-paper-line/40 px-2.5 py-2 last:border-0"
                      >
                        <input
                          type="checkbox"
                          checked={selectedIds.has(item.id)}
                          onChange={() => toggleItem(item.id)}
                          className="h-4 w-4 shrink-0 rounded border-paper-line accent-cinnabar"
                        />
                        <span className="w-7 shrink-0 text-right font-serif text-[11px] font-semibold tabular-nums text-ink-faint">
                          {item.number}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[11px] text-ink-soft">
                          {item.original.slice(0, 10)}
                          {item.original.length > 10 ? '…' : ''}
                        </span>
                      </label>
                    ))}
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>

        <div className="border-t border-paper-line/70 bg-paper-light/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
          {selectedCount > 50 ? (
            <p className="mb-2 text-center text-[10px] text-amber">
              一次背太多容易疲劳哦
            </p>
          ) : null}
          <button
            type="button"
            onClick={start}
            disabled={selectedCount === 0}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-35"
          >
            开始背诵选中的 {selectedCount} 条
            <IconArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
