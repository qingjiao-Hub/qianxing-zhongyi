import { loadMasters, masterIndexUrl, type Master, type MasterWork } from './masters'
import { toSimplified } from './t2s'

export interface MasterSearchHit {
  bookTitle: string
  ref: string
  text: string
  anchor: string
}

interface IndexedSegment {
  bookId: string
  bookTitle: string
  ref: string
  text: string
  anchor: string
}

export interface AuthorIndex {
  authorId: string
  segments: IndexedSegment[]
}

const indexPromises = new Map<string, Promise<AuthorIndex | null>>()
const authorCache = new Map<string, Master>()

export interface AuthorIndexProgress {
  loaded: number
  total: number
  booksDone: number
  booksTotal: number
}

export interface LoadAuthorIndexOptions {
  fetcher?: typeof fetch
  onProgress?: (progress: AuthorIndexProgress) => void
}

function normalize(value: string): string {
  return toSimplified(value)
    .toLowerCase()
    .replace(/[\s\u3000，。、；：！？,.;:!?"'“”‘’（）()《》〈〉·—…【】\[\]-]/g, '')
}

function parseBookIndex(payload: unknown, work: MasterWork): IndexedSegment[] {
  if (!payload || typeof payload !== 'object') return []
  const record = payload as Record<string, unknown>
  const title = typeof record.title === 'string' ? record.title : work.title
  if (!Array.isArray(record.segments)) return []
  return record.segments
    .map((raw): IndexedSegment | null => {
      if (!raw || typeof raw !== 'object') return null
      const segment = raw as Record<string, unknown>
      const text = typeof segment.text === 'string' ? segment.text : ''
      const ref = typeof segment.ref === 'string' ? segment.ref : ''
      const anchor = typeof segment.anchor === 'string' ? segment.anchor : ''
      if (!text || !anchor) return null
      return { bookId: work.id, bookTitle: title, ref, text, anchor }
    })
    .filter((segment): segment is IndexedSegment => Boolean(segment))
}

async function loadForAuthor(
  author: Master,
  options: LoadAuthorIndexOptions,
): Promise<AuthorIndex | null> {
  const fetcher = options.fetcher ?? fetch
  const works = author.works
  const estimatedTotal = works.reduce((sum, work) => sum + work.bytes, 0)
  const segments: IndexedSegment[] = []
  let loaded = 0
  let booksDone = 0
  for (const work of works) {
    for (const file of work.files) {
      try {
        const response = await fetcher(masterIndexUrl(work, file), { cache: 'no-cache' })
        if (!response.ok) continue
        const payload = (await response.json()) as unknown
        const parsed = parseBookIndex(payload, work)
        segments.push(...parsed)
        loaded += Number(response.headers.get('content-length')) || 0
      } catch {
        // 单书索引失败不影响同作者其他书。
      }
    }
    booksDone += 1
    options.onProgress?.({
      loaded,
      total: estimatedTotal || loaded,
      booksDone,
      booksTotal: works.length,
    })
  }
  return { authorId: author.id, segments }
}

/** 只加载选中医家的索引；同一医家只请求一次。 */
export async function loadAuthorIndex(
  authorId: string,
  options: LoadAuthorIndexOptions = {},
): Promise<AuthorIndex | null> {
  const key = authorId.trim()
  if (!key) return null
  const cached = indexPromises.get(key)
  if (cached) return cached
  const promise = (async () => {
    try {
      const masters = await loadMasters(options.fetcher)
      const author = masters.find((item) => item.id === key)
      if (!author) return null
      authorCache.set(key, author)
      return await loadForAuthor(author, options)
    } catch {
      return null
    }
  })()
  indexPromises.set(key, promise)
  return promise
}

export function getCachedMaster(authorId: string): Master | null {
  return authorCache.get(authorId) ?? null
}

export function searchIndexByAuthor(
  index: AuthorIndex | null,
  query: string,
  limit = 10,
): MasterSearchHit[] {
  if (!index || !query.trim() || limit <= 0) return []
  const needle = normalize(query)
  if (!needle) return []
  const hits: MasterSearchHit[] = []
  for (const segment of index.segments) {
    if (!normalize(segment.text).includes(needle)) continue
    hits.push({
      bookTitle: segment.bookTitle,
      ref: segment.ref,
      text: segment.text,
      anchor: segment.anchor,
    })
    if (hits.length >= limit) break
  }
  return hits
}

/** 先懒加载该家索引，再只在该家著作内检索。 */
export async function searchByAuthor(
  authorId: string,
  query: string,
  limit = 10,
  options: LoadAuthorIndexOptions = {},
): Promise<MasterSearchHit[]> {
  const index = await loadAuthorIndex(authorId, options)
  return searchIndexByAuthor(index, query, limit)
}

/** 组合调用：加载单家索引并检索；切换医家时命中缓存。 */
export async function searchAuthorWorks(
  authorId: string,
  query: string,
  limit = 10,
  options: LoadAuthorIndexOptions = {},
): Promise<MasterSearchHit[]> {
  return searchByAuthor(authorId, query, limit, options)
}

export function masterNoMentionText(name: string): string {
  return `${name}未论及此方`
}

export function clearMasterSearchCache(): void {
  indexPromises.clear()
  authorCache.clear()
}
