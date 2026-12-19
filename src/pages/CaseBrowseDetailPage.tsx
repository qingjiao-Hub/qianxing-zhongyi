import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { IconChevronLeft, IconSearch, IconSparkle } from '../components/Icons'
import { useTrainingData } from '../hooks/useTrainingData'
import { loadCaseDetail } from '../lib/caseData'
import { findHits, highlightParts } from '../lib/caseBrowse'
import type { TrainingCase } from '../lib/training'

interface DetailState {
  from?: string
  q?: string
  scrollY?: number
}

export function CaseBrowseDetailPage() {
  const { caseId = '' } = useParams()
  const { data, error } = useTrainingData()
  const location = useLocation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [current, setCurrent] = useState(0)
  const markRefs = useRef<Array<HTMLElement | null>>([])
  const state = (location.state ?? {}) as DetailState
  const item = useMemo(
    () => (data?.cases ?? []).find((candidate) => candidate.case_id === caseId),
    [data, caseId],
  )
  const [detailItem, setDetailItem] = useState<TrainingCase | null>(null)
  const [detailError, setDetailError] = useState('')
  const loadedItem = detailItem?.case_id === caseId ? detailItem : null
  const query = state.q ?? params.get('q') ?? ''
  const hits = useMemo(
    () => (loadedItem && query ? findHits(loadedItem.original_text, query) : []),
    [loadedItem, query],
  )

  useEffect(() => {
    setDetailItem(null)
    setDetailError('')
    if (!item) {
      return
    }
    if (item.original_text) {
      setDetailItem(item)
      return
    }
    let active = true
    loadCaseDetail(caseId)
      .then((next) => {
        if (active) setDetailItem(next)
      })
      .catch((reason: unknown) => {
        if (active) setDetailError(reason instanceof Error ? reason.message : '原文加载失败')
      })
      .finally(() => {
      })
    return () => {
      active = false
    }
  }, [item, caseId])

  useEffect(() => {
    setCurrent(0)
  }, [caseId, query])

  useEffect(() => {
    if (hits.length === 0) return
    const index = Math.min(current, hits.length - 1)
    const node = markRefs.current[index]
    if (node) node.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [current, hits.length])

  if (error) {
    return (
      <AppShell showNav={false}>
        <p className="m-4 rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3 text-[11px] text-ink-soft">
          原文加载失败：{error}
        </p>
      </AppShell>
    )
  }

  if (!data || !item) {
    return (
      <AppShell showNav={false}>
        <p className="m-10 text-center text-[10px] text-ink-faint">
          {data ? '没有找到这条原文' : '正在载入原文…'}
        </p>
      </AppShell>
    )
  }

  if (detailError) {
    return (
      <AppShell showNav={false}>
        <p className="m-4 rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3 text-[11px] text-ink-soft">
          原文加载失败：{detailError}
        </p>
      </AppShell>
    )
  }

  if (!loadedItem) {
    return (
      <AppShell showNav={false}>
        <div className="px-4 pt-4">
          <p className="text-[10px] text-ink-faint">正在载入原文…</p>
          <div className="mt-3 h-40 animate-pulse rounded-2xl bg-paper-deep/30" />
        </div>
      </AppShell>
    )
  }

  const caseItem = loadedItem

  const back = () => {
    if (state.from) {
      navigate(state.from)
      return
    }
    navigate(
      `/cases/browse/${encodeURIComponent(caseItem.source_book)}/${encodeURIComponent(
        caseItem.source_chapter.trim() || '未分章',
      )}`,
    )
  }

  const searchTag = (value: string) => {
    if (!value.trim()) return
    navigate(`/cases/search?q=${encodeURIComponent(value.trim())}`)
  }

  let hitIndex = 0
  const parts = highlightParts(caseItem.original_text, query)

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={back}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回来源"
          >
            <IconChevronLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[9px] text-ink-faint">
              {caseItem.source_book} · {caseItem.source_volume}
            </p>
            <h1 className="mt-0.5 truncate font-serif text-[17px] font-semibold text-ink">
              {caseItem.source_chapter}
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
        {hits.length > 0 ? (
          <div className="mt-2 flex items-center justify-between rounded-xl bg-amber-soft/50 px-3 py-1.5 text-[10px] text-amber">
            <span>
              第 {Math.min(current + 1, hits.length)}/{hits.length} 处
            </span>
            {hits.length > 1 ? (
              <span className="flex gap-1">
                <button
                  type="button"
                  aria-label="上一处命中"
                  disabled={current <= 0}
                  onClick={() => setCurrent((value) => Math.max(0, value - 1))}
                  className="rounded-full bg-paper-light px-2 py-0.5 disabled:opacity-35"
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label="下一处命中"
                  disabled={current >= hits.length - 1}
                  onClick={() => setCurrent((value) => Math.min(hits.length - 1, value + 1))}
                  className="rounded-full bg-paper-light px-2 py-0.5 disabled:opacity-35"
                >
                  ↓
                </button>
              </span>
            ) : null}
          </div>
        ) : null}
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-3">
        <article className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
          <p className="whitespace-pre-wrap font-serif text-[13px] leading-[1.9] text-ink">
            {parts.map((part, partIndex) => {
              if (!part.mark) return <span key={`text-${partIndex}`}>{part.text}</span>
              const index = hitIndex
              hitIndex += 1
              return (
                <mark
                  key={`mark-${index}`}
                  ref={(node) => {
                    markRefs.current[index] = node
                  }}
                  className="rounded-sm bg-amber-soft px-0.5 text-ink"
                >
                  {part.text}
                </mark>
              )
            })}
          </p>
        </article>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {[
            { label: '方', value: caseItem.formula || caseItem.formula_primary },
            { label: '六经', value: caseItem.six_channel },
            { label: '门类', value: caseItem.category_l1 },
            { label: '病机', value: caseItem.pattern },
          ].map((tag) =>
            tag.value ? (
              <button
                key={tag.label}
                type="button"
                onClick={() => searchTag(tag.value)}
                className="rounded-full border border-paper-line bg-paper px-2.5 py-1 text-[9px] text-ink-soft"
              >
                {tag.label}：{tag.value}
              </button>
            ) : null,
          )}
        </div>

        {caseItem.trainable !== false ? (
          <Link
            to={`/train/case/${encodeURIComponent(caseItem.case_id)}?mode=train`}
            className="mt-4 flex items-center justify-center gap-1.5 rounded-full bg-cinnabar px-4 py-2.5 text-[11px] font-medium text-paper-light"
          >
            <IconSparkle className="h-3.5 w-3.5" />
            练习这一案
          </Link>
        ) : null}
      </main>
    </AppShell>
  )
}
