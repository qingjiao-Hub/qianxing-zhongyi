import type { Chapter, CorpusClause, ShanghanData } from '../types'
import rawBookConfig from '../../data/books.json'
import rawHuangdi from '../../data/huangdi.json'
import rawJingui from '../../data/jingui.json'
import rawShennong from '../../data/shennong.json'
import { isCustomCorpus, shanghanData } from './index'

export type BookId = 'shanghan' | 'jingui' | 'huangdi' | 'shennong'

export type BookAccent = 'cinnabar' | 'jade' | 'amber' | 'bronze'

export type PlanUnit = 'clause' | 'chapter'

export interface BookMeta {
  id: BookId
  title: string
  author: string
  /** 版本/底本，例如“邓珍本”“王冰注本”。 */
  version: string
  latinTitle: string
  sealChar: string
  description: string
  accent: BookAccent
  isMock: boolean
  dataFile: string
}

export interface BookRuntime extends BookMeta {
  data: ShanghanData
  chapters: Chapter[]
  clauses: CorpusClause[]
  clauseById: Map<string, CorpusClause>
  totalClauses: number
  isCustomCorpus: boolean
  planUnit: PlanUnit
}

const DATA_BY_ID: Record<BookId, ShanghanData> = {
  shanghan: shanghanData,
  jingui: rawJingui as unknown as ShanghanData,
  huangdi: rawHuangdi as unknown as ShanghanData,
  shennong: rawShennong as unknown as ShanghanData,
}

function buildRuntime(definition: BookMeta): BookRuntime {
  const data = DATA_BY_ID[definition.id]
  const chapters = data.chapters
  const clauses: CorpusClause[] = chapters.flatMap((chapter) =>
    chapter.items.map((item) => ({
      ...item,
      chapterId: chapter.id,
      chapterTitle: chapter.title,
      chapterShortTitle: chapter.shortTitle,
    })),
  )
  return {
    ...definition,
    data,
    chapters,
    clauses,
    clauseById: new Map(clauses.map((item) => [item.id, item])),
    totalClauses: clauses.length,
    isCustomCorpus: definition.id === 'shanghan' && isCustomCorpus,
    planUnit:
      definition.id === 'jingui' || definition.id === 'huangdi' ? 'chapter' : 'clause',
  }
}

export const books: BookRuntime[] = (rawBookConfig as BookMeta[]).map(buildRuntime)
export const bookById = new Map(books.map((book) => [book.id, book]))
export const DEFAULT_BOOK_ID: BookId = 'shanghan'

export function getBook(bookId: BookId): BookRuntime {
  return bookById.get(bookId) ?? bookById.get(DEFAULT_BOOK_ID)!
}

export function isBookId(value: string | null | undefined): value is BookId {
  return value === 'shanghan' || value === 'jingui' || value === 'huangdi' || value === 'shennong'
}
