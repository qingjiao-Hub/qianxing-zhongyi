import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { IconChevronLeft, IconSearch } from '../components/Icons'
import { HERB_CLAIMS, searchHerbs } from '../lib/herbClaims'

export function HerbListPage() {
  // 搜索词放在 URL 里：点进药物再返回，列表还停在原来的筛选结果上。
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const [limit, setLimit] = useState(60)
  const herbs = useMemo(() => searchHerbs(query), [query])

  const updateQuery = (value: string) => {
    const next = new URLSearchParams(params)
    if (value.trim()) next.set('q', value)
    else next.delete('q')
    setParams(next, { replace: true })
  }

  useEffect(() => {
    setLimit(60)
  }, [query])

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <Link
            to="/study"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回学习"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-[0.22em] text-ink-faint">HERB ACTIONS</p>
            <h1 className="mt-0.5 font-serif text-[18px] font-semibold text-ink">药物作用</h1>
          </div>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
          {HERB_CLAIMS.totals.herbs} 味 · {HERB_CLAIMS.totals.claims} 条主治 · 点开看谁说的、原文在哪
        </p>
        <label className="mt-3 flex min-h-10 items-center gap-2 rounded-xl border border-paper-line/80 bg-paper-light px-3">
          <IconSearch className="h-4 w-4 shrink-0 text-ink-faint" />
          <input
            type="search"
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="搜药名、别名，或症状病名"
            aria-label="搜药物"
            className="min-w-0 flex-1 bg-transparent py-2 text-[12px] text-ink outline-none"
          />
        </label>
      </header>

      <main className="flex-1 px-4 pb-8 pt-3">
        <p className="mb-2 text-[9px] text-ink-faint">{herbs.length} 味药</p>
        <div className="space-y-2">
          {herbs.slice(0, limit).map((herb) => (
            <Link
              key={herb.id}
              to={`/study/herbs/${encodeURIComponent(herb.id)}${
                query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''
              }`}
              className="block rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3 shadow-card"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-serif text-[15px] font-semibold text-ink">{herb.name}</p>
                  {herb.aliases.length > 0 ? (
                    <p className="mt-0.5 truncate text-[9px] text-ink-faint">
                      别名：{herb.aliases.slice(0, 4).join('、')}
                    </p>
                  ) : null}
                </div>
                <span className="shrink-0 rounded-full bg-jade-soft px-2 py-0.5 text-[9px] text-jade">
                  {herb.claims.length} 条
                </span>
              </div>
              {herb.claims.length > 0 ? (
                <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-ink-soft">
                  {herb.claims.slice(0, 4).map((claim) => claim.target).join(' · ')}
                </p>
              ) : (
                <p className="mt-2 text-[10px] text-ink-faint">暂无主治记录</p>
              )}
            </Link>
          ))}
        </div>
        {herbs.length > limit ? (
          <button
            type="button"
            onClick={() => setLimit((value) => value + 60)}
            className="mt-3 w-full rounded-full border border-paper-line bg-paper px-4 py-2 text-[10px] text-ink-soft"
          >
            加载更多（已显示 {Math.min(limit, herbs.length)}/{herbs.length}）
          </button>
        ) : null}
        {herbs.length === 0 ? (
          <p className="mt-10 text-center text-[11px] text-ink-faint">
            没有找到「{query}」，试试更短的药名或症状。
          </p>
        ) : null}
      </main>
    </AppShell>
  )
}
