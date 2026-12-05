import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { IconChevronLeft, IconCheck, IconRotate, IconSparkle, IconX } from '../components/Icons'
import {
  buildFormulaPairs,
  buildPairQuestion,
  loadPairProgress,
  nextPair,
  recordPairAnswer,
  type PairProgress,
  type PairQuestion,
} from '../lib/pairTraining'
import { loadFormulas, type FormulaRecord } from '../utils/ragMatcher'
import { cn } from '../lib/cn'

export function TrainPairPage() {
  const [formulas, setFormulas] = useState<FormulaRecord[]>([])
  const [error, setError] = useState('')
  const [progress, setProgress] = useState<PairProgress>(() => loadPairProgress())
  const [question, setQuestion] = useState<PairQuestion | null>(null)
  const [selected, setSelected] = useState<number | null>(null)

  useEffect(() => {
    let active = true
    loadFormulas()
      .then((items) => {
        if (!active) return
        setFormulas(items)
        const pairs = buildFormulaPairs(items)
        const saved = loadPairProgress()
        setProgress(saved)
        const pair = nextPair(pairs, saved)
        if (pair) setQuestion(buildPairQuestion(pair))
      })
      .catch(() => {
        if (active) setError('方剂库加载失败，请稍后重试。')
      })
    return () => {
      active = false
    }
  }, [])

  const pairs = useMemo(() => buildFormulaPairs(formulas), [formulas])
  const done = progress.done.length
  const answered = selected !== null
  const correct = question && selected === question.correctIndex

  const choose = (index: number) => {
    if (!question || answered) return
    setSelected(index)
    const isCorrect = index === question.correctIndex
    setProgress(recordPairAnswer(progress, question.pair.id, isCorrect))
  }

  const next = () => {
    const pair = nextPair(pairs, progress)
    setSelected(null)
    setQuestion(pair ? buildPairQuestion(pair) : null)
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
            <p className="font-serif text-[16px] font-semibold text-ink">辨一对</p>
            <p className="mt-0.5 text-[9px] text-ink-faint">
              已做 {done}/{pairs.length || '—'} 组
              {progress.attempts > 0
                ? ` · 正确率 ${Math.round((progress.correct / progress.attempts) * 100)}%`
                : ''}
            </p>
          </div>
          <IconSparkle className="h-4 w-4 shrink-0 text-amber" />
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4">
        {error ? (
          <p className="rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3 text-[11px] text-ink-soft">
            {error}
          </p>
        ) : null}
        {!question && !error && pairs.length > 0 ? (
          <section className="mt-10 rounded-2xl border border-jade/25 bg-jade-soft/35 px-5 py-8 text-center">
            <IconCheck className="mx-auto h-7 w-7 text-jade" />
            <h2 className="mt-2 font-serif text-[18px] font-semibold text-ink">全部做完了</h2>
            <p className="mt-1 text-[10px] text-ink-faint">
              共 {pairs.length} 组，正确 {progress.correct}/{progress.attempts || done} 次
            </p>
            <Link to="/train" className="mt-4 inline-block text-[11px] text-cinnabar">返回医案学习</Link>
          </section>
        ) : null}

        {question ? (
          <section className="space-y-3">
            <div className="rounded-2xl border border-ink/10 bg-ink px-4 py-4 text-paper-light shadow-lift">
              <p className="text-[9px] tracking-[0.2em] text-paper-light/50">
                第 {done + 1} 组 · 方证鉴别
              </p>
              <h1 className="mt-1 font-serif text-[20px] font-semibold leading-relaxed">
                哪个是「{question.target.formula_name}」方证？
              </h1>
              <p className="mt-1 text-[10px] text-paper-light/55">
                两卡顺序随机；共同症状全部展示，独有症状只取 1–2 个。
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {question.cards.map((card, index) => {
                const chosen = selected === index
                const answer = answered && index === question.correctIndex
                return (
                  <button
                    key={card.formula.formula_id}
                    type="button"
                    onClick={() => choose(index)}
                    disabled={answered}
                    className={cn(
                      'rounded-2xl border px-4 py-4 text-left shadow-card transition active:scale-[0.995] disabled:cursor-default',
                      answer
                        ? 'border-jade/40 bg-jade-soft/45'
                        : chosen
                          ? 'border-cinnabar/35 bg-cinnabar-soft/35'
                          : 'border-paper-line/80 bg-paper-light',
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-serif text-[15px] font-semibold text-ink">
                        症状卡 {index === 0 ? '甲' : '乙'}
                      </span>
                      {answer ? <IconCheck className="h-4 w-4 text-jade" /> : null}
                    </span>
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      {card.symptoms.length > 0 ? card.symptoms.map((symptom) => (
                        <span key={symptom} className="rounded-full bg-paper-deep/70 px-2 py-1 text-[10px] text-ink-soft">
                          {symptom}
                        </span>
                      )) : <span className="text-[10px] text-ink-faint">原文未载</span>}
                    </span>
                  </button>
                )
              })}
            </div>

            {answered ? (
              <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
                <div className="flex items-center gap-2">
                  {correct ? <IconCheck className="h-4 w-4 text-jade" /> : <IconX className="h-4 w-4 text-cinnabar" />}
                  <h2 className="font-serif text-[15px] font-semibold text-ink">
                    {correct ? '答对了' : '答错了'}
                  </h2>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
                  {question.pair.base.formula_name} vs {question.pair.other.formula_name}
                </p>
                <p className="mt-2 rounded-xl bg-amber-soft/40 px-3 py-2 text-[11px] leading-relaxed text-amber">
                  分水岭：{question.pair.distinction}
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {[question.pair.base, question.pair.other].map((formula) => (
                    <div key={formula.formula_id} className="rounded-xl bg-paper px-3 py-2">
                      <p className="font-serif text-[12px] text-ink">{formula.formula_name}</p>
                      <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">
                        {formula.key_symptoms.join('、')}
                      </p>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={next}
                  className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-cinnabar px-4 text-[11px] font-medium text-paper-light"
                >
                  <IconRotate className="h-3.5 w-3.5" />
                  下一组
                </button>
              </section>
            ) : null}
          </section>
        ) : null}
      </main>
    </AppShell>
  )
}
