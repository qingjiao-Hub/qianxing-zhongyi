import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { IconChevronLeft } from '../components/Icons'
import { OriginalTextBlock } from '../components/OriginalTextBlock'
import {
  findFormula,
  formulaSourceLabel,
  formulaSourceLink,
  type FormulaSource,
} from '../lib/formulaClaims'
import { findClaimMatch, limitToReveal } from '../lib/claimJump'
import { originalRowsForFormula } from '../lib/originalLinks'

function SourceRow({ source }: { source: FormulaSource }) {
  const link = formulaSourceLink(source)
  const body = (
    <>
      <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5 text-[8px] text-ink-soft">
        {formulaSourceLabel(source)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[10px] text-ink-soft">
          {source.book}
          {source.author ? ` · ${source.author}` : ''}
          {source.variant ? ` · ${source.variant}` : source.formula ? ` · ${source.formula}` : ''}
        </span>
        {source.quote ? (
          <span className="mt-0.5 line-clamp-2 block font-serif text-[10px] leading-relaxed text-ink-faint">
            {source.quote}
          </span>
        ) : null}
      </span>
      {link ? <span className="shrink-0 text-[9px] text-cinnabar">原文</span> : null}
    </>
  )
  return link ? (
    <Link
      to={link}
      className="flex items-start gap-2 rounded-xl border border-paper-line/60 bg-paper px-2.5 py-2"
    >
      {body}
    </Link>
  ) : (
    <div className="flex items-start gap-2 rounded-xl border border-paper-line/60 bg-paper px-2.5 py-2">
      {body}
    </div>
  )
}

export function FormulaDetailPage() {
  const { formulaName = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const query = (params.get('q') ?? '').trim()
  const formula = findFormula(formulaName)
  const match = findClaimMatch(formula?.claims ?? [], query)
  const goBack = () => {
    if (location.key !== 'default') navigate(-1)
    else navigate('/study/formulas')
  }
  const [visibleClaims, setVisibleClaims] = useState(() =>
    limitToReveal(match.index, 25, 25),
  )
  const [openClaims, setOpenClaims] = useState<Set<number>>(
    () => new Set(match.index >= 0 ? [match.index] : [0, 1, 2]),
  )
  const matchRef = useRef<HTMLElement | null>(null)

  // 从症状/病名搜索点进来时，直接落到命中的那条主治。
  useEffect(() => {
    if (match.index < 0) return
    setVisibleClaims((value) => Math.max(value, limitToReveal(match.index, 25, 25)))
    setOpenClaims((current) => {
      if (current.has(match.index)) return current
      const next = new Set(current)
      next.add(match.index)
      return next
    })
    const timer = window.setTimeout(() => {
      matchRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [match.index, query, formulaName])

  const toggleClaim = (index: number) => {
    setOpenClaims((current) => {
      const next = new Set(current)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  if (!formula) {
    return (
      <AppShell showNav={false}>
        <p className="m-10 text-center text-[11px] text-ink">没有找到这首方剂</p>
        <button type="button" onClick={goBack} className="block w-full text-center text-[11px] text-cinnabar">返回方剂列表</button>
      </AppShell>
    )
  }

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goBack}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回方剂列表"
          >
            <IconChevronLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-[0.22em] text-ink-faint">FORMULA ACTIONS</p>
            <h1 className="mt-0.5 font-serif text-[20px] font-semibold text-ink">{formula.name}</h1>
          </div>
        </div>
        <p className="mt-2 line-clamp-2 text-[10px] leading-relaxed text-ink-faint">
          组成：{formula.ingredients.join(' · ') || '原方组成未载'}
        </p>
        <p className="mt-1 text-[10px] text-ink-faint">
          {formula.claims.length} 条主治 · 加减方也归入本方
        </p>
      </header>

      <main className="flex-1 px-4 pb-8 pt-3">
        <OriginalTextBlock title="原典对照" rows={originalRowsForFormula(formula.name)} />
        {formula.claims.length === 0 ? (
          <p className="mt-10 text-center text-[11px] text-ink-faint">
            这首方暂时没有可回溯的主治记录。
          </p>
        ) : (
          <div className="space-y-2">
            {formula.claims.slice(0, visibleClaims).map((claim, index) => {
              const open = openClaims.has(index)
              const isMatch = index === match.index
              return (
                <section
                  key={claim.target}
                  ref={isMatch ? matchRef : undefined}
                  className={`rounded-2xl border bg-paper-light px-4 py-3 shadow-card ${
                    isMatch
                      ? 'border-amber ring-2 ring-amber/40'
                      : 'border-paper-line/80'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleClaim(index)}
                    className="flex w-full items-center justify-between gap-2 text-left"
                    aria-expanded={open}
                  >
                    <span className="min-w-0 font-serif text-[13px] font-medium text-ink">
                      {claim.target}
                    </span>
                    <span className="shrink-0 rounded-full bg-amber-soft px-1.5 py-0.5 text-[9px] text-amber">
                      {claim.sources.length} 个来源
                    </span>
                  </button>
                  {open ? (
                    <div className="mt-2 space-y-1.5 border-t border-paper-line/50 pt-2">
                      {claim.sources.map((source, sourceIndex) => (
                        <SourceRow key={`${claim.target}-${sourceIndex}-${source.book}`} source={source} />
                      ))}
                    </div>
                  ) : null}
                </section>
              )
            })}
            {formula.claims.length > visibleClaims ? (
              <button
                type="button"
                onClick={() => setVisibleClaims((value) => value + 25)}
                className="w-full rounded-full border border-paper-line bg-paper px-4 py-2 text-[10px] text-ink-soft"
              >
                加载更多（已显示 {visibleClaims}/{formula.claims.length}）
              </button>
            ) : null}
          </div>
        )}
      </main>
    </AppShell>
  )
}
