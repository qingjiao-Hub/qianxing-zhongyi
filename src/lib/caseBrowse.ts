import type { TrainingCase } from './training'

export interface BookSummary {
  book: string
  count: number
  author: string
}

export interface ChapterSummary {
  chapter: string
  count: number
  cases: TrainingCase[]
}

export interface VolumeSummary {
  volume: string
  count: number
  chapters: ChapterSummary[]
}

export interface SearchHit {
  index: number
  length: number
}

export interface CaseSearchResult {
  item: TrainingCase
  count: number
  firstIndex: number
  snippet: string
  snippetOffset: number
}

export interface CaseSearchResponse {
  results: CaseSearchResult[]
  caseCount: number
  matchCount: number
}

const RETURN_KEY = 'shanghan.caseBrowse.return.v1'

export function listBooks(cases: TrainingCase[]): BookSummary[] {
  const map = new Map<string, { count: number; authors: Map<string, number> }>()
  for (const item of cases) {
    if (item.data_invalid) continue
    const entry = map.get(item.source_book) ?? { count: 0, authors: new Map() }
    entry.count += 1
    if (item.physician?.trim()) {
      const author = item.physician.trim()
      entry.authors.set(author, (entry.authors.get(author) ?? 0) + 1)
    }
    map.set(item.source_book, entry)
  }
  return [...map.entries()]
    .map(([book, entry]) => {
      const author = [...entry.authors.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
      return { book, count: entry.count, author }
    })
    .sort((a, b) => b.count - a.count || a.book.localeCompare(b.book, 'zh-Hans-CN'))
}

const CN_DIGITS: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
}

function chineseNumber(value: string): number {
  let total = 0
  let current = 0
  for (const char of value) {
    if (char === '十') {
      total += (current || 1) * 10
      current = 0
    } else if (char === '百') {
      total += (current || 1) * 100
      current = 0
    } else if (CN_DIGITS[char] !== undefined) {
      current = CN_DIGITS[char]
    }
  }
  return total + current
}

function volumeRank(volume: string): number {
  const match = /[卷第]?([一二三四五六七八九十百零〇]+)/.exec(volume)
  return match ? chineseNumber(match[1]) : Number.POSITIVE_INFINITY
}

export function groupBookVolumes(cases: TrainingCase[], book: string): VolumeSummary[] {
  const volumes = new Map<string, Map<string, TrainingCase[]>>()
  for (const item of cases) {
    if (item.data_invalid) continue
    if (item.source_book !== book) continue
    const volume = item.source_volume.trim() || '未分卷'
    const chapter = item.source_chapter.trim() || '未分章'
    const chapterMap = volumes.get(volume) ?? new Map<string, TrainingCase[]>()
    const chapterCases = chapterMap.get(chapter) ?? []
    chapterCases.push(item)
    chapterMap.set(chapter, chapterCases)
    volumes.set(volume, chapterMap)
  }
  return [...volumes.entries()].map(([volume, chapters]) => {
    const rows = [...chapters.entries()].map(([chapter, chapterCases]) => ({
      chapter,
      count: chapterCases.length,
      cases: chapterCases,
    }))
    return {
      volume,
      count: rows.reduce((sum, row) => sum + row.count, 0),
      chapters: rows,
    }
  }).sort((a, b) => {
    const rank = volumeRank(a.volume) - volumeRank(b.volume)
    return rank || a.volume.localeCompare(b.volume, 'zh-Hans-CN')
  })
}

export function chapterCases(
  cases: TrainingCase[],
  book: string,
  chapter: string,
): TrainingCase[] {
  return cases.filter(
    (item) =>
      !item.data_invalid &&
      item.source_book === book &&
      (item.source_chapter.trim() || '未分章') === chapter,
  )
}

export function findHits(text: string, query: string): SearchHit[] {
  if (!query) return []
  const hits: SearchHit[] = []
  let from = 0
  while (from <= text.length - query.length) {
    const index = text.indexOf(query, from)
    if (index < 0) break
    hits.push({ index, length: query.length })
    from = index + Math.max(query.length, 1)
  }
  return hits
}

export function contextSnippet(
  text: string,
  query: string,
  index: number,
  radius = 30,
): { snippet: string; offset: number } {
  const start = Math.max(0, index - radius)
  const end = Math.min(text.length, index + query.length + radius)
  const prefix = start > 0 ? '…' : ''
  const suffix = end < text.length ? '…' : ''
  return {
    snippet: `${prefix}${text.slice(start, end)}${suffix}`,
    offset: start,
  }
}

export function searchCases(cases: TrainingCase[], rawQuery: string): CaseSearchResponse {
  const query = rawQuery.trim()
  if (!query) return { results: [], caseCount: 0, matchCount: 0 }
  const results: CaseSearchResult[] = []
  let matchCount = 0
  for (const item of cases) {
    const hits = findHits(item.original_text, query)
    if (hits.length === 0) continue
    const first = hits[0]
    const { snippet, offset } = contextSnippet(item.original_text, query, first.index)
    matchCount += hits.length
    results.push({
      item,
      count: hits.length,
      firstIndex: first.index,
      snippet,
      snippetOffset: offset,
    })
  }
  return { results, caseCount: results.length, matchCount }
}

export function highlightParts(
  text: string,
  query: string | null | undefined,
): Array<{ text: string; mark: boolean }> {
  const keyword = query?.trim() ?? ''
  if (!keyword) return [{ text, mark: false }]
  const hits = findHits(text, keyword)
  if (hits.length === 0) return [{ text, mark: false }]
  const parts: Array<{ text: string; mark: boolean }> = []
  let cursor = 0
  for (const hit of hits) {
    if (hit.index > cursor) parts.push({ text: text.slice(cursor, hit.index), mark: false })
    parts.push({ text: text.slice(hit.index, hit.index + hit.length), mark: true })
    cursor = hit.index + hit.length
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), mark: false })
  return parts
}

export function rememberBrowseReturn(path: string, scrollY: number): void {
  try {
    const raw = sessionStorage.getItem(RETURN_KEY)
    const map = raw ? JSON.parse(raw) : {}
    sessionStorage.setItem(
      RETURN_KEY,
      JSON.stringify({ ...(map && typeof map === 'object' ? map : {}), [path]: scrollY }),
    )
  } catch {
    // 返回位置只是增强功能，失败不阻塞浏览。
  }
}

export function takeBrowseReturn(path: string): number | null {
  try {
    const raw = sessionStorage.getItem(RETURN_KEY)
    if (!raw) return null
    const map = JSON.parse(raw)
    if (!map || typeof map !== 'object' || typeof map[path] !== 'number') return null
    const value = map[path]
    delete map[path]
    sessionStorage.setItem(RETURN_KEY, JSON.stringify(map))
    return value
  } catch {
    return null
  }
}
