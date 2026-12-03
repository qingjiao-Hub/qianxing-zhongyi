import type { ProgressState } from '../types'
import { addDays, toDateKey, todayKey } from './date'

export function getYesterdayKey(now = new Date()): string {
  return toDateKey(addDays(now, -1))
}

/**
 * 取某一天实际自评过的条文 id。
 * 新数据直接读 daily.itemIds；旧数据没有该字段时，用 lastReviewedAt 反推。
 */
export function getStudiedItemIdsOn(
  progress: ProgressState,
  dateKey: string,
  activeItemIds: string[],
): string[] {
  const active = new Set(activeItemIds)
  const result: string[] = []
  const seen = new Set<string>()

  for (const id of progress.daily[dateKey]?.itemIds ?? []) {
    if (active.has(id) && !seen.has(id)) {
      seen.add(id)
      result.push(id)
    }
  }

  for (const item of Object.values(progress.items)) {
    if (!active.has(item.itemId) || seen.has(item.itemId)) continue
    const reviewedAt = new Date(item.lastReviewedAt)
    if (Number.isNaN(reviewedAt.getTime())) continue
    if (toDateKey(reviewedAt) === dateKey) {
      seen.add(item.itemId)
      result.push(item.itemId)
    }
  }

  return result
}

export function getYesterdayItemIds(
  progress: ProgressState,
  activeItemIds: string[],
  now = new Date(),
): string[] {
  return getStudiedItemIdsOn(progress, getYesterdayKey(now), activeItemIds)
}

export function getTodayItemIds(
  progress: ProgressState,
  activeItemIds: string[],
  now = new Date(),
): string[] {
  return getStudiedItemIdsOn(progress, todayKey(now), activeItemIds)
}
