import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { MarkdownText } from '../components/MarkdownText'
import { TrainingDataFallbackNotice } from '../components/TrainingUI'
import { IconArrowRight, IconBook, IconChevronLeft, IconSparkle } from '../components/Icons'
import { useTrainingData } from '../hooks/useTrainingData'
import {
  buildCaseMentorPrompt,
  caseSymptoms,
  CASE_MENTOR_SYSTEM_PROMPT,
  effectiveFormulaSource,
  hasPrimaryFormula,
} from '../lib/caseTraining'
import { blindTrainingText, stepOneView, type FormulaLexicon } from '../lib/training'
import { streamTutorChat } from '../lib/tutorApi'
import type { TrainingCase } from '../lib/training'

function CaseMeta({ item }: { item: TrainingCase }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[9px] text-ink-faint">
      <span>{item.source_book} · {item.source_chapter}</span>
      <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5 text-ink-soft">
        {item.six_channel}
      </span>
      {item.confidence === 'B' ? (
        <span className="rounded-full bg-amber-soft px-1.5 py-0.5 text-amber">B 级样本</span>
      ) : null}
      {item.low_info ? (
        <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5">信息较少</span>
      ) : null}
    </div>
  )
}

function SymptomsCard({
  item,
  lexicon,
  blind,
}: {
  item: TrainingCase
  lexicon: FormulaLexicon | null
  blind: boolean
}) {
  const symptoms = caseSymptoms(item)
  const safe = blind ? stepOneView(item, lexicon) : null
  const chief = safe?.chief ?? symptoms.chief
  const symptomText = safe?.symptoms ?? symptoms.symptoms
  const pulse = safe?.pulse ?? symptoms.pulse
  const fourText =
    blind && symptoms.multiVisit
      ? '本案含多次诊次，四诊原文从略，只保留初诊经过。'
      : symptoms.four
  const pulseText = blind && symptoms.multiVisit ? '原文从略' : pulse
  const visitText = blind
    ? blindTrainingText(symptoms.visitText, lexicon).replaceAll(item.pattern, '〔略〕')
    : symptoms.visitText
  const [showLater, setShowLater] = useState(false)

  useEffect(() => {
    setShowLater(false)
  }, [item.case_id])

  return (
    <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
      {blind && symptoms.multiVisit ? (
        <div className="mb-3 rounded-xl border border-amber/25 bg-amber-soft/55 px-3 py-2">
          <p className="text-[10px] leading-relaxed text-amber">
            本案原文含多次诊次，此处只给初诊
          </p>
          {symptoms.laterVisits.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowLater((value) => !value)}
              className="mt-1 text-[9px] text-cinnabar"
            >
              {showLater ? '收起后续诊次' : '查看后续诊次'}
            </button>
          ) : null}
          {showLater ? (
            <div className="mt-2 space-y-1.5 border-t border-amber/20 pt-2 text-[10px] leading-relaxed text-ink-soft">
              {symptoms.laterVisits.map((text, index) => (
                <p key={`${item.case_id}-later-${index}`}>
                  <span className="font-medium text-ink">
                    {['二诊', '三诊', '四诊', '五诊'][index] ?? `第${index + 2}诊`}：
                  </span>
                  {blind ? blindTrainingText(text, lexicon) : text}
                </p>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[9px] tracking-[0.22em] text-ink-faint">病人来诊</p>
          <h2 className="mt-1 font-serif text-[17px] leading-relaxed text-ink">{chief}</h2>
        </div>
        <CaseMeta item={item} />
      </div>
      <div className="mt-3 whitespace-pre-wrap rounded-xl bg-paper px-3 py-2.5 text-[11px] leading-relaxed text-ink-soft">
        {fourText}
      </div>
      <div className="mt-2 rounded-xl bg-paper px-3 py-2">
        <p className="text-[9px] text-cinnabar">初诊经过</p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
          {visitText || '原文未载'}
        </p>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl bg-paper px-3 py-2">
          <p className="text-[9px] text-cinnabar">症状描述</p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
            {symptomText || '原文未载'}
          </p>
        </div>
        <div className="rounded-xl bg-paper px-3 py-2">
          <p className="text-[9px] text-cinnabar">脉象</p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
            {pulseText || '原文未载'}
          </p>
        </div>
      </div>
    </section>
  )
}

function OriginalCase({ item }: { item: TrainingCase }) {
  return (
    <section className="rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/30 px-4 py-4 shadow-card">
      <p className="text-[9px] tracking-[0.22em] text-cinnabar">原案答案</p>
      <dl className="mt-2 space-y-2">
        <div>
          <dt className="text-[9px] text-ink-faint">作者辨证</dt>
          <dd className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">{item.pattern}</dd>
        </div>
        <div>
          <dt className="text-[9px] text-ink-faint">处方用药</dt>
          <dd className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
            {hasPrimaryFormula(item) ? item.formula || item.formula_primary : '原案未出方'}
          </dd>
        </div>
        <div>
          <dt className="text-[9px] text-ink-faint">结局</dt>
          <dd className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
            {item.outcome || '原文未载'}
          </dd>
        </div>
      </dl>
      <div className="mt-3 border-t border-cinnabar/15 pt-3">
        <p className="text-[9px] text-ink-faint">原文</p>
        <p className="mt-1 font-serif text-[12px] leading-[1.9] text-ink-soft">
          {item.original_text || item.symptoms_text}
        </p>
        {(item.later_visits ?? []).map((text, index) => (
          <div key={`${item.case_id}-read-later-${index}`} className="mt-3 border-t border-paper-line/50 pt-2">
            <p className="text-[10px] font-medium text-cinnabar">
              {['二诊', '三诊', '四诊', '五诊'][index] ?? `第${index + 2}诊`}
            </p>
            <p className="mt-1 font-serif text-[12px] leading-[1.9] text-ink-soft">{text}</p>
          </div>
        ))}
      </div>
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
  const [params, setParams] = useSearchParams()
  const [answer, setAnswer] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [feedbackError, setFeedbackError] = useState('')
  const [loading, setLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const item = useMemo(
    () => (data?.cases ?? []).find((candidate) => candidate.case_id === caseId),
    [data, caseId],
  )
  const mode = params.get('mode') === 'read' ? 'read' : 'train'

  useEffect(() => {
    abortRef.current?.abort()
    setAnswer('')
    setSubmitted(false)
    setFeedback('')
    setFeedbackError('')
    setLoading(false)
  }, [caseId, mode])

  const switchMode = (next: 'read' | 'train') => {
    const updated = new URLSearchParams(params)
    if (next === 'train') updated.delete('mode')
    else updated.set('mode', 'read')
    setParams(updated, { replace: true })
  }

  const submit = async () => {
    if (!item || !answer.trim() || loading) return
    setSubmitted(true)
    setLoading(true)
    setFeedback('')
    setFeedbackError('')
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    let text = ''
    try {
      await streamTutorChat({
        messages: [{ role: 'user', content: buildCaseMentorPrompt(item, answer, effectiveFormulaSource(item)) }],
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
        <p className="m-10 text-center text-[10px] text-ink-faint">正在载入医案…</p>
      </AppShell>
    )
  }

  if (!item) {
    return (
      <AppShell showNav={false}>
        <p className="m-10 text-center text-[11px] text-ink">没有找到这则医案</p>
        <Link to="/train" className="block text-center text-[11px] text-cinnabar">返回医案学习</Link>
      </AppShell>
    )
  }

  if (item.multi_visit === true) {
    return <Navigate to={`/train/research/${encodeURIComponent(item.case_id)}`} replace />
  }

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
            <p className="mt-0.5 text-[9px] text-ink-faint">
              {mode === 'read' ? '阅读完整医案' : '先当医师，再看原案'}
            </p>
          </div>
          <div className="flex shrink-0 rounded-full bg-paper-deep/60 p-0.5">
            {(['read', 'train'] as const).map((value) => (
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
                {value === 'read' ? '阅读' : '训练'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-3">
        <TrainingDataFallbackNotice data={data} />
        <div className="space-y-3">
          <SymptomsCard item={item} lexicon={data.lexicon} blind={mode === 'train'} />

          {mode === 'read' ? (
            <>
              <OriginalCase item={item} />
              <button
                type="button"
                onClick={() => switchMode('train')}
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-cinnabar px-4 py-2.5 text-[11px] font-medium text-paper-light"
              >
                <IconSparkle className="h-3.5 w-3.5" />
                训练这一案
              </button>
            </>
          ) : !submitted ? (
            <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
              <div className="flex items-center gap-2">
                <IconBook className="h-4 w-4 text-cinnabar" />
                <h2 className="font-serif text-[15px] font-semibold text-ink">你来当医师</h2>
              </div>
              <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">
                根据上面的症状，写下你的诊断、病机、治法、处方用药和思路。提交后才会看到作者原案。
              </p>
              <textarea
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                rows={8}
                placeholder="我的诊断：……&#10;病机：……&#10;治法：……&#10;处方用药：……&#10;思路：……"
                className="mt-3 w-full resize-y rounded-xl border border-paper-line bg-paper px-3 py-2.5 text-[12px] leading-relaxed text-ink outline-none focus:border-cinnabar/40"
              />
              <button
                type="button"
                onClick={() => void submit()}
                disabled={!answer.trim()}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-cinnabar px-4 py-2.5 text-[12px] font-medium text-paper-light disabled:opacity-35"
              >
                提交给导师
                <IconArrowRight className="h-3.5 w-3.5" />
              </button>
            </section>
          ) : (
            <>
              <OriginalCase item={item} />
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
                  <p className="mt-2 text-[10px] text-cinnabar">{feedbackError}</p>
                ) : null}
              </section>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false)
                    setFeedback('')
                    setFeedbackError('')
                  }}
                  className="flex-1 rounded-full border border-paper-line bg-paper px-3 py-2 text-[10px] text-ink-soft"
                >
                  重新作答
                </button>
                <Link
                  to="/train"
                  className="flex flex-1 items-center justify-center rounded-full bg-cinnabar px-3 py-2 text-[10px] text-paper-light"
                >
                  返回医案列表
                </Link>
              </div>
            </>
          )}
        </div>
      </main>
    </AppShell>
  )
}
