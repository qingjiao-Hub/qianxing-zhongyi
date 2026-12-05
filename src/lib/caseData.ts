import type { TrainingCase, FourDiagnoses } from './training'

export interface CaseIndexEntry {
  id: string
  cc: string
  book: string
  vol: string
  chap: string
  cat: string
  cat2?: string
  chan: string
  conf: 'A' | 'B'
  trainable: boolean
  class?: string
  shard: string
}

export interface CaseIndex {
  version: number
  generated_at: string
  totals: { cases: number; shards: number }
  cases: CaseIndexEntry[]
}

export interface CaseShardCase {
  id: string
  original_text?: string
  pattern?: string
  formula?: string
  formula_primary?: string
  outcome?: string
  masked_text?: string
  clause_refs?: string[]
  source_locator?: string
  pitfall?: string
  physician?: string
  dynasty?: string
  case_class?: string
  class_reason?: string
}

export interface CaseShard {
  id: string
  book?: string
  volume?: string
  cases: CaseShardCase[]
}

export interface FullTextCase {
  id: string
  book: string
  vol: string
  chap: string
  text: string
}

const EMPTY_DIAGNOSES: FourDiagnoses = {
  inspection: '',
  auscultation_olfaction: '',
  inquiry: '',
  palpation: '',
}

let indexPromise: Promise<CaseIndex> | null = null
const shardCache = new Map<string, Promise<CaseShard>>()
let fullTextPromise: Promise<FullTextCase[]> | null = null

function caseDataUrl(path: string): string {
  return `${import.meta.env.BASE_URL}data/cases/${path}`
}

async function fetchJson(fetcher: typeof fetch, url: string, noStore?: boolean): Promise<unknown> {
  const response = await fetcher(url, noStore ? { cache: 'no-store' } : undefined)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

function safeIndexText(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback
  const text = value.trim()
  if (!text || /^\d+$/.test(text)) return fallback
  return text
}

function isNumericValue(value: unknown): boolean {
  return (
    typeof value === 'number' ||
    (typeof value === 'string' && /^\d+$/.test(value.trim()))
  )
}

export function indexEntryToCase(entry: CaseIndexEntry): TrainingCase {
  const invalidBook = isNumericValue(entry.book)
  return {
    case_id: safeIndexText(entry.id, '(未知)'),
    source_book: safeIndexText(entry.book, '未标书名'),
    source_volume: safeIndexText(entry.vol, '未标卷'),
    source_chapter: safeIndexText(entry.chap, '未标章节'),
    category_l1: safeIndexText(entry.cat, ''),
    source_locator: '',
    six_channel: safeIndexText(entry.chan, '未归'),
    six_channel_verified: false,
    chief_complaint: safeIndexText(entry.cc, ''),
    four_diagnoses: EMPTY_DIAGNOSES,
    pattern: '',
    formula: '',
    formula_primary: '',
    original_text: '',
    clause_refs: [],
    confidence: entry.conf === 'B' ? 'B' : 'A',
    symptoms_text: '',
    pulse: '',
    low_info: false,
    outcome: '',
    pitfall: '',
    physician: '',
    dynasty: '',
    trainable: entry.trainable !== false,
    shard: safeIndexText(entry.shard, ''),
    case_class: typeof entry.class === 'string' && !isNumericValue(entry.class)
      ? entry.class
      : undefined,
    data_invalid: invalidBook,
  }
}

export function indexEntryToCaseFromShard(
  entry: CaseIndexEntry,
  detail: CaseShardCase,
): TrainingCase {
  const base = indexEntryToCase(entry)
  return {
    ...base,
    source_locator: safeIndexText(detail.source_locator, base.source_locator),
    original_text: safeIndexText(detail.original_text, ''),
    pattern: safeIndexText(detail.pattern, ''),
    formula: safeIndexText(detail.formula, ''),
    formula_primary: safeIndexText(detail.formula_primary, ''),
    masked_text: typeof detail.masked_text === 'string' ? detail.masked_text : undefined,
    clause_refs: Array.isArray(detail.clause_refs)
      ? detail.clause_refs.filter((ref): ref is string => typeof ref === 'string')
      : [],
    outcome: safeIndexText(detail.outcome, ''),
    pitfall: safeIndexText(detail.pitfall, ''),
    physician: safeIndexText(detail.physician, ''),
    dynasty: safeIndexText(detail.dynasty, ''),
    case_class:
      typeof detail.case_class === 'string' && !isNumericValue(detail.case_class)
        ? detail.case_class
        : base.case_class,
  }
}

export function fullTextToCase(entry: FullTextCase): TrainingCase {
  return {
    ...indexEntryToCase({
      id: entry.id,
      cc: '',
      book: entry.book,
      vol: entry.vol,
      chap: entry.chap,
      cat: '',
      chan: '未归',
      conf: 'A',
      trainable: true,
      shard: '',
    }),
    original_text: entry.text,
  }
}

export async function loadCaseIndex(
  fetcher: typeof fetch = fetch,
  noStore = false,
): Promise<CaseIndex> {
  if (!indexPromise) {
    indexPromise = fetchJson(fetcher, caseDataUrl('index.json'), noStore).then((raw) => {
      const value = raw as { cases?: unknown; totals?: unknown }
      if (!value || !Array.isArray(value.cases)) {
        throw new Error('案例索引格式错误')
      }
      return {
        version: Number((raw as { version?: unknown }).version ?? 1) || 1,
        generated_at: String((raw as { generated_at?: unknown }).generated_at ?? ''),
        totals: {
          cases: Number((raw as { totals?: { cases?: unknown } }).totals?.cases ?? value.cases.length) || value.cases.length,
          shards: Number((raw as { totals?: { shards?: unknown } }).totals?.shards ?? 0) || 0,
        },
        cases: value.cases as CaseIndexEntry[],
      }
    })
  }
  try {
    return await indexPromise
  } catch (error) {
    indexPromise = null
    throw error
  }
}

export async function loadCaseShard(
  shardId: string,
  fetcher: typeof fetch = fetch,
): Promise<CaseShard> {
  const existing = shardCache.get(shardId)
  if (existing) return existing
  const pending = fetchJson(fetcher, caseDataUrl(`shards/${shardId}.json`)).then((raw) => {
    const value = raw as { cases?: unknown }
    if (!value || !Array.isArray(value.cases)) throw new Error('医案分片格式错误')
    return raw as CaseShard
  })
  shardCache.set(shardId, pending)
  try {
    return await pending
  } catch (error) {
    shardCache.delete(shardId)
    throw error
  }
}

export async function loadCaseDetail(caseId: string): Promise<TrainingCase> {
  const index = await loadCaseIndex()
  const entry = index.cases.find((item) => item.id === caseId)
  if (!entry) throw new Error('没有找到这条医案')
  const shard = await loadCaseShard(entry.shard)
  const detail = shard.cases.find((item) => item.id === caseId)
  if (!detail) throw new Error('分片中缺少这条医案')
  return indexEntryToCaseFromShard(entry, detail)
}

export async function loadFullText(
  fetcher: typeof fetch = fetch,
): Promise<FullTextCase[]> {
  if (!fullTextPromise) {
    fullTextPromise = fetchJson(fetcher, caseDataUrl('fulltext.json')).then((raw) => {
      const value = raw as { cases?: unknown }
      if (!value || !Array.isArray(value.cases)) throw new Error('医案全文库格式错误')
      return value.cases as FullTextCase[]
    })
  }
  try {
    return await fullTextPromise
  } catch (error) {
    fullTextPromise = null
    throw error
  }
}

export function resetCaseDataCache(): void {
  indexPromise = null
  shardCache.clear()
  fullTextPromise = null
}
