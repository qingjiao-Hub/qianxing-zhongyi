import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { MarkedText } from '../components/MarkedText'
import { IconChevronLeft } from '../components/Icons'
import { rememberBrowseReturn, takeBrowseReturn } from '../lib/caseBrowse'
import {
  getCachedClassicBook,
  getLastLoadedClassicSourceId,
} from '../lib/classics'
import {
  searchAllClassics,
  searchClassicBook,
  type ClassicSearchResult,
} from '../lib/classicsSearch'

export function ClassicSearchPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [draft, setDraft] = useState(q)
  const [limit, setLimit] = useState(50)
  const [allMode, setAllMode] = useState(false)
  const [allResults, setAllResults] = useState<ClassicSearchResult[]>([])
  const [searched, setSearched] = useState(0)
  const [totalBooks, setTotalBooks] = useState(66)
  const [searching, setSearching] = useState(false)
  const controllerRef = useRef<AbortController | null>(null)
  const sourcePath = location.pathname + location.search

  const loadedBook = useMemo(() => {
    const sourceId = getLastLoadedClassicSourceId()
    return sourceId ? getCachedClassicBook(sourceId) : null
  }, [])
  const loadedResults = useMemo(
    () => (loadedBook ? searchClassicBook(loadedBook.book, loadedBook.paragraphs, q) : []),
    [loadedBook, q],
  )
  const displayed = allMode ? allResults : loadedResults
  const displayedCount = displayed.reduce((sum, result) => sum + result.count, 0)

  useEffect(() => {
    setDraft(q)
  }, [q])

  useEffect(() => {
    setLimit(50)
    setAllMode(false)
    setAllResults([])
    setSearched(0)
    controllerRef.current?.abort()
    setSearching(false)
  }, [q])

  useEffect(
    () => () => {
      controllerRef.current?.abort()
    },
    [],
  )

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draft === q) return
      const next = new URLSearchParams(params)
      if (draft.trim()) next.set('q', draft)
      else next.delete('q')
      setParams(next, { replace: true })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [draft, q, params, setParams])

  useEffect(() => {
    const y = takeBrowseReturn(sourcePath)
    if (y === null) return
    requestAnimationFrame(() => window.scrollTo(0, y))
  }, [sourcePath])

  const startAll = async () => {
    if (!q.trim() || searching) return
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setAllMode(true)
    setAllResults([])
    setSearched(0)
    setSearching(true)
    try {
      await searchAllClassics(
        q,
        (progress) => {
          if (controller.signal.aborted) return
          setSearched(progress.searched)
          setTotalBooks(progress.total)
          if (progress.results.length > 0) {
            setAllResults((current) => [...current, ...progress.results])
          }
        },
        controller.signal,
      )
    } finally {
      if (!controller.signal.aborted) setSearching(false)
    }
  }

  const openResult = (result: ClassicSearchResult) => {
    rememberBrowseReturn(sourcePath, window.scrollY)
    navigate(`/classics/${encodeURIComponent(result.sourceId)}/${result.sectionId}?q=${encodeURIComponent(q)}`, {
      state: { from: sourcePath, q, scrollY: window.scrollY },
    })
  }

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/classics')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回典籍列表"
          >
            <IconChevronLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-[0.2em] text-ink-faint">CLASSICS SEARCH</p>
            <h1 className="mt-0.5 font-serif text-[18px] font-semibold text-ink">典籍全文查找</h1>
          </div>
        </div>
        <input
          type="search"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="输入任意字词，1 个字也可以"
          autoFocus
          className="mt-3 w-full rounded-xl border border-paper-line bg-paper-light px-3 py-2.5 text-[13px] text-ink outline-none focus:border-cinnabar/40"
        />
        {q.trim() ? (
          <div className="mt-2 space-y-1.5">
            <p className="text-[10px] text-ink-faint">
              {allMode
                ? searching
                  ? `已搜索 ${searched}/${totalBooks} 部，当前找到 ${displayedCount} 处`
                  : `全部 ${totalBooks} 部中找到 ${displayedCount} 处`
                : loadedBook
                  ? `在《${loadedBook.book.book_name}》中找到 ${displayedCount} 处`
                  : '尚未打开过典籍，可从全部 66 部开始搜索'}
            </p>
            {!allMode ? (
              <button
                type="button"
                onClick={() => void startAll()}
                className="rounded-full border border-cinnabar/25 bg-cinnabar-soft/45 px-3 py-1.5 text-[10px] text-cinnabar"
              >
                搜索全部 66 部
              </button>
            ) : null}
          </div>
        ) : null}
      </header>

      <main className="flex-1 px-4 pb-8 pt-3">
        {!q.trim() ? (
          <p className="mt-10 text-center text-[11px] text-ink-faint">
            输入关键词，检索典籍正文。
          </p>
        ) : !allMode && !loadedBook ? (
          <p className="mt-10 text-center text-[11px] text-ink-faint">
            点击上方「搜索全部 66 部」开始检索。
          </p>
        ) : displayed.length === 0 ? (
          <div className="mt-10 text-center">
            <p className="font-serif text-[15px] text-ink">未找到「{q}」</p>
            <p className="mt-1 text-[10px] text-ink-faint">试试更短的关键词</p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {displayed.slice(0, limit).map((result) => (
                <button
                  key={`${result.sourceId}-${result.sectionId}`}
                  type="button"
                  onClick={() => openResult(result)}
                  className="w-full rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3 text-left shadow-card"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 truncate text-[9px] text-ink-faint">
                      {result.bookName} · {result.volumeTitle} · {result.sectionTitle}
                    </p>
                    <span className="shrink-0 rounded-full bg-amber-soft px-1.5 py-0.5 text-[9px] text-amber">
                      {result.count} 处
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-3 font-serif text-[12px] leading-[1.8] text-ink-soft">
                    <MarkedText text={result.snippet} query={q} />
                  </p>
                </button>
              ))}
            </div>
            {displayed.length > limit ? (
              <button
                type="button"
                onClick={() => setLimit((value) => value + 50)}
                className="mt-3 w-full rounded-full border border-paper-line bg-paper px-4 py-2 text-[10px] text-ink-soft"
              >
                加载更多
              </button>
            ) : null}
          </>
        )}
      </main>
    </AppShell>
  )
}
