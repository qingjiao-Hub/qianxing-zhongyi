import { describe, expect, it } from 'vitest'
import type { ItemProgress, ProgressState } from '../types'
import {
  buildNewSession,
  buildReviewSession,
  getDueCount,
  getDueItems,
  getLearnedCount,
  getStreak,
  getStatusKey,
  getTodayCompleted,
  nextIntervalDays,
  rateItem,
} from './scheduler'

const NOW = new Date(2026, 10, 30, 9, 30, 0) // 2026-11-30 本地时间

function makeProgress(items: Record<string, ItemProgress> = {}): ProgressState {
  return {
    version: 1,
    userId: null,
    items,
    daily: {},
    settings: { sessionSize: 10 },
  }
}

function learned(
  itemId: string,
  mastery: ItemProgress['mastery'],
  nextReviewAt: string,
  stage = 0,
): ItemProgress {
  return {
    itemId,
    mastery,
    stage,
    nextReviewAt,
    lastReviewedAt: NOW.toISOString(),
    reviewCount: 1,
  }
}

describe('rateItem 复习调度', () => {
  it('不熟和模糊都在明天复习', () => {
    expect(rateItem(undefined, 'unfamiliar', NOW, 'sh-001').nextReviewAt).toBe('2026-12-01')
    expect(rateItem(undefined, 'fuzzy', NOW, 'sh-002').nextReviewAt).toBe('2026-12-01')
  })

  it('已背熟按 1、3、7、15 天递进，之后保持 15 天', () => {
    let item = rateItem(undefined, 'familiar', NOW, 'sh-001')
    expect(item.stage).toBe(0)
    expect(item.nextReviewAt).toBe('2026-12-01')

    item = rateItem(item, 'familiar', NOW, 'sh-001')
    expect(item.stage).toBe(1)
    expect(item.nextReviewAt).toBe('2026-12-03')

    item = rateItem(item, 'familiar', NOW, 'sh-001')
    expect(item.stage).toBe(2)
    expect(item.nextReviewAt).toBe('2026-12-07')

    item = rateItem(item, 'familiar', NOW, 'sh-001')
    expect(item.stage).toBe(3)
    expect(item.nextReviewAt).toBe('2026-12-15')

    item = rateItem(item, 'familiar', NOW, 'sh-001')
    expect(item.stage).toBe(3)
    expect(item.nextReviewAt).toBe('2026-12-15')
  })

  it('模糊或降级会重置递进进度', () => {
    const familiar = learned('sh-001', 'familiar', '2026-12-07', 2)
    const fuzzy = rateItem(familiar, 'fuzzy', NOW)
    expect(fuzzy.stage).toBe(0)
    expect(fuzzy.mastery).toBe('fuzzy')
    expect(fuzzy.nextReviewAt).toBe('2026-12-01')
  })

  it('累计复习次数', () => {
    const first = rateItem(undefined, 'familiar', NOW, 'sh-001')
    const second = rateItem(first, 'fuzzy', NOW, 'sh-001')
    expect(second.reviewCount).toBe(2)
  })

  it('下次间隔预览与实际调度一致', () => {
    const previous = learned('sh-001', 'familiar', '2026-12-07', 2)
    expect(nextIntervalDays(previous, 'familiar')).toBe(15)
    expect(nextIntervalDays(previous, 'fuzzy')).toBe(1)
    expect(nextIntervalDays(undefined, 'familiar')).toBe(1)
  })
})

describe('到期与状态', () => {
  it('只把今天或更早到期的条文算作待复习', () => {
    const progress = makeProgress({
      'sh-001': learned('sh-001', 'familiar', '2026-11-30'),
      'sh-002': learned('sh-002', 'fuzzy', '2026-11-29'),
      'sh-003': learned('sh-003', 'familiar', '2026-12-01'),
    })
    expect(getDueItems(NOW, progress).map((item) => item.itemId)).toEqual(['sh-002', 'sh-001'])
  })

  it('状态分为未学、模糊、已背熟、待复习', () => {
    expect(getStatusKey(undefined, NOW)).toBe('new')
    expect(getStatusKey(learned('sh-001', 'fuzzy', '2026-12-01'), NOW)).toBe('fuzzy')
    expect(getStatusKey(learned('sh-001', 'familiar', '2026-12-03'), NOW)).toBe('familiar')
    expect(getStatusKey(learned('sh-001', 'unfamiliar', '2026-12-01'), NOW)).toBe('review')
    expect(getStatusKey(learned('sh-001', 'familiar', '2026-11-30'), NOW)).toBe('review')
  })

  it('新背会话取前 N 条未学，复习会话取到期条文', () => {
    const progress = makeProgress({
      'sh-001': learned('sh-001', 'familiar', '2026-11-30'),
    })
    const ids = ['sh-001', 'sh-002', 'sh-003', 'sh-004']
    expect(buildNewSession(progress, ids, 2)).toEqual(['sh-002', 'sh-003'])
    expect(buildReviewSession(NOW, progress)).toEqual(['sh-001'])
    expect(buildReviewSession(NOW, progress, ids)).toEqual(['sh-001'])
  })

  it('导入/替换词库后，只统计当前词库里的 id', () => {
    const progress = makeProgress({
      'sh-001': learned('sh-001', 'familiar', '2026-11-30'),
      'old-999': learned('old-999', 'fuzzy', '2026-11-29'),
    })
    const activeIds = ['sh-001', 'sh-002']
    expect(getDueCount(NOW, progress, activeIds)).toBe(1)
    expect(getLearnedCount(progress, activeIds)).toBe(1)
    expect(buildReviewSession(NOW, progress, activeIds)).toEqual(['sh-001'])
  })
})

describe('连续打卡与今日完成', () => {
  it('连续三天有记录则连续天数为 3', () => {
    const daily = {
      '2026-11-28': { reviewed: 1, newLearned: 0 },
      '2026-11-29': { reviewed: 2, newLearned: 1 },
      '2026-11-30': { reviewed: 0, newLearned: 2 },
    }
    expect(getStreak(daily, NOW)).toBe(3)
    expect(getTodayCompleted(daily, NOW)).toBe(2)
  })

  it('今天没有记录时，从昨天开始计算，不立即断签', () => {
    const daily = {
      '2026-11-28': { reviewed: 1, newLearned: 0 },
      '2026-11-29': { reviewed: 1, newLearned: 0 },
    }
    expect(getStreak(daily, NOW)).toBe(2)
  })

  it('中间断一天就停止累计', () => {
    const daily = {
      '2026-11-26': { reviewed: 1, newLearned: 0 },
      '2026-11-27': { reviewed: 1, newLearned: 0 },
      '2026-11-29': { reviewed: 1, newLearned: 0 },
      '2026-11-30': { reviewed: 1, newLearned: 0 },
    }
    expect(getStreak(daily, NOW)).toBe(2)
  })
})
