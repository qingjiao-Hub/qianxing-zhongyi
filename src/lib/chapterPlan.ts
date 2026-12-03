import type { ChapterPlanMode, Chapter, ProgressState } from '../types'

export interface ChapterPlan {
  /** 1-based chapter number. */
  chapterIndex: number
  chapter: Chapter
  /** 1-based part number when split; 1 when whole. */
  partIndex: number
  partCount: number
  clauseIds: string[]
  /** 0-based position in the full book clause list. */
  startClauseIndex: number
  count: number
  startClauseNumber?: string
}

export interface ChapterRange {
  start: number
  end: number
}

export function splitChapterLengths(total: number, days: number): ChapterRange[] {
  if (total <= 0) return []
  const count = Math.max(1, Math.min(Math.floor(days), total))
  const base = Math.floor(total / count)
  const remainder = total % count
  let offset = 0
  return Array.from({ length: count }, (_, index) => {
    const size = base + (index < remainder ? 1 : 0)
    const range = { start: offset, end: offset + size }
    offset += size
    return range
  })
}

export function findCurrentChapterIndex(
  chapters: Chapter[],
  progress: ProgressState,
): number {
  return chapters.findIndex((chapter) =>
    chapter.items.some((item) => !progress.items[item.id]),
  )
}

export function buildChapterPlan({
  chapters,
  clauses,
  progress,
  mode,
  splitDays,
  startChapter,
}: {
  chapters: Chapter[]
  clauses: Array<{ id: string; number: string }>
  progress: ProgressState
  mode: ChapterPlanMode
  splitDays: number
  startChapter?: number
}): ChapterPlan | null {
  if (chapters.length === 0) return null

  const requested =
    startChapter != null
      ? Math.max(1, Math.min(Math.floor(startChapter), chapters.length)) - 1
      : findCurrentChapterIndex(chapters, progress)
  if (requested < 0) return null

  const chapter = chapters[requested]
  if (!chapter || chapter.items.length === 0) return null

  if (mode === 'whole') {
    const clauseIds = chapter.items.map((item) => item.id)
    return makePlan(chapter, requested, 1, 1, chapter.items, clauseIds, clauses)
  }

  const ranges = splitChapterLengths(chapter.items.length, splitDays)
  let part = ranges.findIndex((range) =>
    chapter.items
      .slice(range.start, range.end)
      .some((item) => !progress.items[item.id]),
  )
  if (part < 0) part = 0
  const range = ranges[part]
  const items = chapter.items.slice(range.start, range.end)
  return makePlan(chapter, requested, part + 1, ranges.length, items, items.map((item) => item.id), clauses)
}

function makePlan(
  chapter: Chapter,
  chapterIndex: number,
  partIndex: number,
  partCount: number,
  items: Chapter['items'],
  clauseIds: string[],
  clauses: Array<{ id: string; number: string }>,
): ChapterPlan {
  const startClauseIndex = Math.max(
    0,
    clauses.findIndex((item) => item.id === clauseIds[0]),
  )
  return {
    chapterIndex: chapterIndex + 1,
    chapter,
    partIndex,
    partCount,
    clauseIds,
    startClauseIndex,
    count: clauseIds.length,
    startClauseNumber: items[0]?.number,
  }
}
