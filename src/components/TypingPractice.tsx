import { useEffect, useMemo, useRef } from 'react'
import { compareText, type DiffChar, type DiffMark } from '../lib/textDiff'
import { cn } from '../lib/cn'
import { IconCheck, IconKeyboard } from './Icons'

function markClass(mark: DiffMark): string {
  switch (mark) {
    case 'wrong':
      return 'rounded bg-cinnabar-soft px-0.5 text-cinnabar-deep'
    case 'missing':
      return 'rounded bg-cinnabar-soft/50 px-0.5 text-cinnabar underline decoration-cinnabar decoration-2 underline-offset-2'
    case 'extra':
      return 'rounded bg-cinnabar-soft/40 px-0.5 text-cinnabar line-through'
    case 'neutral':
      return 'text-ink-faint'
    default:
      return 'text-ink'
  }
}

export function DiffText({ chars, empty }: { chars: DiffChar[]; empty: string }) {
  if (chars.length === 0) {
    return <span className="text-ink-faint">{empty}</span>
  }
  return (
    <span className="whitespace-pre-wrap break-words">
      {chars.map((item, index) => (
        <span
          key={`${index}-${item.char}`}
          data-mark={item.mark}
          className={markClass(item.mark)}
        >
          {item.char}
        </span>
      ))}
    </span>
  )
}

export function TypingPractice({
  original,
  value,
  submitted,
  onChange,
  onSubmit,
  onRestart,
}: {
  original: string
  value: string
  submitted: boolean
  onChange: (value: string) => void
  onSubmit: () => void
  onRestart: () => void
}) {
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const diff = useMemo(
    () => (submitted ? compareText(original, value) : null),
    [original, submitted, value],
  )

  useEffect(() => {
    if (submitted) return
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, 180)
    return () => window.clearTimeout(timer)
  }, [submitted])

  if (submitted && diff) {
    return (
      <div className="mt-3 rounded-2xl border border-paper-line/80 bg-paper-light p-4 animate-fade-up">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-ink">默写核对</p>
            <p className="mt-0.5 text-[10px] text-ink-faint">
              标点、空格不计入差异 · 红色为写错，下划线为漏写
            </p>
          </div>
          <span
            className={cn(
              'rounded-full px-2.5 py-1 text-[10px] font-medium tabular-nums',
              diff.accuracy >= 90
                ? 'bg-jade-soft text-jade'
                : diff.accuracy >= 60
                  ? 'bg-amber-soft text-amber'
                  : 'bg-cinnabar-soft text-cinnabar',
            )}
          >
            正确率 {diff.accuracy}%
          </span>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
          {[
            ['正确', diff.correct, 'text-jade'],
            ['写错', diff.wrong, 'text-cinnabar'],
            ['漏写', diff.missing, 'text-cinnabar'],
            ['多写', diff.extra, 'text-cinnabar'],
          ].map(([label, count, color]) => (
            <div key={String(label)} className="rounded-xl bg-paper px-1 py-2">
              <p className={cn('font-serif text-lg font-semibold tabular-nums', String(color))}>
                {count}
              </p>
              <p className="text-[9px] text-ink-faint">{label}</p>
            </div>
          ))}
        </div>

        <div className="mt-3">
          <p className="mb-1 text-[10px] font-medium text-ink-faint">你的默写</p>
          <div className="rounded-xl bg-paper px-3 py-2.5 font-serif text-[15px] leading-loose">
            <DiffText chars={diff.typed} empty="（没有输入内容）" />
          </div>
        </div>

        <div className="mt-3">
          <p className="mb-1 text-[10px] font-medium text-ink-faint">与原文逐字核对</p>
          <div className="rounded-xl bg-[#f7f0e1] px-3 py-2.5 font-serif text-[15px] leading-loose">
            <DiffText chars={diff.original} empty="（原文为空）" />
          </div>
        </div>

        <p className="mt-3 text-center text-[10px] text-ink-faint">
          核对完成后，可在下方进行三档自评
        </p>
      </div>
    )
  }

  return (
    <div className="mt-3 rounded-2xl border border-paper-line/80 bg-paper-light p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <IconKeyboard className="h-4 w-4 text-cinnabar" />
            打字默写
          </p>
          <p className="mt-0.5 text-[10px] text-ink-faint">
            原文已隐藏，凭记忆打出条文
          </p>
        </div>
        <button
          type="button"
          onClick={onRestart}
          className="text-[10px] text-ink-faint underline decoration-paper-line underline-offset-4"
        >
          清空
        </button>
      </div>

      <textarea
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value.slice(0, 2000))}
        onFocus={() => {
          window.setTimeout(() => {
            inputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
          }, 300)
        }}
        rows={5}
        maxLength={2000}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        placeholder="在这里打出你记得的原文…"
        className="mt-3 w-full resize-y rounded-xl border border-paper-line bg-paper px-3 py-2.5 font-serif text-base leading-relaxed text-ink outline-none transition placeholder:text-ink-faint/60 focus:border-cinnabar/40"
        style={{ scrollMarginBottom: '140px' }}
      />

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[10px] text-ink-faint">标点、空格不计入差异</span>
        <button
          type="button"
          onClick={onSubmit}
          disabled={value.trim().length === 0}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-cinnabar px-4 text-xs font-medium text-paper-light shadow-seal transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <IconCheck className="h-3.5 w-3.5" />
          提交核对
        </button>
      </div>
    </div>
  )
}
