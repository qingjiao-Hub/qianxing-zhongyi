import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { MarkdownText } from '../components/MarkdownText'
import { TrainingDataFallbackNotice } from '../components/TrainingUI'
import {
  IconArrowRight,
  IconBook,
  IconChevronLeft,
  IconSparkle,
} from '../components/Icons'
import { useTrainingData } from '../hooks/useTrainingData'
import {
  buildCaseMentorPrompt,
  CASE_MENTOR_SYSTEM_PROMPT,
  effectiveFormulaSource,
  trainingMaskedView,
} from '../lib/caseTraining'
import { AI_DISABLED_NOTICE, AI_ENABLED } from '../lib/compliance'
import { streamTutorChat } from '../lib/tutorApi'
import { loadCaseDetail } from '../lib/caseData'
import type { TrainingCase } from '../lib/training'

type CaseMode = 'read' | 'train'

function SymptomsCard({ item }: { item: TrainingCase }) {
  const masked = trainingMaskedView(item)
  return (
    <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
      <p className="text-[9px] tracking-[0.18em] text-ink-faint">第 1 步 · 题面</p>
      <h2 className="mt-1 font-serif text-[16px] font-semibold text-ink">
        {item.source_book} · {item.category_l1 || item.source_chapter}
      </h2>
      {masked.masked ? null : (
        <p className="mt-2 rounded-lg border border-amber/25 bg-amber-soft/55 px-2.5 py-1.5 text-[10px] text-amber">
          本题未完成剥题，可能含答案，慎练
        </p>
      )}
      <p className="mt-3 whitespace-pre-wrap font-serif text-[13px] leading-[1.9] text-ink-soft">
        {masked.text}
      </p>
    </section>
  )
}

function OriginalCase({ item, label = '原案原文' }: { item: TrainingCase; label?: string }) {
  return (
    <section className="rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/30 px-4 py-4 shadow-card">
      <p className="text-[9px] tracking-[0.22em] text-cinnabar">{label}</p>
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
          <dd className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">{item.outcome || '原文未载'}</dd>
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
  const [params, setParams] = useSearchParams()
  const [answer, setAnswer] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [feedbackError, setFeedbackError] = useState('')
  const [loading, setLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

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
  const mode: CaseMode = params.get('mode') === 'train' ? 'train' : 'read'
  const canTrain = item?.trainable !== false

  useEffect(() => {
    abortRef.current?.abort()
    setAnswer('')
    setSubmitted(false)
    setFeedback('')
    setFeedbackError('')
    setLoading(false)
  }, [caseId, mode])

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

  useEffect(
    () => () => {
      abortRef.current?.abort()
    },
    [],
  )

  const switchMode = (next: CaseMode) => {
    const updated = new URLSearchParams(params)
    if (next === 'read') updated.set('mode', 'read')
    else updated.set('mode', 'train')
    setParams(updated, { replace: true })
  }

  const submit = async () => {
    if (!item || !answer.trim() || loading) return
    setSubmitted(true)
    setFeedback('')
    setFeedbackError('')
    if (!AI_ENABLED) return
    setLoading(true)
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    let text = ''
    try {
      await streamTutorChat({
        messages: [
          {
            role: 'user',
            content: buildCaseMentorPrompt(item, answer, effectiveFormulaSource(item)),
          },
        ],
        systemPrompt: CASE_MENTOR_SYSTEM_PROMPT,
        signal: controller.signal,
        onDelta: (delta) => {
          text += delta
          setFeedback(text)
        },
      })
      if (!text) setFeedback('导师没有返回内容，请再试一次。')
    } catch (reason) {
      if (controller.signal.aborted) return
      setFeedbackError(reason instanceof Error ? reason.message : '导师点评失败，请稍后再试。')
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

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

  if (mode === 'train' && !canTrain) {
    const updated = new URLSearchParams(params)
    updated.set('mode', 'read')
    return <Navigate to={`/train/case/${encodeURIComponent(caseId)}?${updated.toString()}`} replace />
  }

  const waiting = !detailItem && !detailError

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <Link
            to={mode === 'train' ? '/train?mode=train' : '/train'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回医案列表"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1 text-center">
            <p className="font-serif text-[16px] font-semibold text-ink">医案学习</p>
            <p className="mt-0.5 text-[9px] text-ink-faint">
              {mode === 'read' ? '阅读完整原文' : '先当医师，再看原案'}
            </p>
          </div>
          <div className="flex shrink-0 rounded-full bg-paper-deep/60 p-0.5">
            {canTrain ? (
              (['read', 'train'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => switchMode(value)}
                  className={
                    mode === value
                      ? 'rounded-full bg-cinnabar px-2.5 py-1 text-[9px] text-paper-light'
                      : 'rounded-full px-2.5 py-1 text-[9px] text-ink-faint'
                  }
                >
                  {value === 'read' ? '阅读' : '练习'}
                </button>
              ))
            ) : (
              <span className="px-2.5 py-1 text-[9px] text-ink-faint">仅阅读</span>
            )}
          </div>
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
                本案原文含多次诊次，阅读模式可看完整记录。
              </p>
            ) : null}

            {mode === 'read' ? (
              <>
                <OriginalCase item={item} label="原案原文" />
                {canTrain ? (
                  <button
                    type="button"
                    onClick={() => switchMode('train')}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full bg-cinnabar px-4 py-2.5 text-[11px] font-medium text-paper-light"
                  >
                    <IconSparkle className="h-3.5 w-3.5" />
                    练习这一案
                  </button>
                ) : null}
              </>
            ) : !submitted ? (
              <>
                <SymptomsCard item={item} />
                <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
                  <div className="flex items-center gap-2">
                    <IconBook className="h-4 w-4 text-cinnabar" />
                    <h2 className="font-serif text-[15px] font-semibold text-ink">你来当医师</h2>
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">
                    根据上面的症状，写下你的诊断、病机、治法、处方用药和思路。提交后才会看到作者原案。
                  </p>
                  {!AI_ENABLED ? (
                    <p className="mt-2 rounded-xl border border-paper-line/70 bg-paper px-3 py-2 text-[10px] leading-relaxed text-ink-faint">
                      {AI_DISABLED_NOTICE}
                    </p>
                  ) : null}
                  <textarea
                    value={answer}
                    onChange={(event) => setAnswer(event.target.value)}
                    rows={8}
                    placeholder={'我的诊断：……\n病机：……\n治法：……\n处方用药：……\n思路：……'}
                    className="mt-3 w-full resize-y rounded-xl border border-paper-line bg-paper px-3 py-2.5 text-[12px] leading-relaxed text-ink outline-none focus:border-cinnabar/40"
                  />
                  <button
                    type="button"
                    onClick={() => void submit()}
                    disabled={!answer.trim() || loading}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-cinnabar px-4 py-2.5 text-[12px] font-medium text-paper-light disabled:opacity-35"
                  >
                    {AI_ENABLED ? '提交给导师' : '对照原案答案'}
                    <IconArrowRight className="h-3.5 w-3.5" />
                  </button>
                </section>
              </>
            ) : (
              <>
                <OriginalCase item={item} label="原案答案" />
                {AI_ENABLED ? (
                  <section className="rounded-2xl border border-jade/20 bg-jade-soft/35 px-4 py-4 shadow-card">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-serif text-[15px] font-semibold text-ink">导师点评</h2>
                      <span className="text-[9px] text-ink-faint">临床带教</span>
                    </div>
                    {feedback ? (
                      <div className="mt-2 text-[11px] leading-relaxed text-ink-soft">
                        <MarkdownText text={feedback} />
                        {loading ? (
                          <span className="ml-0.5 inline-block h-3 w-1 animate-pulse bg-cinnabar align-middle" />
                        ) : null}
                      </div>
                    ) : loading ? (
                      <p className="mt-2 text-[10px] text-ink-faint">导师正在看你的答案…</p>
                    ) : null}
                    {feedbackError ? (
                      <p className="mt-2 text-[10px] leading-relaxed text-cinnabar">{feedbackError}</p>
                    ) : null}
                  </section>
                ) : (
                  <p className="rounded-2xl border border-paper-line/70 bg-paper px-3 py-2 text-[10px] leading-relaxed text-ink-faint">
                    已对照原案答案。可切换到「阅读」查看完整原文；想继续查资料，请自行查阅《伤寒论》原文、教材或权威资料。
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false)
                    setAnswer('')
                    setFeedback('')
                    setFeedbackError('')
                  }}
                  className="flex w-full items-center justify-center rounded-full border border-paper-line bg-paper-light px-4 py-2 text-[10px] text-ink-soft"
                >
                  再练一次
                </button>
              </>
            )}

            {queue.length > 1 ? (
              <p className="text-center text-[9px] text-ink-faint">
                第 {currentIndex + 1}/{queue.length} 案
              </p>
            ) : null}
            <div className="flex gap-2">
              {previousId ? (
                <Link
                  to={`/train/case/${encodeURIComponent(previousId)}?mode=${mode}`}
                  state={{ queue, index: currentIndex - 1 }}
                  className="flex flex-1 items-center justify-center rounded-full border border-paper-line bg-paper px-3 py-2 text-[10px] text-ink-soft"
                >
                  上一案
                </Link>
              ) : null}
              {nextId ? (
                <Link
                  to={`/train/case/${encodeURIComponent(nextId)}?mode=${mode}`}
                  state={{ queue, index: currentIndex + 1 }}
                  className="flex flex-1 items-center justify-center rounded-full bg-cinnabar px-3 py-2 text-[10px] font-medium text-paper-light"
                >
                  下一案
                </Link>
              ) : null}
            </div>
            <Link
              to={mode === 'train' ? '/train?mode=train' : '/train'}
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
