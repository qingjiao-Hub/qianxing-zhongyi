import { useEffect, useState } from 'react'
import type { ChallengeHint, ChallengeOrder } from '../lib/challengeStorage'
import { cn } from '../lib/cn'
import { Modal } from './Modal'
import { IconAlert, IconArrowRight, IconCheck, IconSparkle } from './Icons'

export interface ChallengeOptions {
  order: ChallengeOrder
  hints: ChallengeHint[]
  count: number
}

export function ChallengeConfigDialog({
  open,
  onClose,
  bookTitle,
  eligibleCount,
  onStart,
}: {
  open: boolean
  onClose: () => void
  bookTitle: string
  eligibleCount: number
  onStart: (options: ChallengeOptions) => void
}) {
  const [order, setOrder] = useState<ChallengeOrder>('original')
  const [hints, setHints] = useState<ChallengeHint[]>(['number'])
  const [count, setCount] = useState(5)
  const [customCount, setCustomCount] = useState('5')

  useEffect(() => {
    if (!open) return
    setOrder('original')
    setHints(['number'])
    setCount(Math.min(5, Math.max(1, eligibleCount)))
    setCustomCount(String(Math.min(5, Math.max(1, eligibleCount))))
  }, [eligibleCount, open])

  const applyCustomCount = (raw: string) => {
    const number = Number(raw)
    if (!Number.isInteger(number) || number < 1) {
      setCustomCount(String(count))
      return
    }
    const next = Math.min(number, Math.max(1, eligibleCount))
    setCustomCount(String(next))
    setCount(next)
  }

  const start = () => {
    if (eligibleCount === 0) return
    onStart({ order, hints, count: Math.min(count, eligibleCount) })
  }

  const toggleHint = (hint: ChallengeHint) => {
    setHints((previous) =>
      previous.includes(hint)
        ? previous.filter((item) => item !== hint)
        : [...previous, hint],
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="开启默写挑战"
      subtitle={`《${bookTitle}》已背过的条文`}
      widthClass="sm:max-w-lg"
    >
      <div className="space-y-5 px-5 py-5 sm:px-6">
        <div className="rounded-2xl border border-cinnabar/15 bg-cinnabar-soft/35 px-4 py-3">
          <p className="text-[11px] font-medium text-ink-soft">
            题库范围：已背熟 / 模糊的条文
          </p>
          <p className="mt-1 font-serif text-lg font-semibold text-cinnabar">
            {eligibleCount} 条
          </p>
          {eligibleCount === 0 ? (
            <div className="mt-2 flex items-start gap-2 rounded-xl bg-paper-light px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-cinnabar" />
              当前书还没有已背过（已背熟 / 模糊）的条文，请先去背诵并完成自评。
            </div>
          ) : null}
        </div>

        <div>
          <p className="mb-2 text-[11px] font-medium text-ink-faint">抽题顺序</p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { value: 'original' as const, label: '按原文顺序' },
              { value: 'random' as const, label: '随机打乱' },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setOrder(item.value)}
                aria-pressed={order === item.value}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-left text-xs transition',
                  order === item.value
                    ? 'border-cinnabar/35 bg-cinnabar-soft/50 text-cinnabar'
                    : 'border-paper-line/80 bg-paper-light text-ink-soft',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <p className="text-[11px] font-medium text-ink-faint">提示方式（可多选）</p>
            <span className="text-[10px] text-ink-faint">全不选 = 盲背</span>
          </div>
          <div className="grid gap-2">
            {[
              { value: 'number' as const, label: '显示条文序号', hint: '例如：第 12 条' },
              { value: 'first' as const, label: '显示首字提示', hint: '只显示第一个字，不泄露其余原文' },
              { value: 'note' as const, label: '显示学习提示 note', hint: '使用词库内建提示' },
            ].map((item) => {
              const checked = hints.includes(item.value)
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => toggleHint(item.value)}
                  aria-pressed={checked}
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition',
                    checked
                      ? 'border-cinnabar/35 bg-cinnabar-soft/50'
                      : 'border-paper-line/80 bg-paper-light',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition',
                        checked
                          ? 'border-cinnabar bg-cinnabar text-paper-light'
                          : 'border-paper-line bg-paper text-transparent',
                      )}
                    >
                      <IconCheck className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-medium text-ink">{item.label}</span>
                      <span className="mt-0.5 block text-[10px] text-ink-faint">{item.hint}</span>
                    </span>
                  </span>
                  {checked ? (
                    <span className="shrink-0 text-[9px] text-cinnabar">已选</span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <p className="mb-2 text-[11px] font-medium text-ink-faint">默写数量</p>
          <div className="flex flex-wrap items-center gap-2">
            {[5, 10].map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => {
                  setCount(Math.min(size, Math.max(1, eligibleCount)))
                  setCustomCount(String(Math.min(size, Math.max(1, eligibleCount))))
                }}
                aria-pressed={count === size}
                className={cn(
                  'min-h-9 rounded-full border px-3.5 text-xs tabular-nums transition',
                  count === size
                    ? 'border-ink bg-ink text-paper-light'
                    : 'border-paper-line bg-paper-light text-ink-soft',
                )}
              >
                {size} 条
              </button>
            ))}
            <label className="ml-auto flex items-center gap-1.5 text-[10px] text-ink-faint">
              自定义
              <input
                type="number"
                min={1}
                max={Math.max(1, eligibleCount)}
                inputMode="numeric"
                value={customCount}
                onChange={(event) => {
                  setCustomCount(event.target.value)
                  const number = Number(event.target.value)
                  if (Number.isInteger(number) && number >= 1) {
                    setCount(Math.min(number, Math.max(1, eligibleCount)))
                  }
                }}
                onBlur={() => applyCustomCount(customCount)}
                aria-label="自定义默写数量"
                className="h-8 w-14 rounded-full border border-paper-line bg-paper px-2 text-center text-xs tabular-nums text-ink outline-none focus:border-cinnabar/40"
              />
              条
            </label>
          </div>
        </div>

        <button
          type="button"
          onClick={start}
          disabled={eligibleCount === 0}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <IconSparkle className="h-4 w-4" />
          开始挑战
          <IconArrowRight className="h-4 w-4" />
        </button>
      </div>
    </Modal>
  )
}
