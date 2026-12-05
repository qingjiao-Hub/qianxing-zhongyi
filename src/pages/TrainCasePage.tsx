import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { TrainingDataFallbackNotice } from '../components/TrainingUI'
import { IconChevronLeft } from '../components/Icons'
import { useTrainingData } from '../hooks/useTrainingData'
import { loadCaseDetail } from '../lib/caseData'
import type { TrainingCase } from '../lib/training'

function OriginalCase({ item }: { item: TrainingCase }) {
  return (
    <section className="rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/30 px-4 py-4 shadow-card">
      <p className="text-[9px] tracking-[0.22em] text-cinnabar">原案原文</p>
      <div className="mt-3 border-t border-cinnabar/15 pt-3">
        <p className="whitespace-pre-wrap font-serif text-[13px] leading-[1.9] text-ink">
          {item.original_text || item.symptoms_text}
        </p>
        {(item.later_visits ?? []).map((text, index) => (
          <div key={`${item.case_id}-later-${index}`} className="mt-3 border-t border-paper-line/50 pt-2">
            <p className="text-[10px] font-medium text-cinnabar">
              {['二诊', '三诊', '四诊', '五诊'][index] ?? `第${index + 2}诊`}
            </p>
            <p className="mt-1 font-serif text-[12px] leading-[1.9] text-ink-soft">{text}</p>
          </div>
        ))}
      </div>
      <dl className="mt-3 space-y-2 border-t border-cinnabar/15 pt-3">
        <div>
          <dt className="text-[9px] text-ink-faint">作者辨证</dt>
          <dd className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">{item.pattern}</dd>
        </div>
        <div>
          <dt className="text-[9px] text-ink-faint">处方用药</dt>
          <dd className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
            {item.formula || item.formula_primary || '原案未出方'}
          </dd>
        </div>
        <div>
          <dt className="text-[9px] text-ink-faint">结局</dt>
          <dd className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
            {item.outcome || '原文未载'}
          </dd>
        </div>
      </dl>
      {item.pitfall ? (
        <p className="mt-2 rounded-xl bg-amber-soft/50 px-3 py-2 text-[10px] leading-relaxed text-amber">
          原案提示：{item.pitfall}
        </p>
      ) : null}
    </section>
  )
}

export function TrainCasePage() {
  const { caseId = '' } = useParams()
  const { data, error } = useTrainingData()
  const location = useLocation()
  const [params] = useSearchParams()
  const baseItem = useMemo(
    () => (data?.cases ?? []).find((candidate) => candidate.case_id === caseId),
    [data, caseId],
  )
  const [detailItem, setDetailItem] = useState<TrainingCase | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const item = detailItem?.case_id === caseId ? detailItem : baseItem
  const state = (location.state ?? {}) as { queue?: unknown; index?: number }
  const queryQueue = (params.get('queue') ?? '').split(',').filter(Boolean)
  const stateQueue = Array.isArray(state.queue)
    ? state.queue.filter((value): value is string => typeof value === 'string')
    : []
  const queue = stateQueue.length > 0 ? stateQueue : queryQueue
  const queueIndex = queue.indexOf(caseId)
  const currentIndex = queueIndex >= 0 ? queueIndex : state.index ?? 0
  const previousId = currentIndex > 0 ? queue[currentIndex - 1] : null
  const nextId = currentIndex >= 0 && currentIndex < queue.length - 1 ? queue[currentIndex + 1] : null

  useEffect(() => {
    setDetailItem(null)
    setDetailError('')
    if (!baseItem) {
      setDetailLoading(false)
      return
    }
    if (baseItem.original_text) {
      setDetailItem(baseItem)
      setDetailLoading(false)
      return
    }
    setDetailLoading(true)
    let active = true
    loadCaseDetail(caseId)
      .then((next) => {
        if (active) setDetailItem(next)
      })
      .catch((reason: unknown) => {
        if (active) setDetailError(reason instanceof Error ? reason.message : '原文加载失败')
      })
      .finally(() => {
        if (active) setDetailLoading(false)
      })
    return () => {
      active = false
    }
  }, [baseItem, caseId])

  if (error) {
    return (
      <AppShell showNav={false}>
        <p className="m-4 rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3 text-[11px] text-ink-soft">
          医案加载失败：{error}
        </p>
      </AppShell>
    )
  }

  if (!data) {
    return (
      <AppShell showNav={false}>
        <p className="m-10 text-center text-[10px] text-ink-faint">索引加载中…</p>
      </AppShell>
    )
  }

  if (!baseItem) {
    return (
      <AppShell showNav={false}>
        <p className="m-10 text-center text-[11px] text-ink">没有找到这则医案</p>
        <Link to="/train" className="block text-center text-[11px] text-cinnabar">返回医案学习</Link>
      </AppShell>
    )
  }

  const waiting = !detailItem && !detailError
  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <Link
            to="/train"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回医案列表"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1 text-center">
            <p className="font-serif text-[16px] font-semibold text-ink">医案学习</p>
            <p className="mt-0.5 text-[9px] text-ink-faint">阅读完整原文</p>
          </div>
          <span className="shrink-0 rounded-full bg-jade-soft px-2 py-1 text-[9px] text-jade">
            原文
          </span>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-3">
        <TrainingDataFallbackNotice data={data} />
        {detailLoading || waiting ? (
          <div className="mt-4 space-y-2">
            <p className="px-1 text-[10px] text-ink-faint">正在载入原文…</p>
            <div className="h-24 animate-pulse rounded-2xl bg-paper-deep/35" />
            <div className="h-32 animate-pulse rounded-2xl bg-paper-deep/25" />
          </div>
        ) : detailError ? (
          <p className="mt-4 rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3 text-[11px] text-ink-soft">
            原文加载失败：{detailError}
          </p>
        ) : item ? (
          <div className="space-y-3">
            <p className="text-[9px] text-ink-faint">
              {item.source_book} · {item.source_volume} · {item.source_chapter}
            </p>
            {item.multi_visit ? (
              <p className="rounded-xl border border-jade/20 bg-jade-soft/30 px-3 py-2 text-[10px] text-jade">
                本案原文含多次诊次。
              </p>
            ) : null}
            <OriginalCase item={item} />
            {queue.length > 1 ? (
              <p className="text-center text-[9px] text-ink-faint">
                第 {currentIndex + 1}/{queue.length} 案
              </p>
            ) : null}
            <div className="flex gap-2">
              {previousId ? (
                <Link
                  to={`/train/case/${encodeURIComponent(previousId)}?mode=read`}
                  state={{ queue, index: currentIndex - 1 }}
                  className="flex flex-1 items-center justify-center rounded-full border border-paper-line bg-paper px-3 py-2 text-[10px] text-ink-soft"
                >
                  上一案
                </Link>
              ) : null}
              {nextId ? (
                <Link
                  to={`/train/case/${encodeURIComponent(nextId)}?mode=read`}
                  state={{ queue, index: currentIndex + 1 }}
                  className="flex flex-1 items-center justify-center rounded-full bg-cinnabar px-3 py-2 text-[10px] font-medium text-paper-light"
                >
                  下一案
                </Link>
              ) : null}
            </div>
            <Link
              to="/train"
              className="flex w-full items-center justify-center rounded-full border border-paper-line bg-paper-light px-4 py-2 text-[10px] text-ink-soft"
            >
              返回医案列表
            </Link>
          </div>
        ) : null}
      </main>
    </AppShell>
  )
}
