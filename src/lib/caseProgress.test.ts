import { describe, expect, it } from 'vitest'
import {
  averageScore,
  countPracticed,
  createDefaultCaseProgress,
  parseCaseProgress,
  recordCaseResult,
} from './caseProgress'

describe('parseCaseProgress', () => {
  it('拒绝空值与版本不符的数据', () => {
    expect(parseCaseProgress(null)).toBeNull()
    expect(parseCaseProgress('')).toBeNull()
    expect(parseCaseProgress('不是 JSON')).toBeNull()
    expect(parseCaseProgress(JSON.stringify({ version: 2, records: {} }))).toBeNull()
  })

  it('清洗脏记录，丢弃非对象条目', () => {
    const parsed = parseCaseProgress(
      JSON.stringify({
        version: 1,
        records: {
          'MY-001': { bestScore: 9, attempts: -3, lastAt: 12 },
          broken: 'oops',
          'MY-002': { bestScore: 2, attempts: 1.6, lastAt: '2026-12-04T00:00:00.000Z' },
        },
      }),
    )
    expect(parsed).not.toBeNull()
    expect(parsed?.records['MY-001']).toEqual({ bestScore: 3, attempts: 0, lastAt: '' })
    expect(parsed?.records.broken).toBeUndefined()
    expect(parsed?.records['MY-002']).toEqual({
      bestScore: 2,
      attempts: 2,
      lastAt: '2026-12-04T00:00:00.000Z',
    })
  })
})

describe('recordCaseResult', () => {
  const now = new Date('2026-12-04T08:00:00.000Z')

  it('记录首次成绩与次数', () => {
    const next = recordCaseResult(createDefaultCaseProgress(), 'MY-001', 2, now)
    expect(next.records['MY-001']).toEqual({
      bestScore: 2,
      attempts: 1,
      lastAt: now.toISOString(),
    })
  })

  it('重做只保留最好成绩，但累加次数', () => {
    let progress = recordCaseResult(createDefaultCaseProgress(), 'MY-001', 1, now)
    progress = recordCaseResult(progress, 'MY-001', 3, now)
    progress = recordCaseResult(progress, 'MY-001', 0, now)
    expect(progress.records['MY-001'].bestScore).toBe(3)
    expect(progress.records['MY-001'].attempts).toBe(3)
  })

  it('得分超出 0–3 时被夹到边界', () => {
    const progress = recordCaseResult(createDefaultCaseProgress(), 'MY-002', 99, now)
    expect(progress.records['MY-002'].bestScore).toBe(3)
    const negative = recordCaseResult(createDefaultCaseProgress(), 'MY-003', -5, now)
    expect(negative.records['MY-003'].bestScore).toBe(0)
  })

  it('不修改传入的对象', () => {
    const base = createDefaultCaseProgress()
    recordCaseResult(base, 'MY-001', 3, now)
    expect(base.records).toEqual({})
  })
})

describe('统计', () => {
  const now = new Date('2026-12-04T08:00:00.000Z')

  it('统计已还原数量与平均最好成绩', () => {
    let progress = createDefaultCaseProgress()
    expect(countPracticed(progress)).toBe(0)
    expect(averageScore(progress)).toBe(0)

    progress = recordCaseResult(progress, 'MY-001', 3, now)
    progress = recordCaseResult(progress, 'MY-002', 2, now)
    expect(countPracticed(progress)).toBe(2)
    expect(averageScore(progress)).toBe(2.5)
  })
})
