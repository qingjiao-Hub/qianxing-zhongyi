import { Link } from 'react-router-dom'
import type { OriginalLinkRow } from '../lib/originalLinks'

interface OriginalTextBlockProps {
  title?: string
  rows: OriginalLinkRow[]
}

/**
 * 药物 / 方剂详情页顶部的「原典」入口：直达新补入的四部原典正文。
 * 没有可用锚点时整块不渲染，避免出现打不开的死链。
 */
export function OriginalTextBlock({ title = '原典原文', rows }: OriginalTextBlockProps) {
  if (rows.length === 0) return null
  return (
    <section className="mt-3 rounded-2xl border border-cinnabar/20 bg-cinnabar-soft/25 px-3 py-2.5">
      <p className="text-[9px] tracking-[0.22em] text-ink-faint">{title}</p>
      <div className="mt-1.5 space-y-1.5">
        {rows.map((row) => (
          <Link
            key={`${row.bookId}-${row.label}`}
            to={row.href}
            className="flex items-center justify-between gap-2 rounded-xl border border-paper-line/60 bg-paper px-2.5 py-1.5"
          >
            <span className="min-w-0">
              <span className="block truncate text-[10px] text-ink-soft">
                《{row.bookName}》{row.label}
              </span>
              <span className="mt-0.5 block truncate text-[9px] text-ink-faint">{row.detail}</span>
            </span>
            <span className="shrink-0 text-[9px] text-cinnabar">看原文 ›</span>
          </Link>
        ))}
      </div>
    </section>
  )
}
