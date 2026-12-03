import type { DailyLog, ItemProgress, ProgressState, Rating, SessionMode, StatusKey } from '../types'
import {
  addDays,
  daysBetween,
  parseDateKey,
  startOfDay,
  todayKey,
  toDateKey,
} from './date'

/** 已背熟后的复习间隔：1、3、7、15 天，之后维持 15 天。 */
export const REVIEW_INTERVALS = [1, 3, 7, 15] as const

export function nextStage(previous: ItemProgress | undefined, rating: Rating): number {
  if (rating !== 'familiar') return 0
  if (!previous || previous.mastery !== 'familiar') return 0
  return Math.min(previous.stage + 1, REVIEW_INTERVALS.length - 1)
}

export function nextIntervalDays(previous: ItemProgress | undefined, rating: Rating): number {
  if (rating !== 'familiar') return 1
  return REVIEW_INTERVALS[nextStage(previous, rating)]
}

export function rateItem(
  previous: ItemProgress | undefined,
  rating: Rating,
  now = new Date(),
  itemId = previous?.itemId ?? '',
): ItemProgress {
  const stage = nextStage(previous, rating)
  const interval = rating === 'familiar' ? REVIEW_INTERVALS[stage] : 1
  const nextReview = addDays(startOfDay(now), interval)

  return {
    itemId,
    mastery: rating,
    stage,
    nextReviewAt: toDateKey(nextReview),
    lastReviewedAt: now.toISOString(),
    reviewCount: (previous?.reviewCount ?? 0) + 1,
  }
}

export function isDue(progress: ItemProgress | undefined, now = new Date()): boolean {
  if (!progress) return false
  return daysBetween(todayKey(now), progress.nextReviewAt) <= 0
}

function activeIdSet(itemIds?: string[]): Set<string> | null {
  return itemIds ? new Set(itemIds) : null
}

export function getDueItems(
  now = new Date(),
  progress: ProgressState,
  itemIds?: string[],
): ItemProgress[] {
  const activeIds = activeIdSet(itemIds)
  return Object.values(progress.items)
    .filter((item) => (!activeIds || activeIds.has(item.itemId)) && isDue(item, now))
    .sort((a, b) => {
      const dateOrder = a.nextReviewAt.localeCompare(b.nextReviewAt)
      if (dateOrder !== 0) return dateOrder
      return a.itemId.localeCompare(b.itemId)
    })
}

export function getNewItemIds(progress: ProgressState, itemIds: string[]): string[] {
  return itemIds.filter((id) => !progress.items[id])
}

export function getDueItemIds(
  now = new Date(),
  progress: ProgressState,
  itemIds?: string[],
): string[] {
  return getDueItems(now, progress, itemIds).map((item) => item.itemId)
}

export function buildNewSession(progress: ProgressState, itemIds: string[], size: number): string[] {
  return getNewItemIds(progress, itemIds).slice(0, size)
}

export function buildReviewSession(
  now: Date,
  progress: ProgressState,
  itemIds?: string[],
): string[] {
  return getDueItemIds(now, progress, itemIds)
}

export function getStatusKey(progress: ItemProgress | undefined, now = new Date()): StatusKey {
  if (!progress) return 'new'
  if (isDue(progress, now)) return 'review'
  if (progress.mastery === 'familiar') return 'familiar'
  if (progress.mastery === 'fuzzy') return 'fuzzy'
  return 'review'
}

export function getStreak(daily: Record<string, DailyLog>, now = new Date()): number {
  let cursor = startOfDay(now)
  if (!hasActivity(daily[toDateKey(cursor)])) {
    cursor = addDays(cursor, -1)
  }

  let streak = 0
  while (hasActivity(daily[toDateKey(cursor)])) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function hasActivity(entry: DailyLog | undefined): boolean {
  return Boolean(entry && entry.reviewed + entry.newLearned > 0)
}

export function getTodayCompleted(daily: Record<string, DailyLog>, now = new Date()): number {
  const entry = daily[todayKey(now)]
  return entry ? entry.reviewed + entry.newLearned : 0
}

export function getLearnedCount(progress: ProgressState, itemIds?: string[]): number {
  if (!itemIds) return Object.keys(progress.items).length
  const activeIds = new Set(itemIds)
  return Object.keys(progress.items).filter((id) => activeIds.has(id)).length
}

export function getDueCount(
  now: Date,
  progress: ProgressState,
  itemIds?: string[],
): number {
  return getDueItems(now, progress, itemIds).length
}

export function formatReviewPlan(previous: ItemProgress | undefined, rating: Rating): string {
  const days = nextIntervalDays(previous, rating)
  if (days === 1) return '明天复习'
  if (days === 3) return '3 天后复习'
  if (days === 7) return '7 天后复习'
  if (days === 15) return '15 天后复习'
  return `${days} 天后复习`
}

export function isSessionMode(value: string | null): value is SessionMode {
  return (
    value === 'new' ||
    value === 'review' ||
    value === 'single' ||
    value === 'practice' ||
    value === 'custom' ||
    value === 'yesterday'
  )
}

export function dueDateFromNow(days: number, now = new Date()): string {
  return toDateKey(addDays(startOfDay(now), days))
}

/** 仅用于测试与展示：判断某日是否在复习区间内。 */
export function isReviewDay(nextReviewAt: string, day: Date): boolean {
  return parseDateKey(nextReviewAt).getTime() <= startOfDay(day).getTime()
}
