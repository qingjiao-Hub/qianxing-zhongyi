import { Link, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { IconChevronLeft, IconInfo } from '../components/Icons'
import { IncludeBSwitch, TrainingDataFallbackNotice } from '../components/TrainingUI'
import { useTrainingData } from '../hooks/useTrainingData'
import { buildCrossTable, isSixChannelVerified, visibleCases } from '../lib/training'
import { loadResearchReadCount } from '../lib/research'

export function TrainStatsPage() {
  const { data, error } = useTrainingData()
  const [params, setParams] = useSearchParams()
  const includeB = params.get('b') === '1'
  const cases = data ? visibleCases(data.cases, includeB, true) : []
  const allCases = data?.cases ?? []
  const sixChannelVerified = data ? isSixChannelVerified(data.cases) : false
  const table = data ? buildCrossTable(cases) : null
  const researchCount = loadResearchReadCount()

  return (
    <AppShell>
      <header className="px-5 pb-2 pt-6">
        <div className="flex items-center gap-2">
          <Link
            to="/train"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回医案学习"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-[0.3em] text-ink-faint">CASE · STATS</p>
            <h1 className="mt-0.5 font-serif text-[22px] font-semibold tracking-wide text-ink">
              交叉表
            </h1>
          </div>
          <IncludeBSwitch
            checked={includeB}
            onChange={(next) => {
              const updated = new URLSearchParams(params)
              if (next) updated.set('b', '1')
              else updated.delete('b')
              setParams(updated)
            }}
          />
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
          行＝大类，列＝六经。默认只统计 A 级；点单元格进入对应筛选。
        </p>
      </header>

      <main className="flex-1 px-5 pb-8">
        <TrainingDataFallbackNotice data={data} />
        {error ? (
          <p className="mt-4 rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3 text-[11px] text-ink-soft">
            {error}
          </p>
        ) : null}

        {!data && !error ? (
          <p className="mt-10 text-center text-[10px] text-ink-faint">正在载入…</p>
        ) : null}

        {table ? (
          <>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-2xl border border-paper-line/80 bg-paper-light px-3 py-2.5">
                <p className="text-[9px] text-ink-faint">A 级口径</p>
                <p className="mt-0.5 font-serif text-[19px] text-ink">
                  {visibleCases(allCases, false, true).length}
                  <span className="ml-1 text-[10px] font-sans text-ink-faint">案</span>
                </p>
              </div>
              <div className="rounded-2xl border border-amber/25 bg-amber-soft/35 px-3 py-2.5">
                <p className="text-[9px] text-amber">全部口径</p>
                <p className="mt-0.5 font-serif text-[19px] text-ink">
                  {allCases.length}
                  <span className="ml-1 text-[10px] font-sans text-ink-faint">案</span>
                </p>
              </div>
            </div>

            <div className="mt-2 rounded-xl border border-jade/25 bg-jade-soft/35 px-3 py-2 text-[10px] text-jade">
              已研读 {researchCount} 篇（多诊案）
            </div>

            <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-paper-deep/55 px-3 py-2 text-[10px] text-ink-faint">
              <IconInfo className="h-3.5 w-3.5 shrink-0" />
              当前口径：{includeB ? '全部样本（含未校 B）' : 'A 级样本'}
              <span className="ml-auto font-medium text-ink-soft">{table.grandTotal} 案</span>
            </div>

            <div className="mt-3 overflow-x-auto rounded-2xl border border-paper-line/80 bg-paper-light shadow-card">
              <table className="min-w-[660px] w-full border-collapse text-[10px]">
                <thead>
                  <tr className="border-b border-paper-line/70 bg-paper-deep/45 text-ink-soft">
                    <th className="sticky left-0 z-10 min-w-[92px] bg-paper-deep/45 px-2.5 py-2.5 text-left font-medium">
                      大类 / 六经
                      {sixChannelVerified ? null : <span className="ml-1 text-[9px] font-normal text-ink-faint">待校验</span>}
                    </th>
                    {table.channels.map((channel) => (
                      <th key={channel} className="px-2 py-2.5 text-center font-medium">
                        {channel}
                      </th>
                    ))}
                    <th className="px-2 py-2.5 text-center font-medium">合计</th>
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row) => (
                    <tr key={row.category} className="border-b border-paper-line/50 last:border-0">
                      <th className="sticky left-0 z-10 bg-paper-light px-2.5 py-2 text-left font-serif font-medium text-ink">
                        {row.category}
                      </th>
                      {table.channels.map((channel) => (
                        <td key={channel} className="px-1 py-1.5 text-center">
                          <Link
                            to={`/train?view=list&category=${encodeURIComponent(row.category)}&channel=${encodeURIComponent(channel)}${includeB ? '&b=1' : ''}`}
                            className="mx-auto flex min-h-7 min-w-7 items-center justify-center rounded-md text-ink-soft transition hover:bg-cinnabar-soft/60 hover:text-cinnabar"
                          >
                            {row.cells[channel] || '·'}
                          </Link>
                        </td>
                      ))}
                      <td className="px-2 py-2 text-center font-medium text-ink">{row.total}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-paper-line/80 bg-paper-deep/45 font-medium text-ink">
                    <th className="sticky left-0 z-10 bg-paper-deep/45 px-2.5 py-2.5 text-left">合计</th>
                    {table.channels.map((channel) => (
                      <td key={channel} className="px-2 py-2.5 text-center">{table.totals[channel]}</td>
                    ))}
                    <td className="px-2 py-2.5 text-center text-cinnabar">{table.grandTotal}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="mt-2 text-[9px] text-ink-faint">
              {sixChannelVerified
                ? '六经标签已校验。所有数字均由当前题库动态计算。'
                : '六经标签未经校验，分布仅供参考。所有数字均由当前题库动态计算。'}
            </p>
          </>
        ) : null}
      </main>
    </AppShell>
  )
}
