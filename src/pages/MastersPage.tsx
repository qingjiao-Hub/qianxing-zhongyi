import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { IconChevronLeft, IconChevronRight, IconInfo } from '../components/Icons'
import { formatCharacters } from '../lib/classics'
import {
  loadMasters,
  masterWorkHref,
  mastersByGroup,
  type Master,
} from '../lib/masters'

export function MastersPage() {
  const [masters, setMasters] = useState<Master[]>([])
  const [selected, setSelected] = useState<Master | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    loadMasters()
      .then((items) => {
        if (active) setMasters(items)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const groups = mastersByGroup(masters)

  return (
    <AppShell>
      <header className="px-5 pb-2 pt-6">
        <div className="flex items-center gap-2">
          <Link
            to="/study"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回学习"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-[0.3em] text-ink-faint">MASTERS</p>
            <h1 className="mt-0.5 font-serif text-[22px] font-semibold tracking-wide text-ink">医家</h1>
          </div>
          <span className="rounded-full bg-paper-deep/60 px-2.5 py-1 text-[9px] text-ink-faint">
            {masters.length} 位
          </span>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
          按流派与身份分组；点医家看著作，再进入原典阅读。
        </p>
      </header>

      <main className="flex-1 px-5 pb-8">
        {loading ? (
          <p className="mt-12 text-center text-[10px] text-ink-faint">正在加载医家目录…</p>
        ) : masters.length === 0 ? (
          <section className="mt-10 rounded-2xl border border-dashed border-paper-line bg-paper-light/40 px-5 py-8 text-center">
            <IconInfo className="mx-auto h-6 w-6 text-ink-faint" />
            <p className="mt-2 font-serif text-[15px] text-ink">医家目录尚未入库</p>
            <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">
              数据补齐后，这里会按伤寒注家、本草、温病等分组显示。
            </p>
          </section>
        ) : selected ? (
          <section className="mt-4">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-[10px] text-cinnabar"
            >
              ← 全部医家
            </button>
            <div className="mt-3 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
              <p className="font-serif text-[20px] font-semibold text-ink">{selected.name}</p>
              <p className="mt-0.5 text-[10px] text-ink-faint">
                {selected.dynasty} · {selected.group} · {selected.bookCount} 部著作 · {formatCharacters(selected.characters)}
              </p>
              {selected.positioning ? (
                <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">{selected.positioning}</p>
              ) : null}
            </div>
            <div className="mt-3 space-y-2">
              {selected.works.length === 0 ? (
                <p className="rounded-xl bg-paper-deep/50 px-3 py-3 text-[10px] text-ink-faint">
                  暂无可阅读的著作索引。
                </p>
              ) : (
                selected.works.map((work) => (
                  <Link
                    key={`${work.id}-${work.title}`}
                    to={masterWorkHref(work)}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3 shadow-card"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-serif text-[14px] text-ink">{work.title}</span>
                      <span className="mt-0.5 block text-[9px] text-ink-faint">
                        {work.characters > 0 ? formatCharacters(work.characters) : work.file}
                      </span>
                    </span>
                    <IconChevronRight className="h-4 w-4 shrink-0 text-ink-faint" />
                  </Link>
                ))
              )}
            </div>
          </section>
        ) : (
          <div className="mt-4 space-y-5">
            {groups.map((entry) => (
              <section key={entry.group}>
                <div className="flex items-baseline justify-between border-b border-paper-line/70 pb-1.5">
                  <h2 className="font-serif text-[15px] font-semibold text-ink">{entry.group}</h2>
                  <span className="text-[9px] text-ink-faint">{entry.authors.length} 位</span>
                </div>
                <div className="mt-2 space-y-1.5">
                  {entry.authors.map((author) => (
                    <button
                      key={author.id}
                      type="button"
                      onClick={() => setSelected(author)}
                      className="flex w-full items-start justify-between gap-3 rounded-xl border border-paper-line/70 bg-paper-light px-3.5 py-3 text-left"
                    >
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-baseline gap-x-2">
                          <span className="font-serif text-[14px] text-ink">{author.name}</span>
                          <span className="text-[9px] text-ink-faint">{author.dynasty}</span>
                        </span>
                        {author.positioning ? (
                          <span className="mt-0.5 line-clamp-2 block text-[10px] leading-relaxed text-ink-soft">
                            {author.positioning}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-right text-[9px] text-ink-faint">
                        <span className="block">{author.bookCount} 部</span>
                        <span className="mt-0.5 block">{formatCharacters(author.characters)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </AppShell>
  )
}
