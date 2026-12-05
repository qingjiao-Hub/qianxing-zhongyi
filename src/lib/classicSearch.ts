import type { ClassicVolume } from './classics'
import { toSimplified } from './t2s'

export interface ClassicSegment {
  anchor: string
  ref: string
  volume: string
  section: string
  text: string
}

export interface ClassicBookIndex {
  id: string
  title: string
  segments: ClassicSegment[]
}

export interface ClassicIndex {
  version: number
  generatedAt: string
  books: ClassicBookIndex[]
}

export interface ClassicHit {
  bookId: string
  bookTitle: string
  segment: ClassicSegment
  score: number
}

export interface ClassicAnchorLocation {
  volumeIndex: number
  sectionIndex: number
  paragraphIndex: number
}

const INDEX_BASE = `${import.meta.env.BASE_URL}data/index`
const DEFAULT_LIMIT = 5
const MAX_CONTEXT_CHARS = 4000
const MIN_SCORE = 16
const MIN_MATCHED_GRAMS = 2
const MAX_HITS_PER_BOOK = 2

const STOPWORDS = [
  '为什么',
  '怎么样',
  '怎么',
  '什么',
  '请问',
  '解释',
  '一下',
  '如何',
  '是否',
  '哪些',
  '可以',
  '应该',
  '需要',
  '这个',
  '那个',
  '我们',
  '你们',
  '的吗',
  '的',
  '了',
  '是',
  '为',
  '吗',
  '呢',
  '啊',
  '呀',
  '吧',
  '我',
  '你',
]

function normalize(text: string): string {
  let value = toSimplified(text)
    .toLowerCase()
    .replace(/[^\p{Script=Han}a-z0-9]+/gu, '')
  for (const word of STOPWORDS) value = value.split(word).join('')
  return value
}

/** 收集 2–4 字的 n-gram；去重，长 gram 只出现一次。 */
function collectGrams(value: string): string[] {
  const grams = new Set<string>()
  for (let size = 2; size <= 4; size += 1) {
    for (let start = 0; start + size <= value.length; start += 1) {
      grams.add(value.slice(start, start + size))
    }
  }
  return [...grams]
}

export function searchClassics(
  query: string,
  index: ClassicIndex,
  limit = DEFAULT_LIMIT,
): ClassicHit[] {
  if (!query || !index || !Array.isArray(index.books) || index.books.length === 0) return []
  const normalizedQuery = normalize(query)
  if (normalizedQuery.length < 2) return []
  const grams = collectGrams(normalizedQuery)
  if (grams.length === 0) return []
  const formulaTerm =
    normalizedQuery.match(/[\u4e00-\u9fff]{2,6}(?:汤|丸|散|饮|煎)/)?.[0] ?? ''
  const herbAliases: Record<string, string[]> = {
    桂枝: ['牡桂'],
    生姜: ['干姜'],
    杏仁: ['杏核仁'],
  }
  const queryAliases = Object.entries(herbAliases).flatMap(([name, aliases]) =>
    normalizedQuery.includes(name) ? aliases : [],
  )

  const hits: ClassicHit[] = []
  for (const book of index.books) {
    if (!book || !Array.isArray(book.segments)) continue
    const normalizedTitle = normalize(book.title)
    const titleBoost =
      normalizedTitle.length >= 2 && normalizedQuery.includes(normalizedTitle) ? 220 : 0
    for (const segment of book.segments) {
      if (!segment || typeof segment.text !== 'string') continue
      const text = normalize(segment.text)
      if (!text) continue

      let score = 0
      let matched = 0
      let longest = 0
      for (const gram of grams) {
        if (!text.includes(gram)) continue
        // 长命中加权：4 字命中 16 分，2 字命中 4 分，避免常见二字组合刷分。
        score += gram.length * gram.length
        matched += 1
        if (gram.length > longest) longest = gram.length
      }
      const metadata = normalize(`${segment.ref ?? ''}${segment.volume ?? ''}${segment.section ?? ''}`)
      const metadataMatches = grams.filter(
        (gram) =>
          gram.length >= 3 && !normalizedTitle.includes(gram) && metadata.includes(gram),
      )
      const metadataTopic =
        titleBoost > 0 &&
        grams.some(
          (gram) =>
            gram.length >= 2 && !normalizedTitle.includes(gram) && metadata.includes(gram),
        )
      const sectionText = normalize(segment.section ?? '').replace(/^[一二三四五六七八九十百]+/, '')
      const sectionExact =
        titleBoost > 0 &&
        grams.some(
          (gram) =>
            gram.length >= 3 && !normalizedTitle.includes(gram) && sectionText === gram,
        )
      if ((matched < MIN_MATCHED_GRAMS || longest < 2) && !metadataTopic) continue
      if (score < MIN_SCORE) score = MIN_SCORE
      if (metadataTopic) score += 80
      if (sectionExact) score += 120
      // 完整方名、书名和长片段权重：避免长注文压过经典原文。
      if (formulaTerm) {
        if (text.includes(formulaTerm)) score += formulaTerm.length * 12
        if (book.id === 'shanghan' || book.id === 'jingui') score += 90
      }
      if (titleBoost) score += titleBoost
      if (metadataMatches.length > 0) {
        score += Math.min(60, metadataMatches.reduce((sum, gram) => sum + gram.length * 2, 0))
      }
      for (const alias of queryAliases) {
        if (text.includes(alias)) score += 30
      }
      score -= Math.min(12, Math.floor(text.length / 100))
      score += longest * 2
      hits.push({ bookId: book.id, bookTitle: book.title, segment, score })
    }
  }

  // 同分时按 manifest 的书序（伤寒论、金匮要略、神农本草经…）稳定排序。
  const bookOrder = new Map<string, number>()
  index.books.forEach((book, position) => {
    if (book && book.id) bookOrder.set(book.id, position)
  })
  hits.sort(
    (a, b) =>
      b.score - a.score ||
      (bookOrder.get(a.bookId) ?? Number.MAX_SAFE_INTEGER) -
        (bookOrder.get(b.bookId) ?? Number.MAX_SAFE_INTEGER) ||
      a.segment.anchor.localeCompare(b.segment.anchor, 'zh-CN'),
  )
  if (hits.length < 2) return []

  // 同一本书最多 2 条：避免《长沙药解》《诸病源候论》这类大部头把《伤寒论》挤出参考原文。
  const capped: ClassicHit[] = []
  const perBook = new Map<string, number>()
  for (const hit of hits) {
    const count = perBook.get(hit.bookId) ?? 0
    if (count >= MAX_HITS_PER_BOOK) continue
    perBook.set(hit.bookId, count + 1)
    capped.push(hit)
    if (capped.length >= Math.max(1, limit)) break
  }
  return capped
}

/** 每条形如：《伤寒论》第 12 条（辨太阳病脉证并治上）：太阳中风…… 总长不超过 4000 字。 */
export function buildClassicContext(hits: ClassicHit[]): string {
  if (!hits || hits.length === 0) return ''
  let context = ''
  for (const hit of hits) {
    if (!hit || !hit.segment) continue
    const bookTitle = hit.bookTitle?.trim() || hit.bookId?.trim() || '古籍'
    const volume = hit.segment.volume?.trim()
    const section = hit.segment.section?.trim()
    const scope = volume
      ? `（${section && section !== volume ? `${volume}·${section}` : volume}）`
      : ''
    const label = `《${bookTitle}》${hit.segment.ref?.trim() || ''}${scope}：`
    const body = hit.segment.text?.trim() || ''
    if (!body) continue
    const separator = context ? '\n' : ''
    const line = `${label}${body}`
    if (context.length + separator.length + line.length <= MAX_CONTEXT_CHARS) {
      context += `${separator}${line}`
      continue
    }
    const room = MAX_CONTEXT_CHARS - context.length - separator.length - label.length - 1
    if (room >= 40) context += `${separator}${label}${body.slice(0, room)}…`
    break
  }
  return context
}

interface RawManifestBook {
  id?: unknown
  title?: unknown
  file?: unknown
  files?: unknown
}

interface RawManifest {
  version?: unknown
  generated_at?: unknown
  books?: unknown
}

interface RawBook {
  id?: unknown
  title?: unknown
  segments?: unknown
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url)
    if (!response || !response.ok) return null
    return (await response.json()) as T
  } catch {
    return null
  }
}

function toManifestBooks(
  manifest: RawManifest | null,
): Array<{ id: string; title: string; file: string; files: string[] }> {
  if (!manifest || !Array.isArray(manifest.books)) return []
  const books: Array<{ id: string; title: string; file: string; files: string[] }> = []
  for (const entry of manifest.books as RawManifestBook[]) {
    if (!entry || typeof entry.id !== 'string' || !entry.id.trim()) continue
    if (typeof entry.file !== 'string' || !entry.file.trim()) continue
    const files = Array.isArray(entry.files)
      ? entry.files.filter((file): file is string => typeof file === 'string' && file.trim() !== '')
      : []
    books.push({
      id: entry.id.trim(),
      title: typeof entry.title === 'string' && entry.title.trim() ? entry.title.trim() : entry.id.trim(),
      file: entry.file.trim(),
      files: files.length > 0 ? files : [entry.file.trim()],
    })
  }
  return books
}

function normalizeSegment(raw: unknown): ClassicSegment | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  if (typeof item.anchor !== 'string' || !item.anchor.trim()) return null
  if (typeof item.text !== 'string' || !item.text.trim()) return null
  return {
    anchor: item.anchor.trim(),
    ref: typeof item.ref === 'string' ? item.ref.trim() : '',
    volume: typeof item.volume === 'string' ? item.volume.trim() : '',
    section: typeof item.section === 'string' ? item.section.trim() : '',
    text: item.text.trim(),
  }
}

let manifestPromise: Promise<RawManifest | null> | null = null
let indexPromise: Promise<ClassicIndex | null> | null = null
const bookPromises = new Map<string, Promise<ClassicBookIndex | null>>()

function loadIndexManifest(): Promise<RawManifest | null> {
  if (!manifestPromise) {
    manifestPromise = fetchJson<RawManifest>(`${INDEX_BASE}/manifest.json`).then((manifest) => {
      // manifest 缺失或非预期结构时不缓存失败，后续调用仍可重试。
      if (!manifest) manifestPromise = null
      return manifest
    })
  }
  return manifestPromise
}

async function loadBookFile(
  id: string,
  title: string,
  files: string[],
): Promise<ClassicBookIndex | null> {
  const cached = bookPromises.get(id)
  if (cached) return cached

  const promise = Promise.all(
    files.map((file) => fetchJson<RawBook>(`${INDEX_BASE}/${encodeURIComponent(file)}`)),
  ).then((parts) => {
    const segments: ClassicSegment[] = []
    let resolvedTitle = title
    for (const raw of parts) {
      if (!raw) continue
      if (typeof raw.title === 'string' && raw.title.trim()) resolvedTitle = raw.title.trim()
      if (!Array.isArray(raw.segments)) continue
      for (const item of raw.segments) {
        const segment = normalizeSegment(item)
        if (segment) segments.push(segment)
      }
    }
    if (segments.length === 0) return null
    return {
      id,
      title: resolvedTitle,
      segments,
    }
  })

  // 失败不缓存，索引稍后就绪时仍可重新拉取；同一本书只成功加载一次。
  const guarded = promise.then((book) => {
    if (!book) bookPromises.delete(id)
    return book
  })
  bookPromises.set(id, guarded)
  return guarded
}

/** 读取单本索引（阅读器定位用），manifest 或书文件不可用时返回 null。 */
export async function loadClassicBookIndex(bookId: string): Promise<ClassicBookIndex | null> {
  const key = (bookId ?? '').trim()
  if (!key) return null
  const cached = bookPromises.get(key)
  if (cached) return cached

  const manifest = await loadIndexManifest()
  const meta = toManifestBooks(manifest).find((item) => item.id === key)
  if (!meta) return null
  return loadBookFile(meta.id, meta.title, meta.files)
}

/**
 * 运行时懒加载典籍检索索引：先取 manifest，再逐本拉取正文。
 * 任何一步失败（404、网络异常、结构不符）都安静返回 null，绝不打断对话。
 */
export function loadClassicIndex(): Promise<ClassicIndex | null> {
  if (!indexPromise) {
    indexPromise = (async () => {
      const manifest = await loadIndexManifest()
      const metas = toManifestBooks(manifest)
      if (metas.length === 0) return null
      const loaded = await Promise.all(metas.map((meta) => loadBookFile(meta.id, meta.title, meta.files)))
      const books = loaded.filter((book): book is ClassicBookIndex => Boolean(book))
      if (books.length === 0) return null
      return {
        version: typeof manifest?.version === 'number' ? manifest.version : 0,
        generatedAt: typeof manifest?.generated_at === 'string' ? manifest.generated_at : '',
        books,
      }
    })()
      .then((index) => {
        if (!index) indexPromise = null
        return index
      })
      .catch(() => {
        indexPromise = null
        return null
      })
  }
  return indexPromise
}

/** 解析 `<bookId>#<ref>` 形式的锚点；格式不符合契约时返回 null。 */
export function parseClassicAnchor(anchor: string): { bookId: string; ref: string } | null {
  const raw = (anchor ?? '').trim()
  const hashIndex = raw.indexOf('#')
  if (hashIndex <= 0) return null
  const bookId = raw.slice(0, hashIndex).trim()
  const ref = raw.slice(hashIndex + 1).trim()
  if (!bookId) return null
  return { bookId, ref }
}

function normalizeForMatch(value: string): string {
  return value.replace(/[\s\u3000，。、；：！？,.;:!?"'“”‘’（）()《》〈〉·—…【】\[\]-]/g, '')
}

function commonPrefixLength(a: string, b: string): number {
  let index = 0
  while (index < a.length && index < b.length && a[index] === b[index]) index += 1
  return index
}

/**
 * 在阅读器的卷 / 节 / 段结构里定位索引片段：
 * 先按正文前缀匹配段落（容忍标点差异），再退化到卷名、章节名匹配。
 * 定位不到返回 null，由阅读器退化为打开第一卷顶部。
 */
export function locateClassicAnchor(
  volumes: ClassicVolume[],
  segment: ClassicSegment,
): ClassicAnchorLocation | null {
  if (!volumes || volumes.length === 0 || !segment) return null

  const segmentText = normalizeForMatch(segment.text ?? '')
  const segmentVolume = normalizeForMatch(segment.volume ?? '')
  const segmentSection = normalizeForMatch(segment.section ?? '')
  const textPrefix = segmentText.slice(0, 12)

  if (textPrefix.length >= 6) {
    for (let volumeIndex = 0; volumeIndex < volumes.length; volumeIndex += 1) {
      const volume = volumes[volumeIndex]
      for (let sectionIndex = 0; sectionIndex < volume.sections.length; sectionIndex += 1) {
        const paragraphs = volume.sections[sectionIndex].paragraphs
        for (let paragraphIndex = 0; paragraphIndex < paragraphs.length; paragraphIndex += 1) {
          const text = normalizeForMatch(paragraphs[paragraphIndex])
          if (!text) continue
          const paragraphPrefix = text.slice(0, 12)
          const hit =
            text.includes(textPrefix) ||
            (paragraphPrefix.length >= 6 && segmentText.includes(paragraphPrefix))
          if (hit) return { volumeIndex, sectionIndex, paragraphIndex }
        }
      }
    }
  }

  const volumeIndexByTitle = segmentVolume
    ? volumes.findIndex((volume) => {
        const title = normalizeForMatch(volume.title)
        if (!title) return false
        return (
          title === segmentVolume ||
          (title.length >= 6 && segmentVolume.startsWith(title)) ||
          (segmentVolume.length >= 6 && title.startsWith(segmentVolume))
        )
      })
    : -1
  if (volumeIndexByTitle >= 0) {
    return { volumeIndex: volumeIndexByTitle, sectionIndex: 0, paragraphIndex: 0 }
  }

  if (!segmentVolume && !segmentSection) return null
  for (let volumeIndex = 0; volumeIndex < volumes.length; volumeIndex += 1) {
    const volume = volumes[volumeIndex]
    for (let sectionIndex = 0; sectionIndex < volume.sections.length; sectionIndex += 1) {
      const sectionTitle = normalizeForMatch(volume.sections[sectionIndex].title)
      if (!sectionTitle) continue
      const byVolume =
        segmentVolume.length >= 6 && commonPrefixLength(sectionTitle, segmentVolume) >= 6
      const byVolumeSection = segmentVolume.length >= 2 && sectionTitle === segmentVolume
      const bySection =
        segmentSection.length >= 4 &&
        (sectionTitle === segmentSection ||
          commonPrefixLength(sectionTitle, segmentSection) >= Math.min(6, segmentSection.length))
      if (byVolume || byVolumeSection || bySection) {
        return { volumeIndex, sectionIndex, paragraphIndex: 0 }
      }
    }
  }
  return null
}
