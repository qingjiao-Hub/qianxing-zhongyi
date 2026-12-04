export const MASTER_GROUPS = ['伤寒注家', '普及综合', '本草', '温病', '杂病', '金元', '其他'] as const
export type MasterGroup = (typeof MASTER_GROUPS)[number]

export interface MasterWork {
  id: string
  title: string
  file: string
  files: string[]
  characters: number
  bytes: number
}

export interface Master {
  id: string
  name: string
  dynasty: string
  group: MasterGroup
  tags: string[]
  positioning: string | null
  works: MasterWork[]
  bookCount: number
  characters: number
}

const INDEX_BASE = `${import.meta.env.BASE_URL}data/index`

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function asNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

const GROUP_CODES: Record<string, MasterGroup> = {
  'shanghan-annotator': '伤寒注家',
  general: '普及综合',
  bencao: '本草',
  wenbing: '温病',
  zabing: '杂病',
  jinjuan: '金元',
  jinyuan: '金元',
  other: '其他',
}

function normalizeGroup(value: unknown): MasterGroup {
  const text = asText(value)
  if (GROUP_CODES[text]) return GROUP_CODES[text]
  return (MASTER_GROUPS as readonly string[]).includes(text) ? (text as MasterGroup) : '其他'
}

function normalizeWork(raw: unknown): MasterWork | null {
  if (typeof raw === 'string') {
    const id = raw.trim()
    return id
      ? { id, title: id, file: `${id}.json`, files: [`${id}.json`], characters: 0, bytes: 0 }
      : null
  }
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  const id =
    asText(record.source_id) ||
    asText(record.bookId) ||
    asText(record.book_id) ||
    asText(record.id)
  if (!id) return null
  const title = asText(record.title) || asText(record.book_name) || asText(record.name) || id
  const rawParts = record.parts ?? record.files
  const parts = Array.isArray(rawParts)
    ? rawParts.filter((part): part is string => typeof part === 'string')
    : []
  const file =
    asText(record.file) ||
    asText(record.index_file) ||
    asText(record.indexFile) ||
    asText(record.index) ||
    `${id}.json`
  const files = parts.length > 0
    ? parts.map((part) => (part.endsWith('.json') ? part : `${part}.json`))
    : [file]
  return {
    id,
    title,
    file: files[0],
    files,
    characters: asNumber(record.characters) || asNumber(record.char_count) || asNumber(record.word_count),
    bytes: asNumber(record.bytes) || asNumber(record.size) || 0,
  }
}

function normalizeMaster(raw: unknown, index: number): Master | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  const name = asText(record.name) || asText(record.author_name) || asText(record.author)
  if (!name) return null
  const id = asText(record.id) || asText(record.author_id) || `master-${index + 1}`
  const rawWorks = record.works ?? record.books ?? record.著作
  const works = Array.isArray(rawWorks)
    ? rawWorks.map(normalizeWork).filter((work): work is MasterWork => Boolean(work))
    : []
  const rawIndexFiles = record.index_files ?? record.indexFiles ?? record.index_file
  const indexFiles = Array.isArray(rawIndexFiles)
    ? rawIndexFiles.filter((file): file is string => typeof file === 'string')
    : typeof rawIndexFiles === 'string'
      ? [rawIndexFiles]
      : []
  const fallbackWorks = indexFiles.map((file, workIndex) => ({
    id: `${id}-index-${workIndex + 1}`,
    title: name,
    file,
    files: [file],
    characters: 0,
    bytes: 0,
  }))
  const allWorks = works.length > 0 ? works : fallbackWorks
  const rawPositioning = record.positioning ?? record.position ?? record.description
  const rawTags = record.tags
  const tags = Array.isArray(rawTags)
    ? rawTags.filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0)
    : []
  return {
    id,
    name,
    dynasty: asText(record.dynasty) || asText(record.era) || '未详',
    group: normalizeGroup(record.group ?? record.category ?? record.group_name),
    tags,
    positioning: typeof rawPositioning === 'string' && rawPositioning.trim() ? rawPositioning.trim() : null,
    works: allWorks,
    bookCount: asNumber(record.book_count) || asNumber(record.bookCount) || allWorks.length,
    characters: asNumber(record.characters) || asNumber(record.char_count) || allWorks.reduce((sum, work) => sum + work.characters, 0),
  }
}

let mastersPromise: Promise<Master[]> | null = null

function extractList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload
  if (!payload || typeof payload !== 'object') return []
  const record = payload as Record<string, unknown>
  for (const key of ['authors', 'masters', 'list', 'items', 'data']) {
    if (Array.isArray(record[key])) return record[key] as unknown[]
  }
  if (record.authors && typeof record.authors === 'object') {
    return Object.values(record.authors as Record<string, unknown>)
  }
  return []
}

/** authors.json 不存在、损坏或网络失败时返回空列表，页面自行降级。 */
export async function loadMasters(fetcher: typeof fetch = fetch): Promise<Master[]> {
  if (!mastersPromise) {
    mastersPromise = (async () => {
      try {
        const response = await fetcher(`${INDEX_BASE}/authors.json`, { cache: 'no-cache' })
        if (!response.ok) return []
        const payload = (await response.json()) as unknown
        return extractList(payload)
          .map(normalizeMaster)
          .filter((master): master is Master => Boolean(master))
          .sort((a, b) => {
            const groupDiff = MASTER_GROUPS.indexOf(a.group) - MASTER_GROUPS.indexOf(b.group)
            return groupDiff || a.name.localeCompare(b.name, 'zh-CN')
          })
      } catch {
        return []
      }
    })()
  }
  return mastersPromise
}

export function clearMastersCache(): void {
  mastersPromise = null
}

export function mastersByGroup(masters: Master[]): Array<{ group: MasterGroup; authors: Master[] }> {
  return MASTER_GROUPS.map((group) => ({
    group,
    authors: masters.filter((author) => author.group === group),
  })).filter((entry) => entry.authors.length > 0)
}

export function masterIndexUrl(work: MasterWork, file = work.file): string {
  const name = file.endsWith('.json') ? file : `${file}.json`
  return `${INDEX_BASE}/${name.replace(/^\/+/, '')}`
}

export function masterWorkHref(work: MasterWork): string {
  return `/classics/${encodeURIComponent(work.id)}`
}

export const MAIN_COMMENTATOR_NAMES = [
  '成无己',
  '方有执',
  '张卿子',
  '柯琴',
  '尤怡',
  '钱潢',
  '丹波元简',
  '黄元御',
  '陈修园',
  '徐灵胎',
  '郑钦安',
  '唐容川',
  '王好古',
] as const

/** tags 缺失或没有任何「经方注家」时，按固定名单兜底。 */
export function selectMainCommentators(masters: Master[]): Master[] {
  const tagged = masters.filter((master) => master.tags.includes('经方注家'))
  const pool = tagged.length > 0 ? tagged : masters
  return MAIN_COMMENTATOR_NAMES
    .map((name) => pool.find((master) => master.name === name))
    .filter((master): master is Master => Boolean(master))
}

export const EXTRA_MASTER_GROUPS = ['本草', '温病', '杂病', '脾胃', '其他'] as const

function extraGroupFor(master: Master): (typeof EXTRA_MASTER_GROUPS)[number] {
  if (master.tags.includes('脾胃')) return '脾胃'
  if (master.group === '本草') return '本草'
  if (master.group === '温病') return '温病'
  if (master.group === '杂病') return '杂病'
  return '其他'
}

export function extraMastersByGroup(
  masters: Master[],
  main: Master[],
): Array<{ group: (typeof EXTRA_MASTER_GROUPS)[number]; authors: Master[] }> {
  const mainIds = new Set(main.map((master) => master.id))
  const remaining = masters.filter((master) => !mainIds.has(master.id))
  return EXTRA_MASTER_GROUPS.map((group) => ({
    group,
    authors: remaining.filter((master) => extraGroupFor(master) === group),
  })).filter((entry) => entry.authors.length > 0)
}
