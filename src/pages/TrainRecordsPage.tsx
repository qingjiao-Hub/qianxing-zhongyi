import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { IconChevronLeft, IconInfo, IconSparkle } from '../components/Icons'
import { useTrainingData } from '../hooks/useTrainingData'
import { TRAINING_CHANNELS, firstSentence, isSixChannelVerified, type TrainingCase } from '../lib/training'
import type { TrainingRecord } from '../lib/trainingRecords'
import { loadDrillRecords } from '../lib/drillRecords'
import { cn } from '../lib/cn'

const DIMENSIONS = ['位置', '病性', '病机', '方药', '思路'] as const

function dayKey(value: string): string {
  return value.slice(0, 10)
}

function average(values: number[]): number {
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : 0
}

function weekKey(value: string): string {
  const date = new Date(value)
  const offset = (date.getDay() + 6) % 7
  date.setDate(date.getDate() - offset)
  return date.toISOString().slice(0, 10)
}

function Trend({ records }: { records: TrainingRecord[] }) {
  const [mode, setMode] = useState<'day' | 'week'>('day')
  const points = useMemo(() => {
    const grouped = new Map<string, number[]>()
    for (const record of records) {
      const key = mode === 'day' ? dayKey(record.at) : weekKey(record.at)
      const list = grouped.get(key) ?? []
      list.push(record.score.total)
      grouped.set(key, list)
    }
    return [...grouped.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([date, scores]) => ({ date, value: average(scores), count: scores.length }))
  }, [mode, records])
  if (points.length === 0) return null
  const max = 10
  return (
    <section className="mt-3 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif text-[15px] font-semibold text-ink">分数趋势</h2>
        <div className="flex gap-1 rounded-full bg-paper p-0.5">
          {(['day', 'week'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              className={cn(
                'rounded-full px-2 py-1 text-[9px]',
                mode === value ? 'bg-cinnabar text-paper-light' : 'text-ink-faint',
              )}
            >
              {value === 'day' ? '按天' : '按周'}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 flex h-24 items-end gap-1.5">
        {points.map((point) => (
          <div key={point.date} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className="text-[8px] tabular-nums text-ink-faint">{point.value.toFixed(1)}</span>
            <span
              className="w-full rounded-t bg-cinnabar/65"
              style={{ height: `${Math.max(4, (point.value / max) * 72)}px` }}
              title={`${point.date} · ${point.count} 次`}
            />
            <span className="truncate text-[7px] text-ink-faint">{point.date.slice(5)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

function RecordDetail({
  record,
  item,
  positionScored,
}: {
  record: TrainingRecord
  item?: TrainingCase
  positionScored: boolean
}) {
  return (
    <div className="mt-3 space-y-3 border-t border-paper-line/60 pt-3 text-[11px]">
      <div className="rounded-xl bg-paper px-3 py-2">
        <p className="text-[9px] text-ink-faint">你写的五段</p>
        <div className="mt-2 space-y-1.5">
          {DIMENSIONS.map((dimension) => (
            <p key={dimension} className="leading-relaxed text-ink-soft">
              <span className="text-cinnabar">{dimension}：</span>
              {record.answers?.[dimension] || '未填写'}
            </p>
          ))}
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {DIMENSIONS.map((dimension) => (
          <div key={dimension} className="rounded-xl bg-paper px-3 py-2">
            <p className="flex items-center justify-between text-[9px] text-ink-faint">
              <span>{dimension}{dimension === '位置' && !positionScored ? '（不计分）' : ''}</span>
              <span className="font-medium text-ink-soft">{record.score[dimension]}</span>
            </p>
            <p className="mt-1 leading-relaxed text-ink-soft">{record.reasons[dimension] || '无'}</p>
          </div>
        ))}
      </div>
      {!positionScored ? (
        <p className="text-[9px] text-ink-faint">病位暂不计分：六经标签正在重建</p>
      ) : null}
      <div className="rounded-xl bg-paper px-3 py-2 leading-relaxed text-ink-soft">
        <p className="text-[9px] text-ink-faint">追问回答</p>
        <p className="mt-1">{record.reply || '未完成追问'}</p>
      </div>
      {record.unsure ? <p className="text-[10px] text-ink-faint">最不确定：{record.unsure}</p> : null}
      {item ? (
        <div className="rounded-xl border border-paper-line/70 bg-paper px-3 py-2">
          <p className="text-[9px] text-ink-faint">原案</p>
          <p className="mt-1 font-serif leading-relaxed text-ink">{item.original_text}</p>
          <p className="mt-2 text-[10px] text-ink-faint">辨证：{item.pattern}</p>
          <p className="text-[10px] text-ink-faint">用方：{item.formula || item.formula_primary}</p>
        </div>
      ) : null}
    </div>
  )
}

export function TrainRecordsPage() {
  const { data, records, error } = useTrainingData()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [drillExpanded, setDrillExpanded] = useState<string | null>(null)
  const drillRecords = loadDrillRecords()
  const sixChannelVerified = data ? isSixChannelVerified(data.cases) : false
  const caseById = useMemo(
    () => new Map((data?.cases ?? []).map((item) => [item.case_id, item])),
    [data],
  )
  const openBook = records.filter((record) => record.openBook).length
  const completed = records.filter((record) => record.completed).length
  const channelStats = TRAINING_CHANNELS.map((channel) => {
    const scores = records
      .filter((record) => caseById.get(record.caseId)?.six_channel === channel)
      .map((record) => record.score.total)
    return { channel, count: scores.length, average: average(scores) }
  }).filter((entry) => entry.count > 0)

  return (
    <AppShell>
      <header className="px-5 pb-2 pt-6">
        <div className="flex items-center gap-2">
          <Link
            to="/train"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回训练"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-[0.3em] text-ink-faint">TRAIN · RECORDS</p>
            <h1 className="mt-0.5 font-serif text-[22px] font-semibold tracking-wide text-ink">
              训练记录
            </h1>
          </div>
          <Link to="/train/stats" className="text-[10px] text-ink-faint">交叉表</Link>
        </div>
      </header>

      <main className="flex-1 px-5 pb-8">
        {error ? (
          <p className="mt-4 rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3 text-[11px] text-ink-soft">
            {error}
          </p>
        ) : null}

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-paper-line/80 bg-paper-light px-3 py-2.5">
            <p className="text-[9px] text-ink-faint">总记录</p>
            <p className="mt-0.5 font-serif text-[19px] text-ink">{records.length}</p>
          </div>
          <div className="rounded-2xl border border-paper-line/80 bg-paper-light px-3 py-2.5">
            <p className="text-[9px] text-ink-faint">开卷比例</p>
            <p className="mt-0.5 font-serif text-[19px] text-ink">
              {records.length ? `${Math.round((openBook / records.length) * 100)}%` : '—'}
            </p>
          </div>
          <div className="rounded-2xl border border-paper-line/80 bg-paper-light px-3 py-2.5">
            <p className="text-[9px] text-ink-faint">未完成比例</p>
            <p className="mt-0.5 font-serif text-[19px] text-ink">
              {records.length ? `${Math.round(((records.length - completed) / records.length) * 100)}%` : '—'}
            </p>
          </div>
        </div>

        <Trend records={records} />

        {channelStats.length > 0 ? (
          <section className="mt-3 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
            <h2 className="font-serif text-[15px] font-semibold text-ink">
              各六经平均分 {sixChannelVerified ? null : <span className="text-[9px] font-normal text-ink-faint">待校验</span>}
            </h2>
            {!sixChannelVerified ? (
              <p className="mt-1 text-[9px] text-ink-faint">按待校验标签分组，仅供参考</p>
            ) : null}
            <div className="mt-2 flex flex-wrap gap-2">
              {channelStats.map((entry) => (
                <span key={entry.channel} className="rounded-full bg-paper-deep/60 px-2.5 py-1 text-[10px] text-ink-soft">
                  {entry.channel} {entry.average.toFixed(1)} · {entry.count} 次
                </span>
              ))}
            </div>
          </section>
        ) : null}

        <div className="mt-3 flex gap-2 rounded-xl bg-paper-deep/55 px-3 py-2 text-[10px] text-ink-faint">
          <IconInfo className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          记录保存在本机；开卷、提示和未完成均单独标记。
        </div>

        {drillRecords.length > 0 ? (
          <section className="mt-3 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
            <h2 className="font-serif text-[15px] font-semibold text-ink">鉴别训练判定</h2>
            <p className="mt-1 text-[9px] text-ink-faint">一症多机 / 一机多症 · 可回看答案与判定</p>
            <div className="mt-2 space-y-2">
              {drillRecords.slice(0, 20).map((record) => {
                const key = `${record.mode}-${record.drillId}-${record.at}`
                const open = drillExpanded === key
                return (
                  <article key={key} className="rounded-xl bg-paper px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setDrillExpanded(open ? null : key)}
                      className="flex w-full items-start justify-between gap-2 text-left"
                    >
                      <span className="min-w-0">
                        <span className="text-[9px] text-cinnabar">
                          {record.mode === 'one-symptom' ? '一症多机' : '一机多症'}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-ink-soft">
                          {record.question}
                        </span>
                      </span>
                      <span className="shrink-0 text-[9px] text-ink-faint">
                        {new Date(record.at).toLocaleDateString('zh-CN')}
                      </span>
                    </button>
                    {open ? (
                      <div className="mt-2 space-y-1.5 border-t border-paper-line/50 pt-2 text-[10px] leading-relaxed text-ink-soft">
                        <p><span className="text-ink-faint">你的答案：</span>{record.answer || '（留空）'}</p>
                        <p><span className="text-ink-faint">判定：</span>{record.judgement || '判定暂不可用'}</p>
                        <p className="text-[9px] text-ink-faint">
                          {record.viewedAnswer ? '已看经典答案' : '未看经典答案'}
                        </p>
                      </div>
                    ) : null}
                  </article>
                )
              })}
            </div>
          </section>
        ) : null}

        <div className="mt-3 space-y-2">
          {records.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-paper-line/80 bg-paper-light px-5 py-8 text-center">
              <IconSparkle className="mx-auto h-5 w-5 text-ink-faint" />
              <p className="mt-2 font-serif text-[15px] text-ink">还没有训练记录</p>
              <Link to="/train" className="mt-2 inline-block text-[11px] text-cinnabar">去训练</Link>
            </div>
          ) : null}
          {records.map((record) => {
            const item = caseById.get(record.caseId)
            const expandedRow = expanded === `${record.caseId}-${record.at}`
            return (
              <article
                key={`${record.caseId}-${record.at}`}
                className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3 shadow-card"
              >
                <button
                  type="button"
                  onClick={() => setExpanded(expandedRow ? null : `${record.caseId}-${record.at}`)}
                  className="flex w-full items-start justify-between gap-3 text-left"
                >
                  <span className="min-w-0">
                    <span className="block text-[10px] text-ink-faint">
                      {new Date(record.at).toLocaleString('zh-CN', { hour12: false })}
                    </span>
                    <span className="mt-0.5 block truncate font-serif text-[14px] text-ink">
                      {item ? firstSentence(item.chief_complaint) : record.caseId}
                    </span>
                    <span className="mt-1 flex flex-wrap gap-1.5 text-[9px] text-ink-faint">
                      <span>{item?.six_channel ?? '未归'}</span>
                      <span>{item?.source_book ?? '医案'}</span>
                      {record.openBook ? <span className="text-amber">开卷</span> : null}
                      {record.hintUsed ? <span className="text-amber">用了提示</span> : null}
                      {!record.completed ? <span className="text-cinnabar">未完成</span> : null}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="font-serif text-[20px] text-ink">{record.score.total}</span>
                    <span className="block text-[9px] text-ink-faint">/ {sixChannelVerified ? 10 : 8}</span>
                  </span>
                </button>
                {expandedRow ? <RecordDetail record={record} item={item} positionScored={sixChannelVerified} /> : null}
              </article>
            )
          })}
        </div>
      </main>
    </AppShell>
  )
}
