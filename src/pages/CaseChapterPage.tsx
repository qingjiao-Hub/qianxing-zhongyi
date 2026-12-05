import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { IconChevronLeft, IconSearch } from '../components/Icons'
import { useTrainingData } from '../hooks/useTrainingData'
import { loadCaseDetail } from '../lib/caseData'
import { chapterCases, rememberBrowseReturn, takeBrowseReturn } from '../lib/caseBrowse'
import type { TrainingCase } from '../lib/training'

export function CaseChapterPage() {
  const { book = '', chapter = '' } = useParams()
  const { data, error } = useTrainingData()
  const location = useLocation()
  const navigate = useNavigate()
  const cases = useMemo(
    () => (data ? chapterCases(data.cases, book, chapter) : []),
    [data, book, chapter],
  )
  const [fullCases, setFullCases] = useState<TrainingCase[]>([])
  const [detailLoading, setDetailLoading] = useState(false)
  const sourcePath = location.pathname + location.search

  useEffect(() => {
    setFullCases([])
    if (!data || cases.length === 0) return
    if (cases.every((item) => item.original_text)) {
      setFullCases(cases)
      return
    }
    setDetailLoading(true)
    let active = true
    Promise.all(cases.map((item) => loadCaseDetail(item.case_id)))
      .then((next) => {
        if (active) setFullCases(next)
      })
      .catch(() => {
        if (active) setFullCases(cases)
      })
      .finally(() => {
        if (active) setDetailLoading(false)
      })
    return () => {
      active = false
    }
  }, [data, cases])

  const displayCases = fullCases.length > 0 ? fullCases : cases

  useEffect(() => {
    const y = takeBrowseReturn(sourcePath)
    if (y === null) return
    requestAnimationFrame(() => window.scrollTo(0, y))
  }, [sourcePath])

  const openCase = (caseId: string) => {
    rememberBrowseReturn(sourcePath, window.scrollY)
    navigate(`/cases/browse/case/${encodeURIComponent(caseId)}`, {
      state: { from: sourcePath, scrollY: window.scrollY },
    })
  }

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(`/cases/browse/${encodeURIComponent(book)}`)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回书目"
          >
            <IconChevronLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] text-ink-faint">{book}</p>
            <h1 className="mt-0.5 truncate font-serif text-[18px] font-semibold text-ink">
              {chapter}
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
        <p className="mt-2 text-[10px] text-ink-faint">{cases.length} 条原文</p>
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
        {data && cases.length === 0 ? (
          <p className="mt-10 text-center text-[10px] text-ink-faint">本章没有原文。</p>
        ) : null}
        <div className="mt-2 space-y-2">
          {detailLoading ? <p className="py-6 text-center text-[10px] text-ink-faint">正在载入原文…</p> : null}
          {displayCases.map((item) => (
            <button
              key={item.case_id}
              type="button"
              onClick={() => openCase(item.case_id)}
              className="w-full rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3 text-left shadow-card"
            >
              <p className="line-clamp-3 font-serif text-[12px] leading-[1.8] text-ink-soft">
                {item.original_text.slice(0, 80)}
                {item.original_text.length > 80 ? '…' : ''}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[9px]">
                <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5 text-ink-soft">
                  方：{item.formula || item.formula_primary || '无'}
                </span>
                <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5 text-ink-soft">
                  经：{item.six_channel}
                </span>
                <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5 text-ink-soft">
                  门类：{item.category_l1}
                </span>
              </div>
            </button>
          ))}
        </div>
      </main>
    </AppShell>
  )
}
