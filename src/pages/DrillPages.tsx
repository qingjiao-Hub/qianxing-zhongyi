import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { IconChevronLeft, IconRotate, IconSparkle } from '../components/Icons'
import { useTrainingData } from '../hooks/useTrainingData'
import { loadFormulas, type FormulaRecord } from '../utils/ragMatcher'
import {
  buildSymptomDrills,
  buildPatternDrills,
  classicPatternText,
  symptomClassicSummary,
  type PatternDrill,
  type SymptomDrill,
} from '../lib/drills'
import { AI_DISABLED_NOTICE, AI_ENABLED } from '../lib/compliance'
import { requestDrillJudgement } from '../lib/drillAi'
import { saveDrillRecord } from '../lib/drillRecords'

function JudgementBlock({ raw, streaming = false }: { raw: string; streaming?: boolean }) {
  return (
    <section className="rounded-2xl border border-jade/25 bg-jade-soft/35 px-4 py-4">
      <h2 className="font-serif text-[15px] font-semibold text-ink">判定</h2>
      <div className="mt-2 space-y-1 text-[11px] leading-relaxed text-ink-soft">
        {raw.split(/\r?\n/).filter(Boolean).map((line, index) => (
          <p key={`${index}-${line}`}>{line}</p>
        ))}
        {streaming ? <span className="inline-block animate-pulse text-cinnabar">▍</span> : null}
      </div>
      <p className="mt-2 text-[9px] text-ink-faint">判定由 AI 生成，仅作学习参考；经典答案以题库为准。</p>
    </section>
  )
}

function DrillHeader({
  title,
  subtitle,
  progress,
}: {
  title: string
  subtitle: string
  progress: string
}) {
  return (
    <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
      <div className="flex items-center gap-2">
        <Link
          to="/train"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
          aria-label="返回医案学习"
        >
          <IconChevronLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate font-serif text-[16px] font-semibold text-ink">{title}</p>
          <p className="mt-0.5 truncate text-[9px] text-ink-faint">{subtitle} · {progress}</p>
        </div>
        <IconSparkle className="h-4 w-4 shrink-0 text-amber" />
      </div>
    </header>
  )
}

function Unavailable({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl bg-amber-soft/45 px-3 py-2 text-[10px] leading-relaxed text-amber">
      {children}
    </p>
  )
}

export function OneSymptomPage() {
  const [formulas, setFormulas] = useState<FormulaRecord[]>([])
  const [error, setError] = useState('')
  const [drill, setDrill] = useState<SymptomDrill | null>(null)
  const [answer, setAnswer] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [showAllClassic, setShowAllClassic] = useState(false)
  const [judgement, setJudgement] = useState('')
  const [judgeError, setJudgeError] = useState('')
  const [loading, setLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    let active = true
    loadFormulas()
      .then((items) => {
        if (!active) return
        setFormulas(items)
        const drills = buildSymptomDrills(items)
        setDrill(drills[0] ?? null)
      })
      .catch(() => active && setError('方剂库加载失败，请返回后重试。'))
    return () => {
      active = false
    }
  }, [])

  const drills = useMemo(() => buildSymptomDrills(formulas), [formulas])
  const index = drill ? drills.findIndex((item) => item.id === drill.id) : -1
  const summary = drill ? symptomClassicSummary(drill) : null

  const reset = (next: SymptomDrill | null) => {
    setDrill(next)
    setAnswer('')
    setSubmitted(false)
    setShowAllClassic(false)
    setJudgement('')
    setJudgeError('')
  }

  const submit = async (force = false) => {
    if (!drill) return
    setSubmitted(true)
    setJudgeError('')
    setJudgement('')
    if (!AI_ENABLED) {
      saveDrillRecord({
        mode: 'one-symptom',
        drillId: drill.id,
        question: drill.symptom,
        answer,
        judgement: '',
        viewedAnswer: true,
        at: new Date().toISOString(),
      })
      return
    }
    setLoading(true)
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const value = await requestDrillJudgement('one-symptom', drill, answer, {
        force,
        signal: controller.signal,
        onDelta: (delta) => setJudgement((current) => current + delta),
      })
      setJudgement(value)
      saveDrillRecord({
        mode: 'one-symptom',
        drillId: drill.id,
        question: drill.symptom,
        answer,
        judgement: value,
        viewedAnswer: true,
        at: new Date().toISOString(),
      })
    } catch {
      setJudgeError('判定暂不可用，可重试')
      saveDrillRecord({
        mode: 'one-symptom',
        drillId: drill.id,
        question: drill.symptom,
        answer,
        judgement: '',
        viewedAnswer: true,
        at: new Date().toISOString(),
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppShell showNav={false}>
      <DrillHeader
        title="一症多机"
        subtitle="同一症状，可能涉及哪些病机？"
        progress={drill ? `${index + 1}/${drills.length}` : '载入中'}
      />
      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4">
        {error ? <Unavailable>{error}</Unavailable> : null}
        {!drill && !error ? <p className="mt-10 text-center text-[10px] text-ink-faint">正在载入…</p> : null}
        {drill ? (
          <section className="space-y-3">
            <div className="rounded-2xl border border-ink/10 bg-ink px-4 py-5 text-paper-light shadow-lift">
              <p className="text-[9px] tracking-[0.2em] text-paper-light/50">症状</p>
              <h1 className="mt-1 font-serif text-[28px] font-semibold">{drill.symptom}</h1>
              <p className="mt-2 text-[10px] text-paper-light/55">你觉得可能涉及哪几种病机？</p>
            </div>
            <textarea
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              rows={4}
              placeholder="可写多种病机；也可以留空直接看经典答案。"
              className="w-full resize-none rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3 text-[12px] leading-relaxed text-ink outline-none focus:border-cinnabar/40"
            />
            {!AI_ENABLED ? (
              <p className="rounded-2xl border border-paper-line/70 bg-paper px-3 py-2 text-[10px] leading-relaxed text-ink-faint">
                {AI_DISABLED_NOTICE}
              </p>
            ) : null}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => void submit(false)}
                className="min-h-10 flex-1 rounded-full bg-cinnabar px-4 text-[11px] font-medium text-paper-light disabled:opacity-50"
              >
                {loading ? '判定中…' : AI_ENABLED ? '提交' : '查看经典答案'}
              </button>
              {AI_ENABLED && submitted && (judgement || judgeError) ? (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void submit(true)}
                  className="inline-flex min-h-10 items-center gap-1 rounded-full border border-paper-line bg-paper px-3 text-[10px] text-ink-soft disabled:opacity-50"
                >
                  <IconRotate className="h-3.5 w-3.5" /> {judgeError ? '重试判定' : '重新判定'}
                </button>
              ) : null}
            </div>

            {submitted && summary ? (
              <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4">
                <h2 className="font-serif text-[15px] font-semibold text-ink">经典答案</h2>
                <div className="mt-2 space-y-1.5">
                  {(showAllClassic ? summary.visible.concat(summary.rest) : summary.visible).map((formula) => (
                    <p key={formula.formula_id} className="text-[11px] leading-relaxed text-ink-soft">
                      <span className="font-medium text-ink">{formula.formula_name}</span>
                      <span className="text-ink-faint">：{formula.core_pathogenesis}</span>
                    </p>
                  ))}
                </div>
                {summary.rest.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowAllClassic((value) => !value)}
                    className="mt-2 text-[10px] text-cinnabar"
                  >
                    {showAllClassic ? '收起' : `还有 ${summary.rest.length} 首`}
                  </button>
                ) : null}
              </section>
            ) : null}

            {submitted && judgeError ? <Unavailable>{judgeError}。经典答案仍可查看。</Unavailable> : null}
            {submitted && AI_ENABLED && (judgement || loading) ? <JudgementBlock raw={judgement} streaming={loading} /> : null}
            {submitted ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => reset(drills[(index + 1) % drills.length] ?? null)}
                  className="min-h-10 flex-1 rounded-full border border-paper-line bg-paper text-[11px] text-ink-soft"
                >
                  下一题
                </button>
                <Link to="/train/records" className="inline-flex min-h-10 items-center rounded-full px-3 text-[10px] text-cinnabar">
                  看记录
                </Link>
              </div>
            ) : null}
          </section>
        ) : null}
      </main>
    </AppShell>
  )
}

export function OnePatternPage() {
  const { data, error: dataError } = useTrainingData()
  const [formulas, setFormulas] = useState<FormulaRecord[]>([])
  const [error, setError] = useState('')
  const [drill, setDrill] = useState<PatternDrill | null>(null)
  const [answer, setAnswer] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [judgement, setJudgement] = useState('')
  const [judgeError, setJudgeError] = useState('')
  const [loading, setLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    let active = true
    loadFormulas()
      .then((items) => {
        if (active) setFormulas(items)
      })
      .catch(() => active && setError('方剂库加载失败，请返回后重试。'))
    return () => {
      active = false
    }
  }, [])

  const drills = useMemo(
    () => (data ? buildPatternDrills(data.cases, formulas) : []),
    [data, formulas],
  )
  useEffect(() => {
    if (!drill && drills.length > 0) setDrill(drills[0])
  }, [drill, drills])
  const index = drill ? drills.findIndex((item) => item.id === drill.id) : -1

  const reset = (next: PatternDrill | null) => {
    setDrill(next)
    setAnswer('')
    setSubmitted(false)
    setJudgement('')
    setJudgeError('')
  }

  const submit = async (force = false) => {
    if (!drill) return
    setSubmitted(true)
    setJudgeError('')
    setJudgement('')
    if (!AI_ENABLED) {
      saveDrillRecord({
        mode: 'one-pattern',
        drillId: drill.id,
        question: drill.formula.formula_name,
        answer,
        judgement: '',
        viewedAnswer: true,
        at: new Date().toISOString(),
      })
      return
    }
    setLoading(true)
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const value = await requestDrillJudgement('one-pattern', drill, answer, {
        force,
        signal: controller.signal,
        onDelta: (delta) => setJudgement((current) => current + delta),
      })
      setJudgement(value)
      saveDrillRecord({
        mode: 'one-pattern',
        drillId: drill.id,
        question: drill.formula.formula_name,
        answer,
        judgement: value,
        viewedAnswer: true,
        at: new Date().toISOString(),
      })
    } catch {
      setJudgeError('判定暂不可用，可重试')
      saveDrillRecord({
        mode: 'one-pattern',
        drillId: drill.id,
        question: drill.formula.formula_name,
        answer,
        judgement: '',
        viewedAnswer: true,
        at: new Date().toISOString(),
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppShell showNav={false}>
      <DrillHeader
        title="一机多症"
        subtitle="四个人病名不同，抓的是什么？"
        progress={drill ? `${index + 1}/${drills.length}` : '载入中'}
      />
      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4">
        {error || dataError ? <Unavailable>{error || '医案库加载失败'}</Unavailable> : null}
        {!drill && !error && !dataError ? <p className="mt-10 text-center text-[10px] text-ink-faint">正在载入…</p> : null}
        {drill ? (
          <section className="space-y-3">
            <div className="rounded-2xl border border-ink/10 bg-ink px-4 py-4 text-paper-light">
              <p className="text-[9px] tracking-[0.2em] text-paper-light/50">四案一机</p>
              <h1 className="mt-1 font-serif text-[19px] font-semibold">这四个人，抓的是什么？</h1>
            </div>
            <div className="space-y-2">
              {drill.cases.map((item) => (
                <div key={item.case_id} className="rounded-2xl border border-paper-line/80 bg-paper-light px-3.5 py-3">
                  <p className="line-clamp-2 font-serif text-[13px] leading-relaxed text-ink">{item.chief_complaint}</p>
                  <p className="mt-1 text-[9px] text-ink-faint">{item.source_book} · {item.source_chapter}</p>
                </div>
              ))}
            </div>
            <textarea
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              rows={3}
              placeholder="写出你认为的共同病机。"
              className="w-full resize-none rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3 text-[12px] leading-relaxed text-ink outline-none focus:border-cinnabar/40"
            />
            {!AI_ENABLED ? (
              <p className="rounded-2xl border border-paper-line/70 bg-paper px-3 py-2 text-[10px] leading-relaxed text-ink-faint">
                {AI_DISABLED_NOTICE}
              </p>
            ) : null}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => void submit(false)}
                className="min-h-10 flex-1 rounded-full bg-cinnabar px-4 text-[11px] font-medium text-paper-light disabled:opacity-50"
              >
                {loading ? '判定中…' : AI_ENABLED ? '提交' : '查看答案'}
              </button>
              {AI_ENABLED && submitted && (judgement || judgeError) ? (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void submit(true)}
                  className="inline-flex min-h-10 items-center gap-1 rounded-full border border-paper-line bg-paper px-3 text-[10px] text-ink-soft disabled:opacity-50"
                >
                  <IconRotate className="h-3.5 w-3.5" /> {judgeError ? '重试判定' : '重新判定'}
                </button>
              ) : null}
            </div>

            {submitted ? (
              <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4">
                <h2 className="font-serif text-[15px] font-semibold text-ink">标准答案</h2>
                <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">{classicPatternText(drill)}</p>
                <h3 className="mt-3 text-[10px] font-medium text-ink">各方用例对照</h3>
                <div className="mt-1.5 space-y-1.5">
                  {drill.cases.map((item) => (
                    <p key={item.case_id} className="text-[10px] leading-relaxed text-ink-faint">
                      <span className="text-ink-soft">{item.source_chapter}</span>：{item.pattern}
                    </p>
                  ))}
                </div>
              </section>
            ) : null}

            {submitted && judgeError ? <Unavailable>{judgeError}。标准答案仍可查看。</Unavailable> : null}
            {submitted && AI_ENABLED && (judgement || loading) ? <JudgementBlock raw={judgement} streaming={loading} /> : null}
            {submitted ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => reset(drills[(index + 1) % drills.length] ?? null)}
                  className="min-h-10 flex-1 rounded-full border border-paper-line bg-paper text-[11px] text-ink-soft"
                >
                  下一题
                </button>
                <Link to="/train/records" className="inline-flex min-h-10 items-center rounded-full px-3 text-[10px] text-cinnabar">
                  看记录
                </Link>
              </div>
            ) : null}
          </section>
        ) : null}
      </main>
    </AppShell>
  )
}
