import { describe, expect, it } from 'vitest'
import type { ProgressState } from '../types'
import { createDefaultProgress } from './storage'
import { getStudiedItemIdsOn, getYesterdayKey } from './history'
import { addDays, toDateKey } from './date'

function progressWithDay(itemIds?: string[]): ProgressState {
  const progress = createDefaultProgress()
  progress.daily['2026-12-01'] = {
    reviewed: 1,
    newLearned: 2,
    ...(itemIds ? { itemIds } : {}),
  }
  return progress
}

describe('昨日复习队列', () => {
  it('优先使用 daily.itemIds，并过滤当前词库之外的条文', () => {
    const progress = progressWithDay(['sh-001', 'sh-002', 'old-001'])
    expect(getStudiedItemIdsOn(progress, '2026-12-01', ['sh-001', 'sh-002'])).toEqual([
      'sh-001',
      'sh-002',
    ])
  })

  it('旧数据没有 itemIds 时按 lastReviewedAt 反推', () => {
    const progress = progressWithDay()
    progress.items['sh-003'] = {
      itemId: 'sh-003',
      mastery: 'fuzzy',
      stage: 0,
      nextReviewAt: '2026-12-02',
      lastReviewedAt: '2026-12-01T09:30:00.000Z',
      reviewCount: 1,
    }
    expect(getStudiedItemIdsOn(progress, '2026-12-01', ['sh-003'])).toEqual(['sh-003'])
  })

  it('昨天的 key 是当前日期减一天', () => {
    const now = new Date('2026-12-02T08:00:00')
    expect(getYesterdayKey(now)).toBe(toDateKey(addDays(now, -1)))
  })
})
