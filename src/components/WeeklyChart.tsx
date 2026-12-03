import type { DailyLog } from '../types'
import { getRecentDays } from '../lib/date'
import { cn } from '../lib/cn'

export function WeeklyChart({ daily }: { daily: Record<string, DailyLog> }) {
  const days = getRecentDays(7)
  const values = days.map((day) => {
    const entry = daily[day.key]
    return entry ? entry.reviewed + entry.newLearned : 0
  })
  const max = Math.max(1, ...values)
  const total = values.reduce((sum, value) => sum + value, 0)

  return (
    <div>
      <div className="flex h-[132px] items-end gap-2">
        {days.map((day, index) => {
          const value = values[index]
          const height = value === 0 ? 4 : Math.max(12, (value / max) * 88)
          return (
            <div key={day.key} className="flex min-w-0 flex-1 flex-col items-center gap-2">
              <div className="flex h-[96px] w-full items-end justify-center">
                <div className="relative flex w-full max-w-7 flex-col items-center justify-end">
                  {value > 0 ? (
                    <span
                      className={cn(
                        'mb-1 text-[10px] tabular-nums',
                        day.isToday ? 'font-semibold text-cinnabar' : 'text-ink-faint',
                      )}
                    >
                      {value}
                    </span>
                  ) : null}
                  <div
                    className={cn(
                      'w-full rounded-t-[5px] transition-all',
                      day.isToday
                        ? 'bg-cinnabar'
                        : value > 0
                          ? 'bg-ink/25'
                          : 'bg-ink/10',
                    )}
                    style={{ height: `${height}px` }}
                    title={`${day.key}：${value} 条`}
                  />
                </div>
              </div>
              <span
                className={cn(
                  'text-[10px]',
                  day.isToday ? 'font-semibold text-cinnabar' : 'text-ink-faint',
                )}
              >
                {day.isToday ? '今天' : `周${day.weekday}`}
              </span>
            </div>
          )
        })}
      </div>
      <p className="mt-3 text-[11px] text-ink-faint">
        近 7 天共完成 <span className="font-medium text-ink-soft">{total}</span> 条
      </p>
    </div>
  )
}
