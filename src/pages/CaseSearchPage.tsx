import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { MarkedText } from '../components/MarkedText'
import { IconChevronLeft } from '../components/Icons'
import { fullTextToCase, loadFullText, type FullTextCase } from '../lib/caseData'
import {
  rememberBrowseReturn,
  searchCases,
  takeBrowseReturn,
} from '../lib/caseBrowse'

export function CaseSearchPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [draft, setDraft] = useState(q)
  const [limit, setLimit] = useState(50)
  const [fullText, setFullText] = useState<FullTextCase[] | null>(null)
  const [fullTextLoading, setFullTextLoading] = useState(false)
  const [fullTextError, setFullTextError] = useState('')
  const sourcePath = location.pathname + location.search

  useEffect(() => {
    setDraft(q)
  }, [q])

  useEffect(() => {
    setLimit(50)
  }, [q])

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

  useEffect(() => {
    if (!q.trim() || fullText) return
    let active = true
    setFullTextLoading(true)
    setFullTextError('')
    loadFullText()
      .then((next) => {
        if (active) setFullText(next)
      })
      .catch((reason: unknown) => {
        if (active) setFullTextError(reason instanceof Error ? reason.message : '全文库加载失败')
      })
      .finally(() => {
        if (active) setFullTextLoading(false)
      })
    return () => {
      active = false
    }
  }, [q, fullText])

  const search = useMemo(
    () => searchCases((fullText ?? []).map(fullTextToCase), q),
    [fullText, q],
  )

  const openResult = (caseId: string) => {
    rememberBrowseReturn(sourcePath, window.scrollY)
    navigate(`/cases/browse/case/${encodeURIComponent(caseId)}`, {
      state: { from: sourcePath, q, scrollY: window.scrollY },
    })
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
            <p className="text-[9px] tracking-[0.2em] text-ink-faint">FULL TEXT SEARCH</p>
            <h1 className="mt-0.5 font-serif text-[18px] font-semibold text-ink">全文查找</h1>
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
          <p className="mt-2 text-[10px] text-ink-faint">
            {fullTextLoading
              ? '正在载入全文库…'
              : fullTextError
                ? `全文库加载失败：${fullTextError}`
                : `在 ${search.caseCount} 条医案中找到 ${search.matchCount} 处`}
          </p>
        ) : null}
      </header>

      <main className="flex-1 px-4 pb-8 pt-3">
        {!q.trim() ? (
          <p className="mt-10 text-center text-[11px] text-ink-faint">
            输入关键词，检索全部医案原文。
          </p>
        ) : fullTextLoading && !fullText ? (
          <p className="mt-10 text-center text-[11px] text-ink-faint">正在载入全文库…</p>
        ) : fullTextError && !fullText ? (
          <p className="mt-10 text-center text-[11px] text-cinnabar">{fullTextError}</p>
        ) : search.results.length === 0 ? (
          <div className="mt-10 text-center">
            <p className="font-serif text-[15px] text-ink">未找到「{q}」</p>
            <p className="mt-1 text-[10px] text-ink-faint">试试更短的关键词</p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {search.results.slice(0, limit).map((result) => (
                <button
                  key={result.item.case_id}
                  type="button"
                  onClick={() => openResult(result.item.case_id)}
                  className="w-full rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3 text-left shadow-card"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 truncate text-[9px] text-ink-faint">
                      {result.item.source_book} · {result.item.source_volume} · {result.item.source_chapter}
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
            {search.results.length > limit ? (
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
