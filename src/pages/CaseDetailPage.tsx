import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconChevronLeft,
  IconRotate,
  IconSparkle,
  IconX,
} from '../components/Icons'
import { AI_DISABLED_NOTICE, AI_ENABLED } from '../lib/compliance'
import { cn } from '../lib/cn'
import {
  CASE_STEP_COUNT,
  loadCaseProgress,
  recordCaseResult,
  saveCaseProgress,
} from '../lib/caseProgress'
import {
  FOUR_DIAGNOSIS_LABELS,
  buildCaseQuiz,
  buildCaseTutorQuestion,
  loadMedicalCases,
  nextCaseId,
  type MedicalCase,
} from '../lib/medicalCases'

function CaseBrief({ item }: { item: MedicalCase }) {
  return (
    <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
      <p className="text-[9px] tracking-[0.22em] text-ink-faint">
        {item.source_book} · {item.source_chapter}
      </p>
      <p className="mt-1.5 font-serif text-[16px] leading-relaxed text-ink">
        {item.chief_complaint}
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-2">
        {FOUR_DIAGNOSIS_LABELS.map(({ key, label }) => {
          const value = item.four_diagnoses[key]?.trim() || '原文未载'
          const missing = value === '原文未载'
          return (
            <div key={key} className="rounded-xl bg-paper px-2.5 py-2">
              <dt className="text-[9px] text-cinnabar">{label}</dt>
              <dd
                className={cn(
                  'mt-0.5 text-[11px] leading-snug',
                  missing ? 'text-ink-faint/70' : 'text-ink-soft',
                )}
              >
                {value}
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}

export function CaseDetailPage() {
  const { caseId } = useParams()
  const navigate = useNavigate()
  const [cases, setCases] = useState<MedicalCase[] | null>(null)
  const [error, setError] = useState('')
  const [stepIndex, setStepIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)

  const item = useMemo(
    () => (cases ?? []).find((candidate) => candidate.case_id === caseId) ?? null,
    [cases, caseId],
  )

  const quiz = useMemo(() => (item && cases ? buildCaseQuiz(item, cases) : []), [item, cases])
  const step = quiz[stepIndex]
  const answered = selected !== null
  const correct = answered && selected === step?.answer

  useEffect(() => {
    let active = true
    setCases(null)
    setError('')
    loadMedicalCases()
      .then((data) => {
        if (active) setCases(data)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setError(reason instanceof Error ? reason.message : '医案库加载失败')
      })
    return () => {
      active = false
    }
  }, [])

  // 换一则医案时重置答题状态。
  useEffect(() => {
    setStepIndex(0)
    setSelected(null)
    setScore(0)
    setFinished(false)
  }, [caseId])

  useEffect(() => {
    if (!finished || !item) return
    const progress = recordCaseResult(loadCaseProgress(), item.case_id, score)
    saveCaseProgress(progress)
  }, [finished, item, score])

  const choose = (option: string) => {
    if (answered) return
    setSelected(option)
    if (option === step?.answer) setScore((value) => value + 1)
  }

  const advance = () => {
    if (!answered) return
    if (stepIndex + 1 < quiz.length) {
      setStepIndex((value) => value + 1)
      setSelected(null)
      return
    }
    setFinished(true)
  }

  const retry = () => {
    setStepIndex(0)
    setSelected(null)
    setScore(0)
    setFinished(false)
  }

  const goTutor = () => {
    if (!item) return
    navigate(`/tutor?q=${encodeURIComponent(buildCaseTutorQuestion(item))}`)
  }

  const nextId = item && cases ? nextCaseId(item, cases) : null

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <Link
            to="/cases"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回医案列表"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1 text-center">
            <p className="font-serif text-[17px] font-semibold tracking-wide text-ink">医案还原</p>
            <p className="mt-0.5 truncate text-[9px] text-ink-faint">
              {finished ? '看原案与出处' : `第 ${stepIndex + 1} 步 / 共 ${quiz.length || CASE_STEP_COUNT} 步`}
            </p>
          </div>
          <button
            type="button"
            onClick={retry}
            disabled={!item || (!answered && !finished)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft transition disabled:opacity-35"
            aria-label="重做本案"
          >
            <IconRotate className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-3">
        {error ? (
          <div className="mt-6 flex items-start gap-2 rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3">
            <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-cinnabar" />
            <p className="text-[11px] leading-relaxed text-ink-soft">{error}</p>
          </div>
        ) : null}

        {!cases && !error ? (
          <div className="mt-16 flex flex-col items-center gap-2 text-ink-faint">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-paper-line border-t-cinnabar" />
            <p className="text-[10px]">正在载入医案…</p>
          </div>
        ) : null}

        {cases && !item ? (
          <div className="mt-10 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-6 text-center">
            <p className="font-serif text-[15px] text-ink">没有找到这则医案</p>
            <Link to="/cases" className="mt-3 inline-block text-[11px] text-cinnabar">
              返回医案列表
            </Link>
          </div>
        ) : null}

        {item ? (
          <div className="space-y-3">
            <CaseBrief item={item} />

            {!finished ? (
              <>
                <div className="flex items-center gap-1.5">
                  {quiz.map((entry, index) => (
                    <div key={entry.id} className="flex flex-1 items-center gap-1.5">
                      <span
                        className={cn(
                          'h-1 flex-1 rounded-full',
                          index < stepIndex
                            ? 'bg-jade/70'
                            : index === stepIndex
                              ? 'bg-cinnabar/70'
                              : 'bg-paper-line',
                        )}
                      />
                    </div>
                  ))}
                </div>

                <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-serif text-[15px] font-semibold text-ink">{step.title}</h2>
                    <span className="shrink-0 text-[9px] text-ink-faint">
                      {stepIndex + 1}/{quiz.length}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-ink-soft">{step.prompt}</p>

                  <div
                    className={cn(
                      'mt-3',
                      step.id === 'six_channel' ? 'grid grid-cols-3 gap-2' : 'space-y-2',
                    )}
                  >
                    {step.options.map((option) => {
                      const isAnswer = answered && option === step.answer
                      const isWrongPick = answered && option === selected && !isAnswer
                      const dimmed = answered && !isAnswer && !isWrongPick
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => choose(option)}
                          disabled={answered}
                          className={cn(
                            'rounded-xl border px-3 py-2.5 text-[12px] leading-relaxed transition',
                            step.id === 'six_channel' ? 'text-center' : 'text-left',
                            !answered && 'border-paper-line/80 bg-paper hover:border-cinnabar/40',
                            isAnswer && 'border-jade bg-jade-soft/60 text-ink',
                            isWrongPick && 'border-cinnabar bg-cinnabar-soft/60 text-ink',
                            dimmed && 'border-paper-line/60 bg-paper/50 text-ink-faint',
                          )}
                        >
                          {option}
                        </button>
                      )
                    })}
                  </div>

                  {answered ? (
                    <div className="mt-3 rounded-xl bg-paper px-3 py-2.5">
                      <p
                        className={cn(
                          'flex items-center gap-1.5 text-[11px] font-medium',
                          correct ? 'text-jade' : 'text-cinnabar',
                        )}
                      >
                        {correct ? (
                          <IconCheck className="h-3.5 w-3.5" />
                        ) : (
                          <IconX className="h-3.5 w-3.5" />
                        )}
                        {correct ? '辨证无误' : `原案为「${step.answer}」`}
                      </p>
                      <p className="mt-1 text-[10px] leading-relaxed text-ink-soft">
                        {step.explanation}
                      </p>
                    </div>
                  ) : null}

                  <button
                    type="button"
                    onClick={advance}
                    disabled={!answered}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-cinnabar px-4 py-2.5 text-[12px] font-medium text-paper-light shadow-seal transition disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    {stepIndex + 1 < quiz.length ? '下一步' : '看原案'}
                    <IconArrowRight className="h-3.5 w-3.5" />
                  </button>
                </section>
              </>
            ) : (
              <>
                <section className="rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/35 px-4 py-4 shadow-card">
                  <p className="text-[9px] tracking-[0.22em] text-cinnabar">
                    {score >= CASE_STEP_COUNT ? '六经辨证' : score >= 2 ? '初具法度' : '再读原文'}
                  </p>
                  <p className="mt-1 font-serif text-[20px] font-semibold text-ink">
                    三步得分 {score}/{CASE_STEP_COUNT}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[
                      { label: '六经', value: item.six_channel },
                      { label: '用方', value: item.formula },
                    ].map((tag) => (
                      <span
                        key={tag.label}
                        className="rounded-full bg-paper-light/80 px-2 py-0.5 text-[9px] text-ink-soft"
                      >
                        {tag.label}：{tag.value}
                      </span>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
                  <h2 className="font-serif text-[15px] font-semibold text-ink">原案原文</h2>
                  <p className="mt-2 font-serif text-[12.5px] leading-[1.9] text-ink-soft">
                    {item.source_excerpt}
                  </p>
                </section>

                <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
                  <dl className="space-y-2.5">
                    {[
                      { label: '原案辨证', value: item.pattern },
                      { label: '原案用方', value: item.formula },
                      { label: '结局', value: item.outcome },
                    ].map((row) => (
                      <div key={row.label}>
                        <dt className="text-[9px] text-cinnabar">{row.label}</dt>
                        <dd className="mt-0.5 text-[11.5px] leading-relaxed text-ink-soft">
                          {row.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>

                <div className="grid gap-2">
                  {AI_ENABLED ? (
                    <button
                      type="button"
                      onClick={goTutor}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-jade/25 bg-jade-soft/50 px-4 py-2.5 text-[12px] font-medium text-jade transition active:scale-[0.99]"
                    >
                      <IconSparkle className="h-3.5 w-3.5" />
                      问 AI 导师：为什么是这一方
                    </button>
                  ) : (
                    <div className="rounded-xl border border-jade/25 bg-jade-soft/40 px-4 py-2.5 text-[11px] leading-relaxed text-ink-soft">
                      <p className="font-medium text-ink">先想一想：为什么是这一方？</p>
                      <p className="mt-0.5 text-ink-faint">{AI_DISABLED_NOTICE}</p>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={retry}
                      className="rounded-xl border border-paper-line/80 bg-paper-light px-4 py-2.5 text-[12px] text-ink-soft transition active:scale-[0.99]"
                    >
                      重做本案
                    </button>
                    <button
                      type="button"
                      onClick={() => nextId && navigate(`/cases/${nextId}`)}
                      disabled={!nextId}
                      className="rounded-xl border border-paper-line/80 bg-paper-light px-4 py-2.5 text-[12px] text-ink-soft transition active:scale-[0.99] disabled:opacity-40"
                    >
                      下一则
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        ) : null}
      </main>
    </AppShell>
  )
}
