import { useEffect, useMemo } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { IconChevronLeft, IconChevronRight, IconSearch } from '../components/Icons'
import { TrainingDataFallbackNotice } from '../components/TrainingUI'
import { useTrainingData } from '../hooks/useTrainingData'
import { listBooks, rememberBrowseReturn, takeBrowseReturn } from '../lib/caseBrowse'

export function CaseBrowsePage() {
  const { data, error } = useTrainingData()
  const location = useLocation()
  const navigate = useNavigate()
  const books = useMemo(() => listBooks(data?.cases ?? []), [data])
  const sourcePath = location.pathname + location.search

  useEffect(() => {
    const y = takeBrowseReturn(sourcePath)
    if (y === null) return
    requestAnimationFrame(() => window.scrollTo(0, y))
  }, [sourcePath])

  const openBook = (book: string) => {
    rememberBrowseReturn(sourcePath, window.scrollY)
    navigate(`/cases/browse/${encodeURIComponent(book)}`)
  }

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <Link
            to="/train"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回医案学习"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-[0.24em] text-ink-faint">CASE ARCHIVE</p>
            <h1 className="mt-0.5 font-serif text-[18px] font-semibold text-ink">医案原文库</h1>
          </div>
          <Link
            to="/cases/search"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="全文查找"
          >
            <IconSearch className="h-4 w-4" />
          </Link>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
          按书、卷、章节浏览原文，或查找任意字词。
        </p>
      </header>

      <main className="flex-1 px-4 pb-8 pt-3">
        <TrainingDataFallbackNotice data={data} />
        {error ? (
          <p className="mt-4 rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3 text-[11px] text-ink-soft">
            {error}
          </p>
        ) : null}
        {!data && !error ? (
          <p className="mt-10 text-center text-[10px] text-ink-faint">正在载入原文…</p>
        ) : null}
        <div className="mt-2 space-y-2">
          {books.map((entry) => (
            <button
              key={entry.book}
              type="button"
              onClick={() => openBook(entry.book)}
              className="flex w-full items-center gap-3 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3 text-left shadow-card"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-[15px] font-semibold text-ink">
                  {entry.book}
                </span>
                <span className="mt-0.5 block text-[10px] text-ink-faint">
                  {entry.count} 条{entry.author ? ` · ${entry.author}` : ''}
                </span>
              </span>
              <IconChevronRight className="h-4 w-4 shrink-0 text-ink-faint" />
            </button>
          ))}
        </div>
      </main>
    </AppShell>
  )
}
