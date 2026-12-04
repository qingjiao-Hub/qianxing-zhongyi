import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import {
  IconAlert,
  IconChevronLeft,
  IconChevronRight,
  IconScroll,
} from '../components/Icons'
import { cn } from '../lib/cn'
import {
  CASE_STEP_COUNT,
  averageScore,
  countPracticed,
  loadCaseProgress,
  type CaseProgress,
} from '../lib/caseProgress'
import { loadMedicalCases, type MedicalCase } from '../lib/medicalCases'

function StatusPill({ record }: { record?: { bestScore: number; attempts: number } }) {
  if (!record) {
    return (
      <span className="shrink-0 rounded-full border border-paper-line/80 bg-paper px-2 py-0.5 text-[9px] text-ink-faint">
        未还原
      </span>
    )
  }
  const perfect = record.bestScore >= CASE_STEP_COUNT
  return (
    <span
      className={cn(
        'shrink-0 rounded-full px-2 py-0.5 text-[9px] font-medium',
        perfect ? 'bg-jade-soft text-jade' : 'bg-amber-soft text-amber',
      )}
    >
      {record.bestScore}/{CASE_STEP_COUNT}
      {record.attempts > 1 ? ` · ${record.attempts} 次` : ''}
    </span>
  )
}

export function CasesPage() {
  const [cases, setCases] = useState<MedicalCase[] | null>(null)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState<CaseProgress>(() => loadCaseProgress())

  useEffect(() => {
    let active = true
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

  useEffect(() => {
    setProgress(loadCaseProgress())
  }, [])

  const practiced = countPracticed(progress)
  const total = cases?.length ?? 0
  const average = averageScore(progress)

  return (
    <AppShell>
      <header className="px-5 pb-2 pt-6">
        <div className="flex items-center gap-2">
          <Link
            to="/study"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回学习"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <p className="text-[9px] tracking-[0.3em] text-ink-faint">CASE STUDY</p>
            <h1 className="mt-0.5 font-serif text-[22px] font-semibold tracking-wide text-ink">
              医案还原
            </h1>
          </div>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
          取历代医案原文，只给主诉与四诊，自己走一遍「六经定位 → 病机推演 → 方证对应」，最后再对原文。
        </p>
      </header>

      <main className="flex flex-1 flex-col px-5 pb-8">
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-jade/20 bg-jade-soft/40 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-jade text-paper-light">
              <IconScroll className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-medium text-ink">
                已还原 {practiced}/{total || '—'} 则
              </p>
              <p className="mt-0.5 text-[9px] text-ink-faint">
                {practiced > 0
                  ? `三步平均最好成绩 ${average.toFixed(1)}/${CASE_STEP_COUNT}`
                  : '尚未开始，先从太阳病一案入手'}
              </p>
            </div>
          </div>
        </div>

        {error ? (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3">
            <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-cinnabar" />
            <p className="text-[11px] leading-relaxed text-ink-soft">{error}</p>
          </div>
        ) : null}

        {!cases && !error ? (
          <div className="mt-10 flex flex-col items-center gap-2 text-ink-faint">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-paper-line border-t-cinnabar" />
            <p className="text-[10px]">正在载入医案…</p>
          </div>
        ) : null}

        <ul className="mt-3 space-y-2.5">
          {(cases ?? []).map((item, index) => {
            const record = progress.records[item.case_id]
            return (
              <li key={item.case_id}>
                <Link
                  to={`/cases/${item.case_id}`}
                  className="flex items-start gap-3 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3.5 shadow-card transition active:scale-[0.995]"
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper-deep/70 font-serif text-[12px] font-semibold text-ink-soft">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 block font-serif text-[14px] leading-snug text-ink">
                      {item.chief_complaint}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-[9px] text-ink-faint">
                        {item.source_book} · {item.source_chapter}
                      </span>
                      {record ? (
                        <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5 text-[9px] text-ink-soft">
                          {item.six_channel}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1.5">
                    <StatusPill record={record} />
                    <IconChevronRight className="h-3.5 w-3.5 text-ink-faint" />
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>

        <p className="mt-4 rounded-2xl border border-dashed border-paper-line bg-paper-light/40 px-4 py-3 text-[10px] leading-relaxed text-ink-faint">
          医案原文仅供学习，不构成任何诊疗建议。还原记录只保存在本机浏览器。
        </p>
      </main>
    </AppShell>
  )
}
