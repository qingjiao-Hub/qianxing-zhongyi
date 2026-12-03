import type { StatusKey } from '../types'
import { Link } from 'react-router-dom'
import { useStudy } from '../context/StudyContext'
import { useBooks } from '../context/BooksContext'
import {
  getDueCount,
  getLearnedCount,
  getStatusKey,
  getStreak,
  getTodayCompleted,
} from '../lib/scheduler'
import { formatMonthDay, relativeDueLabel, todayKey } from '../lib/date'
import { cn } from '../lib/cn'
import { AppShell } from '../components/AppShell'
import { Disclaimer } from '../components/Disclaimer'
import { ProgressBar } from '../components/ProgressBar'
import { Seal } from '../components/Seal'
import { StatusPill } from '../components/StatusPill'
import { SectionHeading, StatTile } from '../components/UI'
import { WeeklyChart } from '../components/WeeklyChart'
import { IconChevronRight, IconFlame, IconRotate } from '../components/Icons'

const STATUS_META: Record<StatusKey, { label: string; bar: string; dot: string; text: string }> = {
  new: { label: '未学', bar: 'bg-ink/15', dot: 'bg-ink/20', text: 'text-ink-faint' },
  review: { label: '待复习', bar: 'bg-cinnabar', dot: 'bg-cinnabar', text: 'text-cinnabar' },
  fuzzy: { label: '模糊', bar: 'bg-amber', dot: 'bg-amber', text: 'text-amber' },
  familiar: { label: '已背熟', bar: 'bg-jade', dot: 'bg-jade', text: 'text-jade' },
}

const STATUS_ORDER: StatusKey[] = ['familiar', 'fuzzy', 'review', 'new']

export function StatsPage() {
  const { progress, resetProgress } = useStudy()
  const { currentBook, clauses } = useBooks()
  const TOTAL_CLAUSES = currentBook.totalClauses
  const now = new Date()
  const itemIds = clauses.map((item) => item.id)
  const learned = getLearnedCount(progress, itemIds)
  const due = getDueCount(now, progress, itemIds)
  const streak = getStreak(progress.daily, now)
  const todayCompleted = getTodayCompleted(progress.daily, now)
  const todayEntry = progress.daily[todayKey(now)] ?? { reviewed: 0, newLearned: 0 }

  const statusCounts: Record<StatusKey, number> = {
    new: 0,
    review: 0,
    fuzzy: 0,
    familiar: 0,
  }
  for (const clause of clauses) {
    const status = getStatusKey(progress.items[clause.id], now)
    statusCounts[status] += 1
  }

  const handleReset = () => {
    if (!window.confirm('清除本机保存的全部学习进度？此操作不可恢复，录音不会一并删除。')) return
    resetProgress()
  }

  return (
    <AppShell>
      <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-6">
        <div>
          <p className="text-[9px] tracking-[0.3em] text-ink-faint">LEARNING RECORD</p>
          <h1 className="mt-0.5 font-serif text-[24px] font-semibold tracking-wide text-ink">
            学习统计
          </h1>
          <p className="mt-1 text-[11px] text-ink-faint">
            《{currentBook.title}》 · 截至 {formatMonthDay(now)}
          </p>
        </div>
        <Seal char="记" size="md" />
      </header>

      <main className="flex-1">
        <section className="px-5">
          <div className="rounded-[1.75rem] border border-paper-line/80 bg-paper-light p-5 shadow-card">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] tracking-wide text-ink-faint">总进度</p>
                <p className="mt-1 flex items-baseline gap-1 font-serif text-ink">
                  <span className="text-[40px] font-semibold leading-none tabular-nums">
                    {learned}
                  </span>
                  <span className="text-sm text-ink-faint">/ {TOTAL_CLAUSES} 条</span>
                </p>
              </div>
              <div className="rounded-2xl bg-cinnabar-soft px-3 py-2 text-right">
                <p className="flex items-center justify-end gap-1 text-[10px] text-cinnabar">
                  <IconFlame className="h-3 w-3" />
                  连续打卡
                </p>
                <p className="mt-0.5 font-serif text-xl font-semibold tabular-nums text-cinnabar-deep">
                  {streak} <span className="text-[10px] font-normal">天</span>
                </p>
              </div>
            </div>

            <ProgressBar value={learned} total={TOTAL_CLAUSES} className="mt-4" />

            <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-ink/5">
              {STATUS_ORDER.map((status) => {
                const width = (statusCounts[status] / TOTAL_CLAUSES) * 100
                if (width === 0) return null
                return (
                  <span
                    key={status}
                    className={STATUS_META[status].bar}
                    style={{ width: `${width}%` }}
                    title={`${STATUS_META[status].label}：${statusCounts[status]} 条`}
                  />
                )
              })}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
              {STATUS_ORDER.map((status) => (
                <div key={status} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[10px] text-ink-faint">
                    <span className={cn('h-1.5 w-1.5 rounded-full', STATUS_META[status].dot)} />
                    {STATUS_META[status].label}
                  </span>
                  <span className="text-[11px] font-medium tabular-nums text-ink-soft">
                    {statusCounts[status]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-3 grid grid-cols-2 gap-2.5 px-5">
          <div className="rounded-2xl border border-paper-line/80 bg-paper-light p-4 shadow-card">
            <StatTile
              label="今日已背"
              value={todayCompleted}
              unit="条"
              hint={`新背 ${todayEntry.newLearned} · 复习 ${todayEntry.reviewed}`}
              tone="jade"
            />
          </div>
          <div className="rounded-2xl border border-paper-line/80 bg-paper-light p-4 shadow-card">
            <StatTile label="今日待复习" value={due} unit="条" hint="到期条文" tone="cinnabar" />
          </div>
        </section>

        <section className="mt-5 px-5">
          <SectionHeading title="最近 7 天" hint="每天完成的条数（含复习）" />
          <div className="rounded-2xl border border-paper-line/80 bg-paper-light p-4 shadow-card">
            <WeeklyChart daily={progress.daily} />
          </div>
        </section>

        <section className="mt-5 px-5">
          <SectionHeading
            title="条文清单"
            hint={`共 ${TOTAL_CLAUSES} 条 · 按收录顺序`}
            action={<span className="text-[10px] text-ink-faint">状态</span>}
          />
          <div className="divide-y divide-paper-line/60 overflow-hidden rounded-2xl border border-paper-line/80 bg-paper-light shadow-card">
            {clauses.map((clause) => {
              const itemProgress = progress.items[clause.id]
              const status = getStatusKey(itemProgress, now)
              return (
                <div key={clause.id} className="flex items-start gap-3 px-4 py-3">
                  <span className="mt-0.5 w-5 shrink-0 text-right font-serif text-sm font-semibold tabular-nums text-cinnabar/70">
                    {clause.number}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[12px] leading-relaxed text-ink-soft">
                      {clause.original}
                    </p>
                    <p className="mt-1 text-[10px] text-ink-faint">
                      {itemProgress
                        ? `自评 ${itemProgress.reviewCount} 次 · 下次 ${relativeDueLabel(itemProgress.nextReviewAt, now)}`
                        : '尚未开始'}
                    </p>
                  </div>
                  <StatusPill status={status} className="mt-0.5 shrink-0" />
                </div>
              )
            })}
          </div>
        </section>

        <section className="mt-4 px-5">
          <Link
            to="/recite?mode=review"
            className="flex items-center justify-between gap-3 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3.5 text-sm text-ink-soft shadow-card"
          >
            <span className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
                <IconRotate className="h-4 w-4" />
              </span>
              去复习今天到期的条文
            </span>
            <IconChevronRight className="h-4 w-4 text-ink-faint" />
          </Link>
        </section>

        <div className="px-5">
          <Disclaimer />
          <p className="mt-4 rounded-xl bg-paper-light/60 px-3 py-2 text-center text-[10px] leading-relaxed text-ink-faint">
            进度按「浏览器 + 当前网址」保存；换浏览器、换网址、无痕模式或清除站点数据后不会共享。
            每次自评会立即保存，并保留一份备份。
          </p>
          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={handleReset}
              className="text-[10px] text-ink-faint underline decoration-paper-line underline-offset-4 transition hover:text-cinnabar"
            >
              清除本机学习记录
            </button>
            <p className="mt-1.5 text-[9px] text-ink-faint/70">
              仅清除进度与打卡，不删除录音
            </p>
          </div>
        </div>
      </main>
    </AppShell>
  )
}
