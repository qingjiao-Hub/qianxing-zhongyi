import { useEffect, useState } from 'react'
import type { ChapterPlanMode } from '../types'
import { normalizeChapterSplitDays } from '../lib/storage'
import { cn } from '../lib/cn'

export function ChapterPlanSelector({
  mode,
  splitDays,
  clauseCount,
  planCount,
  partIndex,
  partCount,
  chapterTitle,
  onChange,
}: {
  mode: ChapterPlanMode
  splitDays: number
  clauseCount: number
  planCount: number
  partIndex: number
  partCount: number
  chapterTitle: string
  onChange: (mode: ChapterPlanMode, splitDays: number) => void
}) {
  const [daysDraft, setDaysDraft] = useState(String(splitDays))

  useEffect(() => {
    setDaysDraft(String(splitDays))
  }, [splitDays])

  const applyDays = (raw: string) => {
    const days = normalizeChapterSplitDays(raw, splitDays)
    setDaysDraft(String(days))
    onChange('split', days)
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] tracking-wide text-ink-faint">按篇规划</p>
          <p className="mt-1 line-clamp-1 text-sm leading-relaxed text-ink-soft">
            {chapterTitle} · 共 {clauseCount} 条
          </p>
        </div>
        <div className="flex shrink-0 rounded-full border border-paper-line/80 bg-paper-light p-1">
          <button
            type="button"
            onClick={() => onChange('whole', splitDays)}
            aria-pressed={mode === 'whole'}
            className={cn(
              'rounded-full px-2.5 py-1 text-[10px] transition',
              mode === 'whole' ? 'bg-ink text-paper-light' : 'text-ink-faint',
            )}
          >
            整篇背
          </button>
          <button
            type="button"
            onClick={() => onChange('split', splitDays)}
            aria-pressed={mode === 'split'}
            className={cn(
              'rounded-full px-2.5 py-1 text-[10px] transition',
              mode === 'split' ? 'bg-ink text-paper-light' : 'text-ink-faint',
            )}
          >
            拆分篇
          </button>
        </div>
      </div>

      {mode === 'split' ? (
        <div className="mt-2 flex items-center justify-end gap-1.5">
          <span className="text-[10px] text-ink-faint">把本篇均分到</span>
          <input
            type="number"
            min={1}
            max={99}
            inputMode="numeric"
            value={daysDraft}
            onChange={(event) => {
              const raw = event.target.value
              setDaysDraft(raw)
              const days = Number(raw)
              if (Number.isInteger(days) && days >= 1) {
                onChange('split', normalizeChapterSplitDays(days, splitDays))
              }
            }}
            onBlur={() => applyDays(daysDraft)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
            aria-label="把一篇均分到几天"
            className="h-8 w-14 rounded-full border border-paper-line bg-paper px-2 text-center text-xs tabular-nums text-ink outline-none transition focus:border-cinnabar/40"
          />
          <span className="text-[10px] text-ink-faint">天背完</span>
        </div>
      ) : null}

      <p className="mt-2 text-right text-[10px] text-ink-faint">
        {mode === 'whole'
          ? `本次整篇 ${planCount} 条，一次背完`
          : `第 ${partIndex} / ${partCount} 天 · 本次 ${planCount} 条 · 每天约 ${Math.max(
              1,
              Math.round(clauseCount / Math.max(1, splitDays)),
            )} 条`}
      </p>
    </div>
  )
}
