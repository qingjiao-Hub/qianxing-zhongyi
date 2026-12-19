import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { MasterCommentary } from '../components/MasterCommentary'
import { IconChevronLeft, IconSearch } from '../components/Icons'
import { UnverifiedBadge } from '../components/TrainingUI'
import { useTrainingData } from '../hooks/useTrainingData'
import {
  casesForFormula,
  casesForSymptoms,
  canSearchClassics,
  frequentFormulas,
  loadSearchHistory,
  matchFormula,
  pushSearchHistory,
  removeSearchHistory,
  searchFormulasBySymptoms,
  type SymptomCaseHit,
} from '../lib/globalSearch'
import {
  loadFormulas,
  type FormulaRecord,
} from '../utils/ragMatcher'
import { citationHref } from '../lib/citationTargets'
import { AI_DISABLED_NOTICE, AI_ENABLED } from '../lib/compliance'
import {
  loadClassicIndex,
  searchClassics,
  type ClassicHit,
} from '../lib/classicSearch'
import type { TrainingCase } from '../lib/training'

const DEFAULT_VISIBLE = 5

function clauseHref(number: string): string {
  return `/library?book=shanghan&clause=sh-${number.padStart(3, '0')}`
}

function SectionHeader({
  title,
  count,
  action,
}: {
  title: string
  count?: number
  action?: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-paper-line/60 px-4 py-3">
      <h2 className="font-serif text-[15px] font-semibold text-ink">
        {title}
        {typeof count === 'number' ? (
          <span className="ml-1.5 text-[10px] font-sans font-normal text-ink-faint">{count}</span>
        ) : null}
      </h2>
      {action}
    </div>
  )
}

function EmptyColumn({ children }: { children: ReactNode }) {
  return <div className="px-4 py-5 text-[10px] leading-relaxed text-ink-faint">{children}</div>
}

function FormulaDetail({ formula }: { formula: FormulaRecord }) {
  return (
    <div className="space-y-3 px-4 py-4 text-[11px]">
      <div>
        <p className="font-serif text-[19px] font-semibold text-ink">{formula.formula_name}</p>
        <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">
          组成：{formula.ingredients.join(' · ')}
        </p>
      </div>
      <div>
        <p className="text-[9px] tracking-[0.14em] text-cinnabar">病机</p>
        <p className="mt-1 leading-relaxed text-ink-soft">{formula.core_pathogenesis}</p>
      </div>
      <div>
        <p className="text-[9px] tracking-[0.14em] text-cinnabar">关键症状</p>
        <p className="mt-1 leading-relaxed text-ink-soft">{formula.key_symptoms.join('、')}</p>
      </div>
      {formula.related_clauses.length > 0 ? (
        <div>
          <p className="text-[9px] tracking-[0.14em] text-cinnabar">相关条文</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {formula.related_clauses.slice(0, 12).map((number) => (
              <Link
                key={number}
                to={clauseHref(number)}
                className="rounded-full bg-paper-deep/70 px-2 py-1 text-[9px] text-ink-faint hover:text-cinnabar"
              >
                第 {number} 条
              </Link>
            ))}
          </div>
        </div>
      ) : null}
      {formula.confusable_formulas.length > 0 ? (
        <div>
          <p className="text-[9px] tracking-[0.14em] text-cinnabar">易混方</p>
          <div className="mt-1.5 space-y-1.5">
            {formula.confusable_formulas.map((item) => (
              <p key={`${item.name}-${item.distinction}`} className="rounded-lg bg-paper px-2.5 py-2 leading-relaxed text-ink-soft">
                <span className="font-medium text-ink">{item.name}</span>：{item.distinction}
              </p>
            ))}
          </div>
        </div>
      ) : null}
      <MasterCommentary formulaName={formula.formula_name} />
    </div>
  )
}

function CaseRow({ item }: { item: TrainingCase }) {
  return (
    <Link
      to={`/train/case/${encodeURIComponent(item.case_id)}`}
      className="flex items-start gap-2.5 border-b border-paper-line/45 px-4 py-2.5 last:border-0"
    >
      <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cinnabar/60" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-[11px] leading-snug text-ink-soft">
          {item.chief_complaint}
        </span>
        <span className="mt-1 flex items-center gap-1.5 text-[9px] text-ink-faint">
          <span>{item.source_book} · {item.source_chapter}</span>
          {item.confidence === 'B' ? <UnverifiedBadge /> : null}
        </span>
      </span>
    </Link>
  )
}

function ClassicColumn({ query }: { query: string }) {
  const [expanded, setExpanded] = useState(false)
  const [hits, setHits] = useState<ClassicHit[] | null>(null)
  const [error, setError] = useState('')
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    setHits(null)
    setError('')
    setExpanded(false)
    setShowAll(false)
  }, [query])

  const load = async () => {
    setExpanded(true)
    if (!canSearchClassics(query)) return
    try {
      const index = await loadClassicIndex()
      if (!index) {
        setHits([])
        return
      }
      setHits(searchClassics(query, index, 30))
    } catch {
      setError('典籍索引加载失败，请稍后再试。')
      setHits([])
    }
  }

  const visible = (hits ?? []).slice(0, showAll ? 30 : DEFAULT_VISIBLE)
  return (
    <section className="overflow-hidden rounded-2xl border border-paper-line/80 bg-paper-light shadow-card">
      <SectionHeader
        title="典籍原文"
        count={hits?.length}
        action={
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-full bg-paper-deep/60 px-2.5 py-1 text-[9px] text-ink-faint"
          >
            {expanded ? '刷新' : '展开'}
          </button>
        }
      />
      {!expanded ? (
        <EmptyColumn>点「展开」再加载典籍原文索引，避免首屏加载大文件。</EmptyColumn>
      ) : !canSearchClassics(query) ? (
        <EmptyColumn>请再多输入几个字</EmptyColumn>
      ) : error ? (
        <EmptyColumn>{error}</EmptyColumn>
      ) : hits === null ? (
        <EmptyColumn>正在检索…</EmptyColumn>
      ) : hits.length === 0 ? (
        <EmptyColumn>没有找到匹配原文。</EmptyColumn>
      ) : (
        <>
          <div>
            {visible.map((hit) => {
              const href = citationHref(hit.bookId, hit.segment)
              const content = (
                <>
                  <span className="flex items-center gap-1.5 text-[10px] text-ink-soft">
                    <span className="font-serif text-cinnabar">《{hit.bookTitle}》</span>
                    <span className="min-w-0 flex-1 truncate">{hit.segment.ref}</span>
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-relaxed text-ink-faint">
                    {hit.segment.text.slice(0, 42)}
                  </span>
                </>
              )
              return href ? (
                <Link key={hit.segment.anchor} to={href} className="block border-b border-paper-line/45 px-4 py-2.5 last:border-0">
                  {content}
                </Link>
              ) : (
                <div key={hit.segment.anchor} className="border-b border-paper-line/45 px-4 py-2.5 last:border-0">
                  {content}
                </div>
              )
            })}
          </div>
          {hits.length > DEFAULT_VISIBLE ? (
            <button
              type="button"
              onClick={() => setShowAll((value) => !value)}
              className="w-full px-4 py-2.5 text-left text-[10px] text-cinnabar"
            >
              {showAll ? '收起' : `查看全部 ${hits.length} 条`}
            </button>
          ) : null}
        </>
      )}
    </section>
  )
}

function FormulaMode({ formula, cases, includeB }: { formula: FormulaRecord; cases: TrainingCase[]; includeB: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const scoped = casesForFormula(formula.formula_name, cases, includeB)
  const visible = scoped.slice(0, expanded ? scoped.length : DEFAULT_VISIBLE)
  const fallbackClause = formula.related_clauses[0]
  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-paper-line/80 bg-paper-light shadow-card">
        <SectionHeader title="方剂" />
        <FormulaDetail formula={formula} />
      </section>
      <section className="overflow-hidden rounded-2xl border border-paper-line/80 bg-paper-light shadow-card">
        <SectionHeader title="医案" count={scoped.length} />
        {scoped.length === 0 ? (
          <EmptyColumn>
            {fallbackClause ? (
              <>暂无医案，但《伤寒论》第 {fallbackClause} 条有原文。{' '}
                <Link to={clauseHref(fallbackClause)} className="text-cinnabar">去读条文</Link>
              </>
            ) : (
              '暂无匹配医案。'
            )}
          </EmptyColumn>
        ) : (
          <>
            {visible.map((item) => <CaseRow key={item.case_id} item={item} />)}
            {scoped.length > DEFAULT_VISIBLE ? (
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                className="w-full px-4 py-2.5 text-left text-[10px] text-cinnabar"
              >
                {expanded ? '收起' : `查看全部 ${scoped.length} 则`}
              </button>
            ) : null}
          </>
        )}
      </section>
      <ClassicColumn query={formula.formula_name} />
    </>
  )
}

function SymptomMode({
  query,
  formulas,
  cases,
  includeB,
}: {
  query: string
  formulas: FormulaRecord[]
  cases: TrainingCase[]
  includeB: boolean
}) {
  const [formulaExpanded, setFormulaExpanded] = useState(false)
  const [caseExpanded, setCaseExpanded] = useState(false)
  const [bookFilter, setBookFilter] = useState('')
  const formulaHits = useMemo(() => searchFormulasBySymptoms(query, formulas), [query, formulas])
  const caseHit: SymptomCaseHit = useMemo(
    () => casesForSymptoms(query, cases, includeB),
    [query, cases, includeB],
  )
  const books = [...new Set(caseHit.cases.map((item) => item.source_book))]
  const scopedCases = bookFilter
    ? caseHit.cases.filter((item) => item.source_book === bookFilter)
    : caseHit.cases
  const visibleFormulas = formulaHits.slice(0, formulaExpanded ? formulaHits.length : DEFAULT_VISIBLE)
  const visibleCases = scopedCases.slice(0, caseExpanded ? scopedCases.length : DEFAULT_VISIBLE)
  const empty = formulaHits.length === 0 && caseHit.cases.length === 0

  return (
    <>
      {empty ? (
        <section className="md:col-span-3 rounded-2xl border border-amber/25 bg-amber-soft/35 px-4 py-4">
          <p className="text-[11px] leading-relaxed text-ink-soft">
            没有找到匹配结果。已尝试的表述：{caseHit.terms.join('／') || '无'}。
          </p>
          <p className="mt-1 text-[10px] text-ink-faint">建议改搜方名，例如「桂枝汤」。</p>
        </section>
      ) : null}
      <section className="overflow-hidden rounded-2xl border border-paper-line/80 bg-paper-light shadow-card">
        <SectionHeader title="方剂" count={formulaHits.length} action={
          <span className="text-[9px] text-ink-faint">命中 {formulaHits.length} 首方</span>
        } />
        {formulaHits.length === 0 ? (
          <EmptyColumn>没有匹配的方剂。</EmptyColumn>
        ) : (
          <>
            {visibleFormulas.map((hit) => (
              <Link
                key={hit.formula.formula_id}
                to={`/search?q=${encodeURIComponent(hit.formula.formula_name)}&mode=formula`}
                className="block border-b border-paper-line/45 px-4 py-2.5 last:border-0"
              >
                <span className="font-serif text-[13px] text-ink">{hit.formula.formula_name}</span>
                <span className="mt-0.5 block text-[10px] text-ink-faint">
                  {hit.matched.join('、')} · {hit.formula.core_pathogenesis}
                </span>
              </Link>
            ))}
            {formulaHits.length > DEFAULT_VISIBLE ? (
              <button
                type="button"
                onClick={() => setFormulaExpanded((value) => !value)}
                className="w-full px-4 py-2.5 text-left text-[10px] text-cinnabar"
              >
                {formulaExpanded ? '收起' : `查看全部 ${formulaHits.length} 首`}
              </button>
            ) : null}
          </>
        )}
      </section>
      <section className="overflow-hidden rounded-2xl border border-paper-line/80 bg-paper-light shadow-card">
        <SectionHeader title="医案" count={caseHit.cases.length} />
        <div className="border-b border-paper-line/50 px-4 py-2 text-[9px] text-ink-faint">
          已按 {caseHit.terms.join('／') || '无'} 搜索
        </div>
        {caseHit.cases.length > 20 ? (
          <div className="border-b border-paper-line/50 px-4 py-2">
            <select
              aria-label="按书筛选"
              value={bookFilter}
              onChange={(event) => setBookFilter(event.target.value)}
              className="min-h-8 rounded-full border border-paper-line bg-paper px-2.5 text-[10px] text-ink-soft"
            >
              <option value="">按书筛选：全部</option>
              {books.map((book) => <option key={book} value={book}>{book}</option>)}
            </select>
          </div>
        ) : null}
        {scopedCases.length === 0 ? (
          <EmptyColumn>没有匹配医案。</EmptyColumn>
        ) : (
          <>
            {visibleCases.map((item) => <CaseRow key={item.case_id} item={item} />)}
            {scopedCases.length > DEFAULT_VISIBLE ? (
              <button
                type="button"
                onClick={() => setCaseExpanded((value) => !value)}
                className="w-full px-4 py-2.5 text-left text-[10px] text-cinnabar"
              >
                {caseExpanded ? '收起' : `查看全部 ${scopedCases.length} 则`}
              </button>
            ) : null}
          </>
        )}
      </section>
      <ClassicColumn query={query} />
    </>
  )
}

export function SearchPage() {
  const { data, records, error } = useTrainingData()
  const [params, setParams] = useSearchParams()
  const initialQuery = params.get('q') ?? ''
  const modeParam = params.get('mode')
  const initialMode: 'auto' | 'formula' | 'symptom' =
    modeParam === 'formula' || modeParam === 'symptom' ? modeParam : 'auto'
  const [input, setInput] = useState(initialQuery)
  const [query, setQuery] = useState(initialQuery)
  const [modeChoice, setModeChoice] = useState<'auto' | 'formula' | 'symptom'>(initialMode)
  const [formulas, setFormulas] = useState<FormulaRecord[]>([])
  const [history, setHistory] = useState<string[]>(() => loadSearchHistory())
  const inputRef = useRef<HTMLInputElement>(null)
  const includeB = params.get('b') === '1'

  useEffect(() => {
    loadFormulas().then(setFormulas).catch(() => setFormulas([]))
  }, [])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(input.trim())
      const updated = new URLSearchParams(params)
      if (input.trim()) updated.set('q', input.trim())
      else updated.delete('q')
      if (modeChoice !== 'auto') updated.set('mode', modeChoice)
      else updated.delete('mode')
      if (includeB) updated.set('b', '1')
      else updated.delete('b')
      setParams(updated, { replace: true })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [input, includeB, modeChoice, params, setParams])

  useEffect(() => {
    if (query) setHistory(pushSearchHistory(query))
  }, [query])

  const matchedFormula = useMemo(() => matchFormula(query, formulas), [query, formulas])
  const mode = modeChoice === 'auto' ? (matchedFormula ? 'formula' : 'symptom') : modeChoice
  const recommendation = useMemo(
    () => (data ? frequentFormulas(records, data.cases, formulas).slice(0, 8) : []),
    [data, records, formulas],
  )

  const choose = (value: string) => {
    setInput(value)
    setQuery(value.trim())
    inputRef.current?.focus()
  }

  if (error) {
    return (
      <AppShell showNav={false}>
        <div className="px-5 pt-8">
          <p className="rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3 text-[11px] text-ink-soft">
            数据加载失败，请返回后重试。
          </p>
          <Link to="/train" className="mt-3 inline-block text-[11px] text-cinnabar">返回医案学习</Link>
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell showNav={false}>
      <header className="sticky top-0 z-10 border-b border-paper-line/60 bg-paper/95 px-4 pb-3 pt-4 backdrop-blur">
        <div className="flex items-center gap-2">
          <Link
            to="/train"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回医案学习"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="relative min-w-0 flex-1">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="搜方名、症状或条文…"
              aria-label="全局搜索"
              className="min-h-11 w-full rounded-full border border-paper-line/80 bg-paper-light pl-9 pr-3 text-[13px] text-ink outline-none focus:border-cinnabar/40 focus:ring-2 focus:ring-cinnabar/10"
            />
          </div>
        </div>
        {query ? (
          <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-ink-faint">
            <span>
              正在按「{mode === 'formula' ? '方剂' : '症状'}」搜索
            </span>
            <button
              type="button"
              onClick={() => {
                setModeChoice(mode === 'formula' ? 'symptom' : 'formula')
              }}
              className="text-cinnabar"
            >
              切换为{mode === 'formula' ? '症状' : '方剂'}
            </button>
          </div>
        ) : null}
      </header>

      <main className="flex-1 px-4 pb-8">
        {!AI_ENABLED ? (
          <p className="mt-3 rounded-2xl border border-paper-line/70 bg-paper px-3 py-2 text-[10px] leading-relaxed text-ink-faint">
            {AI_DISABLED_NOTICE}
          </p>
        ) : null}
        {!query ? (
          <div className="mt-4 space-y-4">
            <section>
              <h2 className="text-[10px] tracking-[0.18em] text-ink-faint">最近搜过</h2>
              {history.length === 0 ? (
                <p className="mt-2 text-[11px] text-ink-faint">还没有搜索记录</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {history.map((item) => (
                    <span key={item} className="inline-flex items-center gap-1 rounded-full border border-paper-line/80 bg-paper-light px-2.5 py-1 text-[10px] text-ink-soft">
                      <button type="button" onClick={() => choose(item)}>{item}</button>
                      <button
                        type="button"
                        onClick={() => setHistory(removeSearchHistory(item))}
                        aria-label={`删除搜索记录 ${item}`}
                        className="text-ink-faint"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </section>
            <section>
              <h2 className="text-[10px] tracking-[0.18em] text-ink-faint">常用方剂</h2>
              <p className="mt-1 text-[9px] text-ink-faint">按训练使用频次排序</p>
              {recommendation.length === 0 ? (
                <p className="mt-2 text-[11px] text-ink-faint">还没有医案学习记录，先搜一个方名吧。</p>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {recommendation.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => choose(name)}
                      className="rounded-xl border border-paper-line/80 bg-paper-light px-3 py-2 text-left font-serif text-[12px] text-ink-soft"
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : mode === 'formula' && matchedFormula ? (
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <FormulaMode formula={matchedFormula} cases={data?.cases ?? []} includeB={includeB} />
          </div>
        ) : mode === 'formula' ? (
          <div className="mt-6 rounded-2xl border border-amber/25 bg-amber-soft/35 px-4 py-4 text-[11px] text-ink-soft">
            没有找到「{query}」这个方名。试试症状，或切换到症状模式。
          </div>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <SymptomMode
              query={query}
              formulas={formulas}
              cases={data?.cases ?? []}
              includeB={includeB}
            />
          </div>
        )}
      </main>
    </AppShell>
  )
}
