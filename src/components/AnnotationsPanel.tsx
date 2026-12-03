import { useMemo, useState } from 'react'
import { parseAnnotations } from '../lib/annotations'
import { cn } from '../lib/cn'
import { IconBook, IconChevronRight } from './Icons'

/**
 * 「历代名家注解」折叠面板：默认收起，展开后按注家切成 Tab。
 * 排版按要求：字号 12px、正文 #555、行距 1.8、注家名加粗高亮。
 */
export function AnnotationsPanel({
  annotations,
  className,
}: {
  annotations?: string
  className?: string
}) {
  const blocks = useMemo(() => parseAnnotations(annotations), [annotations])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  if (blocks.length === 0) return null

  const current = blocks[Math.min(active, blocks.length - 1)]

  return (
    <section className={cn('mt-2', className)}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={cn(
          'flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition',
          open
            ? 'border-cinnabar/25 bg-cinnabar-soft/40 text-cinnabar'
            : 'border-paper-line/80 bg-paper-light text-ink-soft hover:border-cinnabar/25',
        )}
      >
        <span className="flex items-center gap-2 text-xs font-medium">
          <IconBook className="h-4 w-4" />
          📖 查看历代名家注解
        </span>
        <span className="flex items-center gap-1 text-[10px] opacity-65">
          {open ? '已展开' : `${blocks.length} 家`}
          <IconChevronRight
            className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-90')}
          />
        </span>
      </button>

      {open ? (
        <div className="mt-2 rounded-2xl border border-paper-line/80 bg-[#fbf7ee] px-4 py-3.5">
          <div
            role="tablist"
            aria-label="历代注家"
            className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
          >
            {blocks.map((block, index) => {
              const selected = index === Math.min(active, blocks.length - 1)
              return (
                <button
                  key={`${block.author}-${block.book}-${index}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActive(index)}
                  className={cn(
                    'inline-flex min-h-8 shrink-0 items-center rounded-full border px-3 text-[11px] font-semibold transition',
                    selected
                      ? 'border-cinnabar bg-cinnabar text-paper-light shadow-sm'
                      : 'border-paper-line/80 bg-paper-light text-ink-soft hover:border-cinnabar/30 hover:text-cinnabar',
                  )}
                >
                  {block.author || '注'}
                </button>
              )
            })}
          </div>

          <div role="tabpanel" className="mt-3 border-t border-paper-line/60 pt-3">
            <p className="mb-1.5 text-[11px]">
              <span className="font-bold text-cinnabar">{current.author}</span>
              <span className="ml-1 text-ink-faint">《{current.book}》</span>
            </p>
            <p
              className="whitespace-pre-line text-[12px] leading-[1.8] text-[#555]"
              style={{ lineHeight: 1.8 }}
            >
              {current.text}
            </p>
          </div>
        </div>
      ) : null}
    </section>
  )
}
