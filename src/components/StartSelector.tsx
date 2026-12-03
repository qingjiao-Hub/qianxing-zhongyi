import { useEffect, useState } from 'react'
import type { StartMode } from '../lib/sessionStart'
import { normalizeStartNumber } from '../lib/sessionStart'
import { cn } from '../lib/cn'

export function StartSelector({
  mode,
  number,
  total,
  defaultNumber,
  onChange,
  unit = '条',
}: {
  mode: StartMode
  number: number
  total: number
  defaultNumber?: string
  onChange: (mode: StartMode, number: number) => void
  unit?: '条' | '篇'
}) {
  const [draft, setDraft] = useState(String(number))
  const [message, setMessage] = useState('')

  useEffect(() => {
    setDraft(String(number))
  }, [number])

  const applyCustom = (raw: string) => {
    const parsed = Number(raw)
    if (!Number.isInteger(parsed) || parsed < 1) {
      setMessage('请输入有效的条号')
      setDraft(String(number))
      return
    }
    if (parsed > total) {
      setMessage(`本书共 ${total} ${unit}，已自动从第 1 ${unit}开始`)
      setDraft('1')
      onChange('custom', 1)
      return
    }
    setMessage('')
    setDraft(String(parsed))
    onChange('custom', parsed)
  }

  return (
    <div className="mt-3 border-t border-paper-line/60 pt-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] tracking-wide text-ink-faint">起始{unit === '篇' ? '篇目' : '条号'}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
            {mode === 'default'
              ? `按默认进度，从第 ${defaultNumber ?? '—'} ${unit}开始`
              : `指定从第 ${number} ${unit}开始`}
          </p>
        </div>
        <div className="flex shrink-0 rounded-full border border-paper-line/80 bg-paper-light p-1">
          <button
            type="button"
            onClick={() => {
              setMessage('')
              onChange('default', number)
            }}
            aria-pressed={mode === 'default'}
            className={cn(
              'rounded-full px-2.5 py-1 text-[10px] transition',
              mode === 'default' ? 'bg-ink text-paper-light' : 'text-ink-faint',
            )}
          >
            默认进度
          </button>
          <button
            type="button"
            onClick={() => {
              setMessage('')
              onChange('custom', normalizeStartNumber(number, total))
            }}
            aria-pressed={mode === 'custom'}
            className={cn(
              'rounded-full px-2.5 py-1 text-[10px] transition',
              mode === 'custom' ? 'bg-ink text-paper-light' : 'text-ink-faint',
            )}
          >
            {unit === '篇' ? '指定篇目' : '指定条号'}
          </button>
        </div>
      </div>

      {mode === 'custom' ? (
        <div className="mt-2 flex items-center justify-end gap-1.5">
          <span className="text-[10px] text-ink-faint">从第</span>
          <input
            type="number"
            min={1}
            max={total}
            inputMode="numeric"
            value={draft}
            onChange={(event) => {
              const raw = event.target.value
              setDraft(raw)
              setMessage('')
              const parsed = Number(raw)
              if (Number.isInteger(parsed) && parsed >= 1) {
                if (parsed > total) {
                  setMessage(`本书共 ${total} ${unit}，已自动从第 1 ${unit}开始`)
                  onChange('custom', 1)
                } else {
                  onChange('custom', parsed)
                }
              }
            }}
            onBlur={() => applyCustom(draft)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
            aria-label={unit === '篇' ? '起始篇目' : '起始条号'}
            className="h-8 w-16 rounded-full border border-paper-line bg-paper px-2 text-center text-xs tabular-nums text-ink outline-none transition focus:border-cinnabar/40"
          />
          <span className="text-[10px] text-ink-faint">{unit}开始</span>
        </div>
      ) : null}

      {message ? (
        <p className="mt-1 text-right text-[10px] text-cinnabar">{message}</p>
      ) : (
        <p className="mt-1 text-right text-[9px] text-ink-faint/70">
          只影响本次新背队列，不改复习计划
        </p>
      )}
    </div>
  )
}
