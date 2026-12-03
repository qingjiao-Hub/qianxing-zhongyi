import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useBooks } from '../context/BooksContext'
import type { CorpusClause } from '../types'
import { compareText } from '../lib/textDiff'
import {
  clearChallengeSession,
  loadChallengeSession,
  type ChallengeHint,
} from '../lib/challengeStorage'
import { cn } from '../lib/cn'
import { AppShell } from '../components/AppShell'
import { DiffText } from '../components/TypingPractice'
import { ProgressBar } from '../components/ProgressBar'
import { Seal } from '../components/Seal'
import {
  IconArrowRight,
  IconCheck,
  IconChevronLeft,
  IconInfo,
  IconSparkle,
} from '../components/Icons'

function firstChar(original: string): string {
  return Array.from(original).find((char) => !/[\s\p{P}]/u.test(char)) ?? '—'
}

function hasHint(hints: ChallengeHint[], hint: ChallengeHint): boolean {
  return hints.includes(hint)
}

export function ChallengePage() {
  const navigate = useNavigate()
  const { currentBook, clauseById } = useBooks()
  const [session] = useState(() => loadChallengeSession())
  const [index, setIndex] = useState(0)
  const [typed, setTyped] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [exactCount, setExactCount] = useState(0)
  const [finished, setFinished] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const items = useMemo(
    () =>
      (session?.itemIds ?? [])
        .map((id) => clauseById.get(id))
        .filter((clause): clause is CorpusClause => Boolean(clause)),
    [clauseById, session],
  )
  const clause = items[index]
  const invalid = !session || session.bookId !== currentBook.id || items.length === 0 || !clause
  const diff = useMemo(
    () => (submitted && clause ? compareText(clause.original, typed) : null),
    [clause, submitted, typed],
  )

  if (invalid || !session || !clause) {
    return (
      <AppShell showNav={false}>
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <Seal char="?" size="lg" />
          <h1 className="mt-5 font-serif text-2xl font-semibold text-ink">挑战队列不存在</h1>
          <p className="mt-2 max-w-[260px] text-sm leading-relaxed text-ink-faint">
            当前书籍可能已经切换，或队列已经过期。请回学习区重新开启挑战。
          </p>
          <Link
            to="/study"
            onClick={clearChallengeSession}
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-cinnabar px-5 text-sm text-paper-light"
          >
            返回学习区
            <IconArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </AppShell>
    )
  }

  if (finished) {
    const total = items.length
    const accuracy = total === 0 ? 100 : Math.round((exactCount / total) * 100)
    return (
      <AppShell showNav={false}>
        <header className="px-5 pb-3 pt-5">
          <div className="flex items-center justify-between">
            <span className="text-[9px] tracking-[0.26em] text-ink-faint">CHALLENGE</span>
            <span className="text-[10px] text-ink-faint">{currentBook.title}</span>
          </div>
        </header>
        <main className="flex flex-1 flex-col px-5 pb-10">
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <Seal char="成" size="lg" />
            <h1 className="mt-6 font-serif text-[30px] font-semibold tracking-wide text-ink">
              挑战完成
            </h1>
            <p className="mt-2 text-sm text-ink-faint">默写原文挑战结束</p>
            <div className="mt-6 grid w-full max-w-[320px] grid-cols-3 divide-x divide-paper-line/70 rounded-2xl border border-paper-line/80 bg-paper-light py-4 shadow-card">
              <div>
                <p className="font-serif text-2xl font-semibold tabular-nums text-ink">{total}</p>
                <p className="mt-1 text-[9px] text-ink-faint">共默写</p>
              </div>
              <div>
                <p className="font-serif text-2xl font-semibold tabular-nums text-jade">
                  {exactCount}
                </p>
                <p className="mt-1 text-[9px] text-ink-faint">完全正确</p>
              </div>
              <div>
                <p className="font-serif text-2xl font-semibold tabular-nums text-cinnabar">
                  {accuracy}%
                </p>
                <p className="mt-1 text-[9px] text-ink-faint">正确率</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                clearChallengeSession()
                navigate('/study')
              }}
              className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-cinnabar px-6 text-sm font-medium text-paper-light shadow-seal"
            >
              返回学习区
              <IconArrowRight className="h-4 w-4" />
            </button>
          </div>
        </main>
      </AppShell>
    )
  }

  const submit = () => {
    if (!typed.trim() || submitted) return
    const result = compareText(clause.original, typed)
    const exact = result.wrong === 0 && result.missing === 0 && result.extra === 0
    if (exact) setExactCount((count) => count + 1)
    setSubmitted(true)
    window.setTimeout(() => {
      document.getElementById('challenge-review')?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }, 80)
  }

  const next = () => {
    if (index + 1 >= items.length) {
      setFinished(true)
      window.scrollTo({ top: 0, behavior: 'auto' })
      return
    }
    setIndex((current) => current + 1)
    setTyped('')
    setSubmitted(false)
    window.scrollTo({ top: 0, behavior: 'auto' })
    window.setTimeout(() => textareaRef.current?.focus(), 120)
  }

  return (
    <AppShell showNav={false}>
      <header className="px-5 pb-3 pt-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/study"
            onClick={clearChallengeSession}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回学习区"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 text-center">
            <p className="text-[9px] tracking-[0.24em] text-ink-faint">默写挑战</p>
            <p className="mt-0.5 text-xs text-ink-soft tabular-nums">
              第 {index + 1} / 共 {items.length} 条
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
            <IconSparkle className="h-4 w-4" />
          </span>
        </div>
        <ProgressBar value={index} total={items.length} className="mt-4" />
      </header>

      <main className="flex-1 px-5 pb-8">
        <div className="space-y-2.5 rounded-2xl border border-cinnabar/15 bg-cinnabar-soft/35 p-3.5">
          {hasHint(session.hints, 'number') ? (
            <div>
              <p className="text-[9px] tracking-[0.2em] text-cinnabar/70">本题</p>
              <p className="mt-1 font-serif text-[15px] leading-relaxed text-ink">
                第 {clause.number} 条 · {clause.chapterTitle}
              </p>
            </div>
          ) : null}

          {hasHint(session.hints, 'first') ? (
            <div className="rounded-xl bg-paper px-3 py-3 text-center">
              <p className="text-[9px] tracking-[0.2em] text-ink-faint">首字提示</p>
              <p className="mt-1 font-serif text-[30px] font-semibold tracking-[0.3em] text-ink">
                {firstChar(clause.original)}……
              </p>
            </div>
          ) : null}

          {hasHint(session.hints, 'note') ? (
            <div className="rounded-xl bg-paper px-3 py-2.5">
              <p className="text-[9px] tracking-[0.2em] text-ink-faint">💡 学习提示</p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
                {clause.note || '本条文暂无学习提示'}
              </p>
            </div>
          ) : null}

          {session.hints.length === 0 ? (
            <div className="py-2 text-center">
              <p className="font-serif text-sm font-medium text-ink-soft">盲背模式</p>
              <p className="mt-1 text-[10px] text-ink-faint">请直接默写，原文完全隐藏</p>
            </div>
          ) : null}

          <p className="text-[10px] text-ink-faint">
            除已勾选的提示外，原文完全隐藏
          </p>
        </div>

        {!submitted ? (
          <div className="mt-4 rounded-2xl border border-paper-line/80 bg-paper-light p-4">
            <textarea
              ref={textareaRef}
              autoFocus
              value={typed}
              onChange={(event) => setTyped(event.target.value.slice(0, 2000))}
              onFocus={() => {
                window.setTimeout(() => {
                  textareaRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
                }, 300)
              }}
              rows={6}
              maxLength={2000}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              placeholder={session.hints.length === 0 ? '请直接默写…' : '凭记忆打出这条原文…'}
              aria-label="默写输入框"
              className="w-full resize-y rounded-xl border border-paper-line bg-paper px-3 py-2.5 font-serif text-base leading-relaxed text-ink outline-none transition placeholder:text-ink-faint/60 focus:border-cinnabar/40"
              style={{ scrollMarginBottom: '140px' }}
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[10px] text-ink-faint">标点、空格不计入差异</span>
              <button
                type="button"
                onClick={submit}
                disabled={typed.trim().length === 0}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-cinnabar px-4 text-xs font-medium text-paper-light shadow-seal disabled:cursor-not-allowed disabled:opacity-40"
              >
                <IconCheck className="h-3.5 w-3.5" />
                提交核对
              </button>
            </div>
          </div>
        ) : diff ? (
          <div id="challenge-review" className="mt-4 rounded-2xl border border-paper-line/80 bg-paper-light p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-ink">核对结果</p>
                <p className="mt-0.5 text-[10px] text-ink-faint">
                  红色为写错/多写，下划线为漏写
                </p>
              </div>
              <span
                className={cn(
                  'rounded-full px-2.5 py-1 text-[10px] font-medium',
                  diff.accuracy >= 90
                    ? 'bg-jade-soft text-jade'
                    : diff.accuracy >= 60
                      ? 'bg-amber-soft text-amber'
                      : 'bg-cinnabar-soft text-cinnabar',
                )}
              >
                {diff.accuracy}%
              </span>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
              {[
                ['正确', diff.correct, 'text-jade'],
                ['写错', diff.wrong, 'text-cinnabar'],
                ['漏写', diff.missing, 'text-cinnabar'],
                ['多写', diff.extra, 'text-cinnabar'],
              ].map(([label, count, color]) => (
                <div key={String(label)} className="rounded-xl bg-paper px-1 py-2">
                  <p className={cn('font-serif text-lg font-semibold tabular-nums', String(color))}>
                    {count}
                  </p>
                  <p className="text-[9px] text-ink-faint">{label}</p>
                </div>
              ))}
            </div>
            <div className="mt-3">
              <p className="mb-1 text-[10px] font-medium text-ink-faint">你的默写</p>
              <div className="rounded-xl bg-paper px-3 py-2.5 font-serif text-[15px] leading-loose">
                <DiffText chars={diff.typed} empty="（没有输入内容）" />
              </div>
            </div>
            <div className="mt-3">
              <p className="mb-1 text-[10px] font-medium text-ink-faint">与原文逐字核对</p>
              <div className="rounded-xl bg-[#f7f0e1] px-3 py-2.5 font-serif text-[15px] leading-loose">
                <DiffText chars={diff.original} empty="（原文为空）" />
              </div>
            </div>
            <button
              type="button"
              onClick={next}
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal"
            >
              {index + 1 >= items.length ? '查看结算' : '下一题'}
              <IconArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        <div className="mt-4 flex items-start gap-2 rounded-xl bg-paper/60 px-3 py-2 text-[10px] leading-relaxed text-ink-faint">
          <IconInfo className="mt-0.5 h-4 w-4 shrink-0" />
          本次默写挑战是独立测验，不计入背诵复习排期。
        </div>
      </main>
    </AppShell>
  )
}
