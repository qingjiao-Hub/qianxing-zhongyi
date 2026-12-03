import rawData from '../../data/shanghan.json'
import { loadCustomCorpus } from '../lib/corpusStorage'
import type { CorpusClause, ShanghanData } from '../types'

const defaultData = rawData as unknown as ShanghanData
const customData = loadCustomCorpus()

/** 启动时优先使用本地导入词库，没有才回退到项目内置的 shanghan.json。 */
export const shanghanData: ShanghanData = customData ?? defaultData
export const isCustomCorpus = customData !== null
export const chapters = shanghanData.chapters

export const clauses: CorpusClause[] = chapters.flatMap((chapter) =>
  chapter.items.map((item) => ({
    ...item,
    chapterId: chapter.id,
    chapterTitle: chapter.title,
    chapterShortTitle: chapter.shortTitle,
  })),
)

export const TOTAL_CLAUSES = clauses.length

export const clauseIndex = new Map(clauses.map((item, index) => [item.id, index]))
export const clauseById = new Map(clauses.map((item) => [item.id, item]))

export function getClause(itemId: string): CorpusClause | undefined {
  return clauseById.get(itemId)
}
