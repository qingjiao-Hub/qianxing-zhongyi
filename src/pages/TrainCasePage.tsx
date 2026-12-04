import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import {
  IconArrowRight,
  IconCheck,
  IconChevronLeft,
  IconEye,
  IconEyeOff,
  IconSparkle,
} from '../components/Icons'
import { IncludeBSwitch, UnverifiedBadge } from '../components/TrainingUI'
import { useTrainingData } from '../hooks/useTrainingData'
import {
  citedOriginalSymptom,
  clauseLabel,
  firstSentence,
  stepOneView,
  validateAnswers,
} from '../lib/training'
import { compareHerbs, formulaScore, parseUserFormula, type HerbComparison } from '../lib/herbComparison'
import {
  getCachedCritique,
  requestFollowUp,
  requestTrainingCritique,
  type TrainingCritique,
} from '../lib/trainingAi'
import {
  emptyScore,
  saveTrainingRecord,
  type TrainingAnswers,
  type TrainingRecord,
  type TrainingScore,
} from '../lib/trainingRecords'
import { loadFormulas } from '../utils/ragMatcher'
import { cn } from '../lib/cn'

const DIMENSIONS = ['位置', '病性', '病机', '方药', '思路'] as const
const EMPTY_ANSWERS: TrainingAnswers = { 位置: '', 病性: '', 病机: '', 方药: '', 思路: '' }

function stepLabel(step: number): string {
  return ['症状', '自己辨证', '看原案', 'AI 点评', '追问', '记录'][step - 1] ?? ''
}

function ScoreBars({ score, positionScored }: { score: TrainingScore; positionScored: boolean }) {
  return (
    <div className="space-y-2">
      {DIMENSIONS.map((dimension) => {
        const max = dimension === '方药' ? 3 : dimension === '思路' ? 1 : 2
        const notCounted = dimension === '位置' && !positionScored
        return (
          <div key={dimension} className={cn('flex items-center gap-2', notCounted && 'opacity-55')}>
            <span className="w-14 text-[10px] text-ink-faint">
              {dimension}{notCounted ? '（不计分）' : ''}
            </span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper-deep">
              <span
                className={cn('block h-full rounded-full', notCounted ? 'bg-ink-faint/40' : 'bg-cinnabar')}
                style={{ width: `${Math.min(100, (score[dimension] / max) * 100)}%` }}
              />
            </span>
            <span className="w-7 text-right text-[10px] tabular-nums text-ink-soft">
              {score[dimension]}/{max}
            </span>
          </div>
        )
      })}
      <p className="text-right text-[11px] font-semibold text-cinnabar">
        总分 {score.total}/{positionScored ? 10 : 8}
      </p>
      {!positionScored ? (
        <p className="text-right text-[9px] text-ink-faint">病位暂不计分：六经标签正在重建</p>
      ) : null}
    </div>
  )
}

function ComparisonCard({ comparison }: { comparison: HerbComparison }) {
  return (
    <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-serif text-[15px] font-semibold text-ink">逐味对照</h2>
        <span className="rounded-full bg-cinnabar-soft px-2 py-1 text-[10px] text-cinnabar">
          药味齐 {comparison.matchedCount}/{comparison.expectedCount} · 建议 {formulaScore(comparison)}/3
        </span>
      </div>
      <div className="mt-3 grid gap-1.5 text-[11px]">
        <p className="text-ink-faint">缺失：{comparison.missing.join('、') || '无'}</p>
        <p className="text-ink-faint">多余：{comparison.extra.join('、') || '无'}</p>
        <p className="text-ink-faint">
          比例：
          {comparison.ratioConsistent === null
            ? '古法量仅比存在性'
            : comparison.ratioConsistent
              ? '一致'
              : '不一致'}
        </p>
      </div>
      <div className="mt-3 space-y-1">
        {comparison.details.map((detail) => (
          <div key={detail.expected} className="flex items-center justify-between gap-2 rounded-lg bg-paper px-2.5 py-1.5 text-[10px]">
            <span className={detail.matched ? 'text-ink-soft' : 'text-cinnabar'}>
              {detail.expected}
            </span>
            <span className="text-ink-faint">
              {detail.matched ? `你写 ${detail.userAmount || '未写量'}` : '未写'}
              {detail.ratioChecked ? ` · ${detail.ratioOk ? '比例对' : '比例偏'}` : ''}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

export function TrainCasePage() {
  const { caseId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { data, error, reloadRecords } = useTrainingData()
  const includeB = params.get('b') === '1'
  const includeLowInfo = params.get('low') === '1'
  const queue = (params.get('queue') ?? '').split(',').filter(Boolean)
  const item = useMemo(
    () => (data?.cases ?? []).find((candidate) => candidate.case_id === caseId),
    [data, caseId],
  )
  const positionScored = item?.six_channel_verified === true

  const [step, setStep] = useState(1)
  const [answers, setAnswers] = useState<TrainingAnswers>(EMPTY_ANSWERS)
  const [openBook, setOpenBook] = useState(false)
  const [hintUsed, setHintUsed] = useState(false)
  const [hint, setHint] = useState('')
  const [skipped, setSkipped] = useState(false)
  const [unsure, setUnsure] = useState('')
  const [validationError, setValidationError] = useState('')
  const [comparison, setComparison] = useState<HerbComparison | null>(null)
  const [comparisonError, setComparisonError] = useState('')
  const [critique, setCritique] = useState<TrainingCritique | null>(null)
  const [critiqueLoading, setCritiqueLoading] = useState(false)
  const [critiqueError, setCritiqueError] = useState('')
  const [followAnswer, setFollowAnswer] = useState('')
  const [followReply, setFollowReply] = useState('')
  const [followLoading, setFollowLoading] = useState(false)
  const [followError, setFollowError] = useState('')
  const [saved, setSaved] = useState(false)
  const savedRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    setStep(1)
    setAnswers(EMPTY_ANSWERS)
    setOpenBook(false)
    setHintUsed(false)
    setHint('')
    setSkipped(false)
    setUnsure('')
    setValidationError('')
    setComparison(null)
    setComparisonError('')
    const cached = item ? getCachedCritique(item.case_id) : null
    setCritique(
      cached && (cached.positionScored ?? false) === (item?.six_channel_verified === true)
        ? cached
        : null,
    )
    setCritiqueError('')
    setFollowAnswer('')
    setFollowReply('')
    setFollowError('')
    setSaved(false)
    savedRef.current = false
  }, [caseId, item])

  useEffect(() => {
    if (!item || !answers.方药.trim()) {
      setComparison(null)
      return
    }
    let active = true
    loadFormulas()
      .then((formulas) => {
        const formula =
          formulas.find((candidate) => candidate.formula_name === item.formula_primary) ??
          formulas.find((candidate) => candidate.formula_name.startsWith(item.formula_primary))
        if (!formula) {
          if (active) {
            setComparison(null)
            setComparisonError(`方剂库未找到「${item.formula_primary}」的组成。`)
          }
          return
        }
        if (active) {
          setComparisonError('')
          setComparison(compareHerbs(answers.方药, formula.ingredients))
        }
      })
      .catch(() => {
        if (active) setComparisonError('方剂库加载失败，暂时无法做逐味对照。')
      })
    return () => {
      active = false
    }
  }, [answers.方药, item])

  const sameChannelHint = useMemo(() => {
    if (!item || !data) return null
    return data.cases.find(
      (candidate) =>
        candidate.case_id !== item.case_id &&
        candidate.six_channel === item.six_channel &&
        candidate.confidence === 'A',
    )
  }, [data, item])

  if (!data && !error) {
    return (
      <AppShell showNav={false}>
        <div className="mt-16 text-center text-[11px] text-ink-faint">正在载入医案…</div>
      </AppShell>
    )
  }
  if (error || !item) {
    return (
      <AppShell showNav={false}>
        <div className="px-5 pt-8">
          <p className="rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3 text-[11px] text-ink-soft">
            {error || '没有找到这则医案。'}
          </p>
          <Link to="/train" className="mt-4 inline-block text-[11px] text-cinnabar">返回训练</Link>
        </div>
      </AppShell>
    )
  }

  const showHint = () => {
    if (!sameChannelHint) {
      setHint('暂时没有同经的另一案可作提示。')
    } else {
      setHint(`同经「${sameChannelHint.six_channel}」另一案的写法：${firstSentence(sameChannelHint.pattern)}`)
    }
    setHintUsed(true)
  }

  const validateAndNext = () => {
    const error = validateAnswers(answers)
    if (error) {
      setValidationError(error)
      return
    }
    if (!citedOriginalSymptom(answers.病性, item)) {
      setValidationError('病性需要引用至少一句本案原文症状，不能只写抽象判断。')
      return
    }
    if (parseUserFormula(answers.方药).length === 0) {
      setValidationError('方药至少写一味，格式如「桂枝 9」。')
      return
    }
    setValidationError('')
    setStep(3)
  }

  const skip = () => {
    setSkipped(true)
    setValidationError('')
    setStep(3)
  }

  const runCritique = async (force = false) => {
    if (!comparison) {
      setCritiqueError(comparisonError || '请先填写方药。')
      return
    }
    if (!force && critique) return
    setCritiqueLoading(true)
    setCritiqueError('')
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const next = await requestTrainingCritique({
        item,
        answers,
        comparison,
        unsure,
        force,
        signal: controller.signal,
      })
      setCritique(next)
    } catch (reason) {
      setCritiqueError(reason instanceof Error ? reason.message : 'AI 点评失败。')
    } finally {
      setCritiqueLoading(false)
    }
  }

  const submitFollowUp = async () => {
    if (!critique) return
    if (!followAnswer.trim()) {
      setFollowError('先写一句你的回答。')
      return
    }
    setFollowLoading(true)
    setFollowError('')
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const reply = await requestFollowUp({
        item,
        question: critique.question,
        answer: followAnswer,
        signal: controller.signal,
      })
      setFollowReply(reply)
      finishRecord(reply)
    } catch (reason) {
      setFollowError(reason instanceof Error ? reason.message : '追问点评失败。')
    } finally {
      setFollowLoading(false)
    }
  }

  const finishRecord = (reply = followReply) => {
    if (savedRef.current) return
    savedRef.current = true
    const score = critique?.scores ?? emptyScore()
    const record: TrainingRecord = {
      caseId: item.case_id,
      at: new Date().toISOString(),
      score,
      reasons: critique?.reasons ?? {},
      answers,
      reply,
      unsure,
      openBook,
      hintUsed,
      completed: !skipped && Boolean(validateAnswers(answers)),
    }
    saveTrainingRecord(record)
    reloadRecords()
    setSaved(true)
    setStep(6)
  }

  const nextId = queue.indexOf(caseId) >= 0 ? queue[queue.indexOf(caseId) + 1] : ''
  const back = `/train?view=list${includeB ? '&b=1' : ''}${includeLowInfo ? '&low=1' : ''}`
  const stepOne = stepOneView(item, data?.lexicon ?? null)

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <Link
            to={back}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回案列表"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1 text-center">
            <p className="truncate font-serif text-[16px] font-semibold text-ink">训练 · 第 {item.case_id}</p>
            <p className="mt-0.5 text-[9px] text-ink-faint">
              第 {step}/6 步 · {stepLabel(step)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {item.confidence === 'B' ? <UnverifiedBadge /> : null}
            <IncludeBSwitch checked={includeB} onChange={(next) => {
              const updated = new URLSearchParams(params)
              if (next) updated.set('b', '1')
              else updated.delete('b')
              setParams(updated)
            }} />
          </div>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-3">
        {step === 1 ? (
          <section className="space-y-3">
            <div className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
              <p className="text-[9px] tracking-[0.18em] text-ink-faint">
                {item.source_book} · {item.source_volume} · {item.source_chapter}
              </p>
              <p className="mt-2 font-serif text-[22px] font-semibold leading-relaxed text-ink">
                {stepOne.chief}
              </p>
            </div>
            <div className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-[15px] font-semibold text-ink">症状</h2>
                {item.low_info ? (
                  <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[9px] text-amber">
                    信息较少
                  </span>
                ) : null}
              </div>
              <p className="mt-2 font-serif text-[17px] leading-[1.9] text-ink-soft">
                {stepOne.symptoms || '原文未载'}
              </p>
              {stepOne.pulse ? (
                <p className="mt-3 border-t border-paper-line/60 pt-2 text-[12px] text-ink-soft">
                  脉象：{stepOne.pulse}
                </p>
              ) : null}
            </div>
            <p className="text-center text-[10px] leading-relaxed text-ink-faint">
              原文与作者辨证已隐藏，先自己走一遍
            </p>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal"
            >
              开始自己辨证 <IconArrowRight className="h-4 w-4" />
            </button>
          </section>
        ) : null}

        {step === 2 ? (
          <section className="space-y-3">
            <div className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-[15px] font-semibold text-ink">自己辨证</h2>
                <button
                  type="button"
                  role="switch"
                  aria-checked={openBook}
                  onClick={() => setOpenBook((value) => !value)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px]',
                    openBook ? 'border-amber/35 bg-amber-soft text-amber' : 'border-paper-line bg-paper text-ink-faint',
                  )}
                >
                  {openBook ? <IconEye className="h-3 w-3" /> : <IconEyeOff className="h-3 w-3" />}
                  我查了原文
                </button>
              </div>
              {openBook ? (
                <div className="mt-3 rounded-xl bg-amber-soft/40 px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
                  <p className="font-serif">{item.original_text}</p>
                  {item.clause_refs.length > 0 ? (
                    <p className="mt-2 text-[10px] text-amber">
                      条文依据：{item.clause_refs.map(clauseLabel).join('、')}
                    </p>
                  ) : null}
                </div>
              ) : null}
              <div className="mt-3 space-y-3">
                <div>
                  <p className="text-[11px] font-medium text-ink">
                    病位（六经单选{positionScored ? '' : '，待校验，暂不计分'}）
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {['太阳', '阳明', '少阳', '太阴', '少阴', '厥阴', '未归', '不确定'].map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setAnswers((value) => ({ ...value, 位置: option }))}
                        className={cn(
                          'rounded-full border px-2.5 py-1 text-[10px]',
                          answers.位置 === option
                            ? 'border-cinnabar bg-cinnabar-soft text-cinnabar-deep'
                            : 'border-paper-line bg-paper text-ink-soft',
                        )}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
                {[
                  ['病性', '病性（必须引用一句原文症状）'],
                  ['病机', '病机'],
                  ['思路', '思路'],
                ].map(([key, label]) => (
                  <label key={key} className="block">
                    <span className="text-[11px] font-medium text-ink">{label}</span>
                    <textarea
                      value={answers[key as keyof TrainingAnswers]}
                      onChange={(event) =>
                        setAnswers((value) => ({ ...value, [key]: event.target.value }))
                      }
                      rows={key === '病机' || key === '思路' ? 3 : 2}
                      className="mt-1 w-full resize-none rounded-xl border border-paper-line/80 bg-paper px-3 py-2 text-[12px] leading-relaxed text-ink outline-none focus:border-cinnabar/40"
                    />
                  </label>
                ))}
                <label className="block">
                  <span className="text-[11px] font-medium text-ink">方药（每味一行，如「桂枝 9」）</span>
                  <textarea
                    value={answers.方药}
                    onChange={(event) =>
                      setAnswers((value) => ({ ...value, 方药: event.target.value }))
                    }
                    rows={4}
                    placeholder={'桂枝 9\n芍药 9\n甘草 6'}
                    className="mt-1 w-full resize-none rounded-xl border border-paper-line/80 bg-paper px-3 py-2 font-mono text-[12px] leading-relaxed text-ink outline-none focus:border-cinnabar/40"
                  />
                </label>
              </div>
              {validationError ? (
                <p className="mt-3 rounded-xl bg-cinnabar-soft/60 px-3 py-2 text-[10px] text-cinnabar-deep">
                  {validationError}
                </p>
              ) : null}
              {hint ? <p className="mt-3 rounded-xl bg-jade-soft px-3 py-2 text-[10px] leading-relaxed text-jade">{hint}</p> : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={showHint}
                  className="min-h-9 rounded-full border border-paper-line bg-paper px-3 text-[10px] text-ink-soft"
                >
                  给点提示
                </button>
                <button
                  type="button"
                  onClick={skip}
                  className="min-h-9 rounded-full border border-paper-line bg-paper px-3 text-[10px] text-ink-faint"
                >
                  我想不出来
                </button>
                <button
                  type="button"
                  onClick={validateAndNext}
                  className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-full bg-cinnabar px-4 text-[11px] font-medium text-paper-light"
                >
                  写完了，看原案 <IconArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {step === 3 ? (
          <section className="space-y-3">
            {skipped ? (
              <p className="rounded-xl bg-amber-soft/50 px-3 py-2 text-[10px] text-amber">
                这案记为未完成；可以看完原案，再决定是否继续点评。
              </p>
            ) : null}
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
                <h2 className="font-serif text-[15px] font-semibold text-ink">你写的五段</h2>
                <div className="mt-2 space-y-2 text-[11px] leading-relaxed text-ink-soft">
                  {DIMENSIONS.map((dimension) => (
                    <div key={dimension}>
                      <span className="text-[9px] text-cinnabar">{dimension}</span>
                      <p className="mt-0.5 whitespace-pre-wrap">{answers[dimension] || '未填写'}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-cinnabar/15 bg-cinnabar-soft/25 px-4 py-4 shadow-card">
                <h2 className="font-serif text-[15px] font-semibold text-ink">原案</h2>
                <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">辨证：{item.pattern}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">用方：{item.formula || item.formula_primary}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">结局：{item.outcome || '原文未载'}</p>
                {item.pitfall ? <p className="mt-2 text-[10px] text-cinnabar-deep">易误判：{item.pitfall}</p> : null}
              </div>
            </div>
            <div className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
              <h2 className="font-serif text-[15px] font-semibold text-ink">原案原文</h2>
              <p className="mt-2 font-serif text-[14px] leading-[1.9] text-ink-soft">{item.original_text}</p>
              {item.clause_refs.length > 0 ? (
                <div className="mt-3">
                  <p className="text-[9px] text-ink-faint">条文依据</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {item.clause_refs.map((ref) => (
                      <span key={ref} className="rounded-full bg-paper-deep/70 px-2 py-1 text-[9px] text-ink-faint">
                        {clauseLabel(ref)}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => finishRecord('')}
                className="min-h-10 flex-1 rounded-full border border-paper-line bg-paper text-[11px] text-ink-soft"
              >
                不做 AI 点评，直接记录
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex min-h-10 flex-1 items-center justify-center gap-1 rounded-full bg-cinnabar px-3 text-[11px] font-medium text-paper-light"
              >
                进入 AI 点评 <IconArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        ) : null}

        {step === 4 ? (
          <section className="space-y-3">
            {comparison ? <ComparisonCard comparison={comparison} /> : (
              <p className="rounded-xl bg-amber-soft/45 px-3 py-2 text-[10px] text-amber">{comparisonError || '填写方药后生成逐味对照。'}</p>
            )}
            <label className="block rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3 shadow-card">
              <span className="text-[11px] font-medium text-ink">最不确定的一点</span>
              <input
                value={unsure}
                onChange={(event) => setUnsure(event.target.value.slice(0, 120))}
                placeholder="例如：为什么不是麻黄汤？"
                className="mt-2 w-full rounded-xl border border-paper-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-cinnabar/40"
              />
            </label>
            {critique ? (
              <section className="rounded-2xl border border-jade/20 bg-jade-soft/35 px-4 py-4 shadow-card">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-serif text-[15px] font-semibold text-ink">AI 点评</h2>
                  <span className="text-[10px] text-ink-faint">已缓存</span>
                </div>
                <div className="mt-3"><ScoreBars score={critique.scores} positionScored={positionScored} /></div>
                <div className="mt-3 space-y-1.5">
                  {DIMENSIONS.map((dimension) => (
                    <p key={dimension} className="text-[10px] leading-relaxed text-ink-soft">
                      <span className="text-cinnabar">{dimension}：</span>
                      {critique.reasons[dimension]}
                    </p>
                  ))}
                </div>
                <p className="mt-2 text-[10px] text-amber">最弱项：{critique.weakest}</p>
                <button
                  type="button"
                  onClick={() => void runCritique(true)}
                  disabled={critiqueLoading}
                  className="mt-3 min-h-9 rounded-full border border-paper-line bg-paper px-3 text-[10px] text-ink-soft disabled:opacity-40"
                >
                  重新点评
                </button>
              </section>
            ) : (
              <div className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
                <p className="text-[11px] leading-relaxed text-ink-soft">
                  先由代码逐味核对药名、缺失与比例，再交给模型按五维档位点评。点击后才会请求，不会自动发送。
                </p>
                {critiqueError ? <p className="mt-2 text-[10px] text-cinnabar">{critiqueError}</p> : null}
                <button
                  type="button"
                  onClick={() => void runCritique()}
                  disabled={critiqueLoading || !comparison}
                  className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-cinnabar px-4 text-[11px] font-medium text-paper-light disabled:opacity-40"
                >
                  <IconSparkle className="h-3.5 w-3.5" />
                  {critiqueLoading ? '点评中…' : '请 AI 点评'}
                </button>
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => finishRecord('')}
                className="min-h-10 flex-1 rounded-full border border-paper-line bg-paper text-[11px] text-ink-soft"
              >
                直接记录
              </button>
              <button
                type="button"
                onClick={() => setStep(5)}
                disabled={!critique}
                className="inline-flex min-h-10 flex-1 items-center justify-center gap-1 rounded-full bg-cinnabar px-3 text-[11px] font-medium text-paper-light disabled:opacity-40"
              >
                继续追问 <IconArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <Link to="/cases" className="block pt-1 text-center text-[10px] text-ink-faint underline underline-offset-4">
              旧模式：自测三道题
            </Link>
          </section>
        ) : null}

        {step === 5 ? (
          <section className="space-y-3">
            <div className="rounded-2xl border border-jade/20 bg-jade-soft/35 px-4 py-4 shadow-card">
              <h2 className="font-serif text-[15px] font-semibold text-ink">追问</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-ink">{critique?.question ?? '暂无追问'}</p>
              <textarea
                value={followAnswer}
                onChange={(event) => setFollowAnswer(event.target.value.slice(0, 300))}
                rows={3}
                placeholder="用一句话回答，不追问"
                className="mt-3 w-full resize-none rounded-xl border border-paper-line bg-paper px-3 py-2 text-[12px] leading-relaxed text-ink outline-none focus:border-cinnabar/40"
              />
              {followError ? <p className="mt-2 text-[10px] text-cinnabar">{followError}</p> : null}
              {followReply ? (
                <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
                  {followReply}
                </p>
              ) : null}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => void submitFollowUp()}
                  disabled={followLoading}
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-1 rounded-full bg-cinnabar px-3 text-[11px] font-medium text-paper-light disabled:opacity-40"
                >
                  {followLoading ? '判定中…' : '提交回答'}
                </button>
                <button
                  type="button"
                  onClick={() => finishRecord(followReply)}
                  className="min-h-10 rounded-full border border-paper-line bg-paper px-3 text-[10px] text-ink-soft"
                >
                  结束并记录
                </button>
              </div>
            </div>
            <Link to="/cases" className="block pt-1 text-center text-[10px] text-ink-faint underline underline-offset-4">
              旧模式：自测三道题
            </Link>
          </section>
        ) : null}

        {step === 6 ? (
          <section className="space-y-3">
            <div className="rounded-2xl border border-jade/25 bg-jade-soft/35 px-4 py-5 text-center shadow-card">
              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-jade text-paper-light">
                <IconCheck className="h-5 w-5" />
              </span>
              <h2 className="mt-2 font-serif text-[18px] font-semibold text-ink">
                {saved ? '记录已保存' : '本次训练结束'}
              </h2>
              <p className="mt-1 text-[10px] text-ink-faint">
                {skipped ? '本次标记为未完成' : openBook ? '本次标记为开卷' : '本次为闭卷'}
                {hintUsed ? ' · 使用过提示' : ''}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link to="/train/records" className="flex min-h-11 items-center justify-center rounded-full border border-paper-line bg-paper-light text-[11px] text-ink-soft">
                查看记录
              </Link>
              {nextId ? (
                <Link
                  to={`/train/case/${encodeURIComponent(nextId)}?queue=${encodeURIComponent(queue.join(','))}${includeB ? '&b=1' : ''}`}
                  className="flex min-h-11 items-center justify-center rounded-full bg-cinnabar text-[11px] text-paper-light"
                >
                  下一案
                </Link>
              ) : (
                <Link to="/train" className="flex min-h-11 items-center justify-center rounded-full bg-cinnabar text-[11px] text-paper-light">
                  返回训练
                </Link>
              )}
            </div>
            <Link to={`/cases`} className="block text-center text-[10px] text-ink-faint underline underline-offset-4">
              旧模式：自测三道题
            </Link>
          </section>
        ) : null}
      </main>
    </AppShell>
  )
}
