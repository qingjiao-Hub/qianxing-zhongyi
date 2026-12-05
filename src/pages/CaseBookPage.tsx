import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { IconChevronLeft, IconChevronRight, IconSearch } from '../components/Icons'
import { useTrainingData } from '../hooks/useTrainingData'
import { groupBookVolumes, rememberBrowseReturn, takeBrowseReturn } from '../lib/caseBrowse'

export function CaseBookPage() {
  const { book = '' } = useParams()
  const { data, error } = useTrainingData()
  const location = useLocation()
  const navigate = useNavigate()
  const volumes = useMemo(
    () => (data ? groupBookVolumes(data.cases, book) : []),
    [data, book],
  )
  const [expanded, setExpanded] = useState('')
  const sourcePath = location.pathname + location.search

  useEffect(() => {
    setExpanded(volumes[0]?.volume ?? '')
  }, [book, volumes.length])

  useEffect(() => {
    const y = takeBrowseReturn(sourcePath)
    if (y === null) return
    requestAnimationFrame(() => window.scrollTo(0, y))
  }, [sourcePath])

  const openChapter = (chapter: string) => {
    rememberBrowseReturn(sourcePath, window.scrollY)
    navigate(`/cases/browse/${encodeURIComponent(book)}/${encodeURIComponent(chapter)}`)
  }

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/cases/browse')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回书列表"
          >
            <IconChevronLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-[0.2em] text-ink-faint">CASE ARCHIVE</p>
            <h1 className="mt-0.5 truncate font-serif text-[18px] font-semibold text-ink">
              {book}
            </h1>
          </div>
          <Link
            to="/cases/search"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="全文查找"
          >
            <IconSearch className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main className="flex-1 px-4 pb-8 pt-3">
        {error ? (
          <p className="rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3 text-[11px] text-ink-soft">
            {error}
          </p>
        ) : null}
        {!data && !error ? (
          <p className="mt-10 text-center text-[10px] text-ink-faint">正在载入…</p>
        ) : null}
        {data && volumes.length === 0 ? (
          <p className="mt-10 text-center text-[10px] text-ink-faint">没有找到这本书。</p>
        ) : null}
        <div className="mt-2 space-y-2">
          {volumes.map((volume) => {
            const open = expanded === volume.volume
            return (
              <section
                key={volume.volume}
                className="overflow-hidden rounded-2xl border border-paper-line/80 bg-paper-light shadow-card"
              >
                <button
                  type="button"
                  onClick={() => setExpanded(open ? '' : volume.volume)}
                  aria-expanded={open}
                  className="flex w-full items-center gap-2 px-4 py-3 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-serif text-[14px] font-semibold text-ink">
                      {volume.volume}
                    </span>
                    <span className="mt-0.5 block text-[9px] text-ink-faint">
                      {volume.chapters.length} 章 · {volume.count} 条
                    </span>
                  </span>
                  <span className="text-[10px] text-ink-faint">{open ? '收起' : '展开'}</span>
                </button>
                {open ? (
                  <div className="border-t border-paper-line/60 px-2 pb-2">
                    {volume.chapters.map((chapter) => (
                      <button
                        key={chapter.chapter}
                        type="button"
                        onClick={() => openChapter(chapter.chapter)}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-paper"
                      >
                        <span className="min-w-0 flex-1 font-serif text-[12px] text-ink-soft">
                          {chapter.chapter}
                        </span>
                        <span className="text-[9px] text-ink-faint">{chapter.count} 条</span>
                        <IconChevronRight className="h-3.5 w-3.5 text-ink-faint" />
                      </button>
                    ))}
                  </div>
                ) : null}
              </section>
            )
          })}
        </div>
      </main>
    </AppShell>
  )
}
