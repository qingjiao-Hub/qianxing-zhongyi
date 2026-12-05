import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IconChevronLeft, IconSparkle } from './Icons'
import { cn } from '../lib/cn'
import type { TrainingData } from '../lib/training'

export function TrainingSkippedNotice({ data }: { data: TrainingData | null }) {
  const [open, setOpen] = useState(false)
  if (!data || data.skipped.length === 0) return null
  return (
    <div className="mt-2 rounded-xl border border-amber/30 bg-amber-soft/60 px-3 py-2 text-[10px] text-amber">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-2 text-left"
        aria-expanded={open}
      >
        <span>有 {data.skipped.length} 条医案数据异常，已跳过</span>
        <span>{open ? '收起' : '查看'}</span>
      </button>
      {open ? (
        <ul className="mt-2 space-y-1 border-t border-amber/20 pt-2 text-[9px] leading-relaxed">
          {data.skipped.slice(0, 10).map((item) => (
            <li key={`${item.caseId}-${item.reason}`}>
              {item.caseId}：{item.reason}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

export function TrainingDataFallbackNotice({ data }: { data: TrainingData | null }) {
  if (!data || data.source !== 'fallback') return null
  return (
    <div className="mt-2 rounded-xl border border-amber/30 bg-amber-soft/60 px-3 py-2 text-[10px] leading-relaxed text-amber">
      医案主数据加载失败，当前为旧样本（{data.cases.length} 条）。错误：
      {data.fallbackReason || '未知原因'}
    </div>
  )
}

export function UnverifiedBadge() {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-amber/30 bg-amber-soft px-1.5 py-0.5 text-[9px] font-medium text-amber">
      未校
    </span>
  )
}

export function IncludeBSwitch({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] transition',
        checked
          ? 'border-amber/40 bg-amber-soft text-amber'
          : 'border-paper-line/80 bg-paper-light text-ink-faint',
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          checked ? 'bg-amber' : 'bg-ink-faint/40',
        )}
      />
      显示未校样本(B)
    </button>
  )
}

export function IncludeLowInfoSwitch({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] transition',
        checked
          ? 'border-amber/40 bg-amber-soft text-amber'
          : 'border-paper-line/80 bg-paper-light text-ink-faint',
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          checked ? 'bg-amber' : 'bg-ink-faint/40',
        )}
      />
      显示信息较少的案
    </button>
  )
}

export function IncludeMultiSwitch({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] transition',
        checked
          ? 'border-jade/40 bg-jade-soft text-jade'
          : 'border-paper-line/80 bg-paper-light text-ink-faint',
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          checked ? 'bg-jade' : 'bg-ink-faint/40',
        )}
      />
      含多诊案
    </button>
  )
}

export function TrainingHeader({
  title,
  eyebrow,
  subtitle,
  back = '/train',
  right,
}: {
  title: string
  eyebrow?: string
  subtitle?: string
  back?: string | null
  right?: ReactNode
}) {
  return (
    <header className="px-5 pb-2 pt-6">
      <div className="flex items-center gap-2">
        {back ? (
          <Link
            to={back}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
        ) : null}
        <div className="min-w-0 flex-1">
          {eyebrow ? (
            <p className="text-[9px] tracking-[0.3em] text-ink-faint">{eyebrow}</p>
          ) : null}
          <h1 className="mt-0.5 truncate font-serif text-[22px] font-semibold tracking-wide text-ink">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">{subtitle}</p>
          ) : null}
        </div>
        {right}
      </div>
    </header>
  )
}

export function TrainingLoading() {
  return (
    <div className="mt-16 flex flex-col items-center gap-2 text-ink-faint">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-paper-line border-t-cinnabar" />
      <p className="text-[10px]">正在载入医案…</p>
    </div>
  )
}

export function TrainingEmpty({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="mt-10 rounded-2xl border border-paper-line/80 bg-paper-light px-5 py-8 text-center">
      <IconSparkle className="mx-auto h-5 w-5 text-ink-faint" />
      <p className="mt-2 font-serif text-[15px] text-ink">{title}</p>
      {detail ? <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">{detail}</p> : null}
    </div>
  )
}
