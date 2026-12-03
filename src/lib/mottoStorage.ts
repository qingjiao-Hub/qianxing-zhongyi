import { daysBetween, toDateKey, todayKey } from './date'

export const MOTTO_STORAGE_KEY = 'shanghan.motto.v1'
export const FIRST_USE_STORAGE_KEY = 'shanghan.firstUse.v1'
export const MOTTO_RECOMMENDATIONS = [
  '博极医源，精勤不倦',
  '锲而不舍，金石可镂',
  '读书百遍，其义自见',
]

export interface Motto {
  text: string
  createdAt: string
  updatedAt: string
}

export function loadMotto(): Motto | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(MOTTO_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Motto>
    if (!parsed || typeof parsed.text !== 'string' || !parsed.text.trim()) return null
    return {
      text: parsed.text.trim(),
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    }
  } catch {
    return null
  }
}

export function saveMottoToStorage(motto: Motto): void {
  if (typeof window === 'undefined') throw new Error('当前环境不支持本地存储')
  window.localStorage.setItem(MOTTO_STORAGE_KEY, JSON.stringify(motto))
}

export function getFirstUseAt(): string {
  if (typeof window === 'undefined') return new Date().toISOString()
  try {
    const existing = window.localStorage.getItem(FIRST_USE_STORAGE_KEY)
    if (existing) return existing
    const now = new Date().toISOString()
    window.localStorage.setItem(FIRST_USE_STORAGE_KEY, now)
    return now
  } catch {
    return new Date().toISOString()
  }
}

export function daysSinceFirstUse(firstUseAt: string, now = new Date()): number {
  const first = new Date(firstUseAt)
  if (Number.isNaN(first.getTime())) return 0
  return Math.max(0, daysBetween(toDateKey(first), todayKey(now)))
}

/**
 * 首次设置不受限制；修改需要连续打卡 3 天，或首次使用已满 3 天。
 */
export function canChangeMotto(
  motto: Motto | null,
  firstUseAt: string,
  streak: number,
  now = new Date(),
): boolean {
  if (!motto) return true
  return streak >= 3 || daysSinceFirstUse(firstUseAt, now) >= 3
}
