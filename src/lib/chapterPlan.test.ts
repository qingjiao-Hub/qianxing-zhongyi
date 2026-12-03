import { describe, expect, it } from 'vitest'
import type { Chapter, ProgressState } from '../types'
import { createDefaultProgress } from './storage'
import {
  buildChapterPlan,
  findCurrentChapterIndex,
  splitChapterLengths,
} from './chapterPlan'

const chapters: Chapter[] = [
  {
    id: 'c1',
    title: '第一篇',
    shortTitle: '一',
    items: Array.from({ length: 5 }, (_, index) => ({
      id: `c1-${index + 1}`,
      number: String(index + 1),
      original: `原文${index + 1}`,
      keywords: [],
      note: '',
      translation: '',
    })),
  },
  {
    id: 'c2',
    title: '第二篇',
    shortTitle: '二',
    items: Array.from({ length: 4 }, (_, index) => ({
      id: `c2-${index + 1}`,
      number: String(index + 6),
      original: `原文${index + 6}`,
      keywords: [],
      note: '',
      translation: '',
    })),
  },
]

const clauses = chapters.flatMap((chapter) => chapter.items)
const progress = createDefaultProgress()

describe('按篇规划', () => {
  it('把一篇均匀拆成多天', () => {
    expect(splitChapterLengths(10, 3)).toEqual([
      { start: 0, end: 4 },
      { start: 4, end: 7 },
      { start: 7, end: 10 },
    ])
    expect(splitChapterLengths(5, 10)).toHaveLength(5)
  })

  it('整篇模式一次给出整篇的所有条文', () => {
    const plan = buildChapterPlan({
      chapters,
      clauses,
      progress,
      mode: 'whole',
      splitDays: 3,
    })
    expect(plan?.chapterIndex).toBe(1)
    expect(plan?.partCount).toBe(1)
    expect(plan?.clauseIds).toEqual(['c1-1', 'c1-2', 'c1-3', 'c1-4', 'c1-5'])
  })

  it('拆分模式默认给第一篇的第一份', () => {
    const plan = buildChapterPlan({
      chapters,
      clauses,
      progress,
      mode: 'split',
      splitDays: 2,
    })
    expect(plan?.partIndex).toBe(1)
    expect(plan?.partCount).toBe(2)
    expect(plan?.clauseIds).toEqual(['c1-1', 'c1-2', 'c1-3'])
  })

  it('自定义起始篇目优先于默认进度', () => {
    const plan = buildChapterPlan({
      chapters,
      clauses,
      progress,
      mode: 'whole',
      splitDays: 3,
      startChapter: 2,
    })
    expect(plan?.chapterIndex).toBe(2)
    expect(plan?.clauseIds[0]).toBe('c2-1')
  })

  it('默认进度跳过已学完的篇', () => {
    const learned: ProgressState = createDefaultProgress()
    for (const item of chapters[0].items) {
      learned.items[item.id] = {
        itemId: item.id,
        mastery: 'familiar',
        stage: 0,
        nextReviewAt: '2026-12-04',
        lastReviewedAt: '2026-12-03T00:00:00.000Z',
        reviewCount: 1,
      }
    }
    expect(findCurrentChapterIndex(chapters, learned)).toBe(1)
    const plan = buildChapterPlan({
      chapters,
      clauses,
      progress: learned,
      mode: 'whole',
      splitDays: 3,
    })
    expect(plan?.chapterIndex).toBe(2)
  })
})
