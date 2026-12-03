import type { Chapter, Clause, ShanghanData } from '../types'

export const CUSTOM_CORPUS_KEY = 'shanghan.customCorpus.v1'
export const IMPORT_SUCCESS_KEY = 'shanghan.import.success'

export interface ImportSuccessInfo {
  count: number
  chapters: number
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isClause(value: unknown): value is Clause {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<Clause>
  return (
    isString(item.id) &&
    isString(item.number) &&
    isString(item.original) &&
    Array.isArray(item.keywords) &&
    item.keywords.every(isString) &&
    isString(item.note) &&
    isString(item.translation)
  )
}

function isChapter(value: unknown): value is Chapter {
  if (!value || typeof value !== 'object') return false
  const chapter = value as Partial<Chapter>
  return (
    isString(chapter.id) &&
    isString(chapter.title) &&
    isString(chapter.shortTitle) &&
    Array.isArray(chapter.items) &&
    chapter.items.length > 0 &&
    chapter.items.every(isClause)
  )
}

export function isValidCorpus(value: unknown): value is ShanghanData {
  if (!value || typeof value !== 'object') return false
  const data = value as Partial<ShanghanData>
  if (
    !isString(data.version) ||
    !isString(data.source) ||
    !isString(data.editionNote) ||
    !Array.isArray(data.chapters) ||
    data.chapters.length === 0 ||
    !data.chapters.every(isChapter)
  ) {
    return false
  }

  const ids = new Set<string>()
  for (const chapter of data.chapters) {
    for (const item of chapter.items) {
      if (ids.has(item.id)) return false
      ids.add(item.id)
    }
  }
  return true
}

export function loadCustomCorpus(): ShanghanData | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(CUSTOM_CORPUS_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isValidCorpus(parsed)) {
      window.localStorage.removeItem(CUSTOM_CORPUS_KEY)
      return null
    }
    return parsed
  } catch {
    try {
      window.localStorage.removeItem(CUSTOM_CORPUS_KEY)
    } catch {
      // ignore
    }
    return null
  }
}

export function saveCustomCorpus(data: ShanghanData): void {
  if (typeof window === 'undefined') throw new Error('当前环境不支持本地存储')
  if (!isValidCorpus(data)) throw new Error('词库数据不完整')
  window.localStorage.setItem(CUSTOM_CORPUS_KEY, JSON.stringify(data))
}

export function clearCustomCorpus(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(CUSTOM_CORPUS_KEY)
  } catch {
    // ignore
  }
}

export function markImportSuccess(info: ImportSuccessInfo): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(IMPORT_SUCCESS_KEY, JSON.stringify(info))
  } catch {
    // ignore
  }
}

export function consumeImportSuccess(): ImportSuccessInfo | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(IMPORT_SUCCESS_KEY)
    if (!raw) return null
    window.sessionStorage.removeItem(IMPORT_SUCCESS_KEY)
    const parsed = JSON.parse(raw) as Partial<ImportSuccessInfo>
    if (typeof parsed.count !== 'number' || typeof parsed.chapters !== 'number') return null
    return { count: parsed.count, chapters: parsed.chapters }
  } catch {
    return null
  }
}
