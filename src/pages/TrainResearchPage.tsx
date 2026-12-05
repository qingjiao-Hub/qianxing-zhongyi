import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { TrainingDataFallbackNotice } from '../components/TrainingUI'
import { IconArrowRight, IconChevronLeft, IconSparkle } from '../components/Icons'
import { useTrainingData } from '../hooks/useTrainingData'
import {
  buildResearchQuestionPrompt,
  loadResearchNotes,
  markResearchRead,
  RESEARCH_QUESTIONS,
  researchContext,
  saveResearchNotes,
  splitVisitText,
} from '../lib/research'
import { streamTutorChat } from '../lib/tutorApi'
import { caseTypeLabel } from '../lib/training'

export function TrainResearchPage() {
  const { caseId = '' } = useParams()
  const { data, error } = useTrainingData()
  const item = useMemo(
    () => (data?.cases ?? []).find((candidate) => candidate.case_id === caseId),
    [data, caseId],
  )
  const [notes, setNotes] = useState<string[]>(['', '', ''])
  const [aiQuestions, setAiQuestions] = useState('')
  const [aiError, setAiError] = useState('')
  const [loading, setLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    setNotes(loadResearchNotes(caseId))
    if (caseId) markResearchRead(caseId)
    setAiQuestions('')
    setAiError('')
  }, [caseId])

  useEffect(
    () => () => {
      abortRef.current?.abort()
    },
    [],
  )

  const sections = item ? splitVisitText(item.original_text) : []

  const updateNote = (index: number, value: string) => {
    const next = notes.map((note, noteIndex) => (noteIndex === index ? value : note))
    setNotes(next)
    saveResearchNotes(caseId, next)
  }

  const generateQuestions = async () => {
    if (!item || loading) return
    setLoading(true)
    setAiQuestions('')
    setAiError('')
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    let answer = ''
    try {
      await streamTutorChat({
        messages: [{ role: 'user', content: buildResearchQuestionPrompt(item) }],
        systemPrompt:
          '你是一位中医经典研读助教。根据多诊医案生成 3 个具体问题，只输出问题，不回答、不点评、不打分。',
        signal: controller.signal,
        onDelta: (delta) => {
          answer += delta
          setAiQuestions(answer)
        },
      })
    } catch (reason) {
      if (!controller.signal.aborted) {
        setAiError(reason instanceof Error ? reason.message : 'AI 出题失败，请稍后再试。')
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  const askGlobalAi = () => {
    if (!item) return
    window.dispatchEvent(
      new CustomEvent('dsh-open-ai', {
        detail: {
          bookTitle: item.source_book,
          author: item.physician,
          volume: item.source_chapter,
          selection: researchContext(item),
        },
      }),
    )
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

  if (!data || !item) {
    return (
      <AppShell showNav={false}>
        <p className="m-10 text-center text-[10px] text-ink-faint">
          {data ? '没有找到这则医案' : '正在载入医案…'}
        </p>
      </AppShell>
    )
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
          <div className="min-w-0 flex-1 text-center">
            <p className="font-serif text-[16px] font-semibold text-ink">研读医案</p>
            <p className="mt-0.5 truncate text-[9px] text-ink-faint">
              {item.source_book} · {item.source_chapter}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-jade-soft px-2 py-1 text-[9px] text-jade">
            多诊 · 研读
          </span>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-3">
        <TrainingDataFallbackNotice data={data} />
        <article className="mt-2 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
          <div className="flex flex-wrap items-center gap-1.5 text-[9px] text-ink-faint">
            <span>{item.source_book} · {item.source_chapter}</span>
            <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5 text-ink-soft">
              {item.six_channel}
            </span>
            {caseTypeLabel(item) ? (
              <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5 text-ink-soft">
                {caseTypeLabel(item)}
              </span>
            ) : null}
            <span className="rounded-full bg-jade-soft px-1.5 py-0.5 text-jade">多诊</span>
          </div>
          <div className="mt-3 space-y-4">
            {sections.map((section) => (
              <section key={`${section.title}-${section.text.slice(0, 12)}`}>
                <h2 className="mb-1 font-serif text-[13px] font-semibold text-cinnabar">
                  {section.title}
                </h2>
                <p className="whitespace-pre-wrap font-serif text-[13px] leading-[1.9] text-ink-soft">
                  {section.text}
                </p>
              </section>
            ))}
          </div>
        </article>

        <section className="mt-3 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
          <h2 className="font-serif text-[15px] font-semibold text-ink">想一想</h2>
          <p className="mt-1 text-[9px] text-ink-faint">不判分，不点评；想写就写，留空也可以。</p>
          <div className="mt-3 space-y-4">
            {RESEARCH_QUESTIONS.map((question, index) => (
              <label key={question} className="block">
                <span className="text-[11px] leading-relaxed text-ink-soft">
                  {index + 1}. {question}
                </span>
                <textarea
                  value={notes[index] ?? ''}
                  onChange={(event) => updateNote(index, event.target.value)}
                  rows={3}
                  className="mt-1.5 w-full resize-y rounded-xl border border-paper-line bg-paper px-3 py-2 text-[12px] leading-relaxed text-ink outline-none focus:border-cinnabar/40"
                />
              </label>
            ))}
          </div>
        </section>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void generateQuestions()}
            disabled={loading}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-cinnabar px-3 text-[11px] font-medium text-paper-light disabled:opacity-40"
          >
            <IconSparkle className="h-3.5 w-3.5" />
            {loading ? '正在出题…' : '让 AI 针对本案出 3 个问题'}
          </button>
          <button
            type="button"
            onClick={askGlobalAi}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-jade/25 bg-jade-soft/40 px-3 text-[11px] text-jade"
          >
            想不通，问 AI
            <IconArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {aiError ? (
          <p className="mt-2 text-[10px] text-cinnabar">{aiError}</p>
        ) : null}
        {aiQuestions ? (
          <section className="mt-3 rounded-2xl border border-jade/20 bg-jade-soft/35 px-4 py-4 shadow-card">
            <h2 className="font-serif text-[14px] font-semibold text-ink">AI 出的问题</h2>
            <p className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed text-ink-soft">
              {aiQuestions}
            </p>
          </section>
        ) : null}
      </main>
    </AppShell>
  )
}
