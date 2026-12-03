import { useEffect, useState } from 'react'
import type { SessionSize } from '../types'
import { MAX_SESSION_SIZE, MIN_SESSION_SIZE, SESSION_SIZES } from '../lib/storage'
import { cn } from '../lib/cn'
import { IconCheck } from './Icons'

export function RangeSelector({
  value,
  onChange,
  startNumber,
  available,
}: {
  value: SessionSize
  onChange: (value: SessionSize) => void
  startNumber?: string
  available: number
}) {
  const [custom, setCustom] = useState(String(value))

  useEffect(() => {
    setCustom(String(value))
  }, [value])

  const commitCustom = (raw: string) => {
    const number = Number(raw)
    if (!Number.isInteger(number) || number < MIN_SESSION_SIZE) {
      setCustom(String(value))
      return
    }
    const next = Math.min(number, MAX_SESSION_SIZE)
    setCustom(String(next))
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="text-[11px] tracking-wide text-ink-faint">每次新背</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          {available > 0
            ? `从第 ${startNumber ?? '—'} 条开始，本次最多 ${Math.min(value, available)} 条`
            : '本范围内已无新条文'}
        </p>
      </div>

      <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
        <div className="flex w-full rounded-full border border-paper-line/80 bg-paper-light p-1 sm:w-auto">
          {SESSION_SIZES.map((size) => {
            const active = value === size
            return (
              <button
                key={size}
                type="button"
                onClick={() => onChange(size)}
                aria-pressed={active}
                className={cn(
                  'relative flex h-8 flex-1 items-center justify-center rounded-full px-2.5 text-xs font-medium tabular-nums transition-colors sm:min-w-10 sm:flex-none',
                  active
                    ? 'bg-ink text-paper-light shadow-sm'
                    : 'text-ink-faint hover:text-ink-soft',
                )}
              >
                {active ? <IconCheck className="mr-0.5 h-3 w-3" /> : null}
                {size}
              </button>
            )
          })}
        </div>

        <label className="flex items-center justify-end gap-1.5 text-[10px] text-ink-faint">
          自定义
          <input
            type="number"
            min={MIN_SESSION_SIZE}
            max={MAX_SESSION_SIZE}
            inputMode="numeric"
            value={custom}
            onChange={(event) => {
              const raw = event.target.value
              setCustom(raw)
              const number = Number(raw)
              if (Number.isInteger(number) && number >= MIN_SESSION_SIZE) {
                onChange(Math.min(number, MAX_SESSION_SIZE))
              }
            }}
            onBlur={() => commitCustom(custom)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.currentTarget.blur()
              }
            }}
            aria-label="自定义每天新背数量"
            className="h-8 w-16 rounded-full border border-paper-line bg-paper px-2 text-center text-xs tabular-nums text-ink outline-none transition focus:border-cinnabar/40"
          />
          条
        </label>
      </div>
    </div>
  )
}
