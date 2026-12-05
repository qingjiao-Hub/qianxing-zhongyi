import { classicSourceIdsFor } from './citationTargets'

export interface ClassicBookMeta {
  source_id: string
  id?: string
  title?: string
  book_name: string
  author: string
  dynasty?: string
  main_category?: string
  sub_category?: string
  file: string
  files?: string[]
  paragraphs: number
  characters: number
  volumes: number
  punctuation_density: number
  no_punctuation: boolean
  category?: string
  license: string
  source: string
  is_public_domain: boolean
}

export interface ClassicsManifest {
  generated_at: string
  license: string
  source: string
  source_url: string
  is_public_domain: boolean
  statement: string
  books: ClassicBookMeta[]
  totals: {
    books: number
    paragraphs: number
    characters: number
  }
}

export interface ClassicParagraph {
  book_name: string
  author: string
  volume: string
  section: string
  paragraph: string
  no_punctuation: boolean
}

export const CLASSICS_BASE = `${import.meta.env.BASE_URL}classics`

const DYNASTY_BY_AUTHOR: Record<string, string> = {
  成无己: '金',
  方有执: '明',
  张卿子: '明末清初',
  柯琴: '清',
  尤怡: '清',
  钱潢: '清',
  丹波元简: '日本江户',
  黄元御: '清',
  吴鞠通: '清',
  汪昂: '清',
  李时珍: '明',
  皇甫谧: '西晋',
}

export const CLASSIC_MAIN_CATEGORIES = ['医理类', '临证类', '本草方剂', '针灸脉学'] as const
export type ClassicMainCategory = (typeof CLASSIC_MAIN_CATEGORIES)[number]

const CATEGORY_BY_SOURCE: Record<string, ClassicMainCategory> = {
  SHSRC0055: '医理类',
  SHSRC0036: '医理类',
  SHSRC0052: '医理类',
  SHSRC0005: '医理类',
  SHSRC0045: '医理类',
  SHSRC0022: '医理类',
  SHSRC0041: '医理类',
  SHSRC0013: '医理类',
  'TCM-001': '医理类',
  'TCM-002': '本草方剂',
  'TCM-003': '针灸脉学',
  'TCM-004': '针灸脉学',
}

export function categoryForBook(book: ClassicBookMeta): string {
  return book.main_category || CATEGORY_BY_SOURCE[book.source_id] || '其他'
}

export const DYNASTY_ORDER = [
  '先秦',
  '汉',
  '晋',
  '南北朝',
  '隋',
  '唐',
  '宋',
  '金',
  '金元',
  '元',
  '明',
  '明末清初',
  '清',
  '日本江户',
  '民国',
  '近现代',
] as const

export function dynastyForBook(book: ClassicBookMeta): string {
  return book.dynasty || dynastyForAuthor(book.author)
}

export function dynastyRank(dynasty: string): number {
  const index = DYNASTY_ORDER.indexOf(dynasty as (typeof DYNASTY_ORDER)[number])
  return index === -1 ? DYNASTY_ORDER.length : index
}

export function sortBooksByDynasty(books: ClassicBookMeta[]): ClassicBookMeta[] {
  return [...books].sort((a, b) => {
    const rank = dynastyRank(dynastyForBook(a)) - dynastyRank(dynastyForBook(b))
    return rank !== 0 ? rank : a.book_name.localeCompare(b.book_name, 'zh-CN')
  })
}

export function mainCategoriesFor(books: ClassicBookMeta[]): string[] {
  const present = new Set(books.map((book) => categoryForBook(book)))
  return [
    ...CLASSIC_MAIN_CATEGORIES.filter((category) => present.has(category)),
    ...[...present].filter(
      (category) =>
        !CLASSIC_MAIN_CATEGORIES.includes(category as ClassicMainCategory) && category !== '其他',
    ),
  ]
}

export function subCategoriesFor(books: ClassicBookMeta[], mainCategory: string): string[] {
  const scoped = mainCategory === '全部' ? books : books.filter((book) => categoryForBook(book) === mainCategory)
  return [...new Set(scoped.map((book) => book.sub_category).filter((value): value is string => Boolean(value)))].sort(
    (a, b) => a.localeCompare(b, 'zh-CN'),
  )
}

export function authorsFor(books: ClassicBookMeta[]): string[] {
  return sortBooksByDynasty(books)
    .map((book) => book.author)
    .filter((author, index, all) => all.indexOf(author) === index)
}

export interface ClassicAuthorIndex {
  author: string
  books: ClassicBookMeta[]
}

/** AI/RAG 前置索引：按医家聚合著作，后续可按 author 精确过滤。 */
export function indexBooksByAuthor(books: ClassicBookMeta[]): Record<string, ClassicBookMeta[]> {
  const index: Record<string, ClassicBookMeta[]> = {}
  for (const book of books) {
    ;(index[book.author] ??= []).push(book)
  }
  for (const entries of Object.values(index)) {
    entries.sort((a, b) => a.book_name.localeCompare(b.book_name, 'zh-CN'))
  }
  return index
}

export function dynastiesFor(books: ClassicBookMeta[]): string[] {
  const present = new Set(books.map((book) => dynastyForBook(book)))
  return [...present].sort((a, b) => dynastyRank(a) - dynastyRank(b))
}

export function dynastyForAuthor(author: string): string {
  return DYNASTY_BY_AUTHOR[author] ?? '古代'
}

export function formatCharacters(count: number): string {
  return `${count.toLocaleString('zh-CN')} 字`
}

export async function fetchClassicsManifest(signal?: AbortSignal): Promise<ClassicsManifest> {
  const response = await fetch(`${CLASSICS_BASE}/manifest.json`, { signal })
  if (!response.ok) throw new Error(`典籍目录加载失败（${response.status}）`)
  const raw = (await response.json()) as {
    generated_at?: string
    books?: Array<Record<string, unknown>>
    totals?: Record<string, unknown>
    [key: string]: unknown
  }
  const books: ClassicBookMeta[] = (raw.books ?? [])
    .filter((entry) => typeof entry.id === 'string' || typeof entry.source_id === 'string')
    .map((entry) => {
      const id = String(entry.source_id ?? entry.id)
      return {
        source_id: id,
        id,
        book_name: String(entry.book_name ?? entry.title ?? id),
        title: String(entry.title ?? entry.book_name ?? id),
        author: String(entry.author ?? '佚名'),
        dynasty: typeof entry.dynasty === 'string' ? entry.dynasty : undefined,
        main_category: typeof entry.main_category === 'string' ? entry.main_category : undefined,
        sub_category: typeof entry.sub_category === 'string' ? entry.sub_category : undefined,
        file: String(entry.file ?? `${id}.json`),
        files: Array.isArray(entry.files)
          ? entry.files.filter((file): file is string => typeof file === 'string')
          : undefined,
        paragraphs: Number(entry.paragraphs ?? entry.segments ?? 0) || 0,
        characters: Number(entry.characters ?? 0) || 0,
        volumes: Number(entry.volumes ?? 0) || 0,
        punctuation_density: Number(entry.punctuation_density ?? 0) || 0,
        no_punctuation: Boolean(entry.no_punctuation),
        license: String(entry.license ?? 'public-domain'),
        source: String(entry.source ?? ''),
        is_public_domain: entry.is_public_domain !== false,
      }
    })
  return {
    generated_at: String(raw.generated_at ?? ''),
    license: String(raw.license ?? 'public-domain'),
    source: String(raw.source ?? ''),
    source_url: String(raw.source_url ?? ''),
    is_public_domain: raw.is_public_domain !== false,
    statement: String(raw.statement ?? '仅供学习使用。'),
    books,
    totals: {
      books: Number(raw.totals?.books ?? books.length) || books.length,
      paragraphs: Number(raw.totals?.paragraphs ?? raw.totals?.segments ?? 0) || 0,
      characters: Number(raw.totals?.characters ?? 0) || 0,
    },
  }
}

export async function fetchClassicBook(
  file: string,
  signal?: AbortSignal,
): Promise<ClassicParagraph[]> {
  const response = await fetch(`${CLASSICS_BASE}/${encodeURIComponent(file)}`, { signal })
  if (!response.ok) throw new Error(`典籍正文加载失败（${response.status}）`)
  return (await response.json()) as ClassicParagraph[]
}

const classicBookCache = new Map<string, { book: ClassicBookMeta; paragraphs: ClassicParagraph[] }>()
let lastLoadedClassicSourceId = ''

export function getCachedClassicBook(
  sourceId: string,
): { book: ClassicBookMeta; paragraphs: ClassicParagraph[] } | null {
  checkLastLoaded()
  const direct = classicBookCache.get(sourceId)
  if (direct) return direct
  for (const entry of classicBookCache.values()) {
    if (entry.book.source_id === sourceId || entry.book.id === sourceId) return entry
  }
  return null
}

export function getLastLoadedClassicSourceId(): string {
  checkLastLoaded()
  return lastLoadedClassicSourceId
}

function checkLastLoaded(): void {
  if (lastLoadedClassicSourceId) return
  try {
    lastLoadedClassicSourceId = sessionStorage.getItem('shanghan.classics.last.v1') ?? ''
  } catch {
    lastLoadedClassicSourceId = ''
  }
}

function rememberLoaded(book: ClassicBookMeta): void {
  lastLoadedClassicSourceId = book.source_id
  try {
    sessionStorage.setItem('shanghan.classics.last.v1', book.source_id)
  } catch {
    // ignore
  }
}

/** 加载一本典籍：manifest 里的 source_id 与路由里的书 id 可能不同，沿用 citation 对照表。 */
export async function loadClassicBook(
  sourceId: string,
  signal?: AbortSignal,
  manifest?: ClassicsManifest,
): Promise<{ book: ClassicBookMeta; paragraphs: ClassicParagraph[] }> {
  const cached = getCachedClassicBook(sourceId)
  if (cached) {
    rememberLoaded(cached.book)
    return cached
  }
  const currentManifest = manifest ?? (await fetchClassicsManifest(signal))
  const candidates = classicSourceIdsFor(sourceId)
  let book: ClassicBookMeta | undefined
  for (const candidate of candidates) {
    book = currentManifest.books.find(
      (entry) => entry.source_id === candidate || entry.id === candidate,
    )
    if (book) break
  }
  if (!book) throw new Error('没有找到这本典籍')
  const files = book.files && book.files.length > 0 ? book.files : [book.file]
  const chunks = await Promise.all(files.map((file) => fetchClassicBook(file, signal)))
  const result = { book, paragraphs: chunks.flat() }
  classicBookCache.set(sourceId, result)
  classicBookCache.set(book.source_id, result)
  rememberLoaded(book)
  return result
}

export function classicSectionId(volumeTitle: string, sectionTitle: string): string {
  return encodeURIComponent(`${volumeTitle}__${sectionTitle}`)
}

export function decodeClassicSectionId(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export interface ClassicDirectoryReturn {
  expandedVolume: string
  scrollY: number
}

const CLASSIC_RETURN_KEY = 'shanghan.classics.return.v1'

export function rememberClassicDirectory(
  path: string,
  value: ClassicDirectoryReturn,
): void {
  try {
    const raw = sessionStorage.getItem(CLASSIC_RETURN_KEY)
    const map = raw ? JSON.parse(raw) : {}
    sessionStorage.setItem(
      CLASSIC_RETURN_KEY,
      JSON.stringify({ ...(map && typeof map === 'object' ? map : {}), [path]: value }),
    )
  } catch {
    // 返回位置只是增强功能。
  }
}

export function takeClassicDirectory(path: string): ClassicDirectoryReturn | null {
  try {
    const raw = sessionStorage.getItem(CLASSIC_RETURN_KEY)
    if (!raw) return null
    const map = JSON.parse(raw)
    if (!map || typeof map !== 'object') return null
    const value = map[path]
    if (!value || typeof value !== 'object' || typeof value.scrollY !== 'number') return null
    delete map[path]
    sessionStorage.setItem(CLASSIC_RETURN_KEY, JSON.stringify(map))
    return {
      expandedVolume: typeof value.expandedVolume === 'string' ? value.expandedVolume : '',
      scrollY: value.scrollY,
    }
  } catch {
    return null
  }
}

export interface FlatClassicSection {
  volume: ClassicVolume
  section: ClassicSection
  index: number
}

export function flattenClassicSections(volumes: ClassicVolume[]): FlatClassicSection[] {
  return volumes.flatMap((volume) =>
    volume.sections.map((section) => ({ volume, section, index: 0 })),
  ).map((entry, index) => ({ ...entry, index }))
}

export function findClassicSection(
  volumes: ClassicVolume[],
  sectionId: string,
): FlatClassicSection | null {
  const decoded = decodeClassicSectionId(sectionId)
  return (
    flattenClassicSections(volumes).find(
      (entry) =>
        entry.section.id === sectionId ||
        decodeClassicSectionId(entry.section.id) === decoded,
    ) ?? null
  )
}

export interface ClassicSection {
  id: string
  title: string
  paragraphs: string[]
}

export interface ClassicVolume {
  id: string
  title: string
  sections: ClassicSection[]
  paragraphCount: number
}

/** 按原书 volume / section 顺序归组，空标题归入“正文”。 */
export function groupClassicVolumes(paragraphs: ClassicParagraph[]): ClassicVolume[] {
  const volumes: ClassicVolume[] = []
  const volumeMap = new Map<string, ClassicVolume>()

  for (const item of paragraphs) {
    const volumeTitle = item.volume?.trim() || '正文'
    let volume = volumeMap.get(volumeTitle)
    if (!volume) {
      volume = {
        id: encodeURIComponent(volumeTitle),
        title: volumeTitle,
        sections: [],
        paragraphCount: 0,
      }
      volumeMap.set(volumeTitle, volume)
      volumes.push(volume)
    }

    const sectionTitle = item.section?.trim() || '正文'
    let section = volume.sections.find((entry) => entry.title === sectionTitle)
    if (!section) {
      section = {
        id: encodeURIComponent(`${volumeTitle}__${sectionTitle}`),
        title: sectionTitle,
        paragraphs: [],
      }
      volume.sections.push(section)
    }
    section.paragraphs.push(item.paragraph)
    volume.paragraphCount += 1
  }

  return volumes
}
