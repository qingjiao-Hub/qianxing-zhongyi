export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function toDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function todayKey(now = new Date()): string {
  return toDateKey(now)
}

export function daysBetween(startKey: string, endKey: string): number {
  const start = parseDateKey(startKey).getTime()
  const end = parseDateKey(endKey).getTime()
  return Math.round((end - start) / 86_400_000)
}

export function formatMonthDay(date: Date): string {
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

export function formatMonthDayKey(key: string): string {
  return formatMonthDay(parseDateKey(key))
}

export function weekdayShort(date: Date): string {
  return ['日', '一', '二', '三', '四', '五', '六'][date.getDay()]
}

export function relativeDueLabel(nextReviewAt: string, now = new Date()): string {
  const diff = daysBetween(todayKey(now), nextReviewAt)
  if (diff < 0) return `逾期 ${Math.abs(diff)} 天`
  if (diff === 0) return '今天'
  if (diff === 1) return '明天'
  if (diff === 2) return '后天'
  return formatMonthDayKey(nextReviewAt)
}

export interface RecentDay {
  key: string
  date: Date
  weekday: string
  isToday: boolean
}

export function getRecentDays(count: number, now = new Date()): RecentDay[] {
  const today = startOfDay(now)
  return Array.from({ length: count }, (_, index) => {
    const date = addDays(today, index - (count - 1))
    return {
      key: toDateKey(date),
      date,
      weekday: weekdayShort(date),
      isToday: index === count - 1,
    }
  })
}
