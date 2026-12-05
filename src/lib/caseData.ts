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

export function indexEntryToCase(entry: CaseIndexEntry): TrainingCase {
  return {
    case_id: entry.id,
    source_book: entry.book,
    source_volume: entry.vol,
    source_chapter: entry.chap,
    category_l1: entry.cat,
    source_locator: '',
    six_channel: entry.chan,
    six_channel_verified: false,
    chief_complaint: entry.cc,
    four_diagnoses: EMPTY_DIAGNOSES,
    pattern: '',
    formula: '',
    formula_primary: '',
    original_text: '',
    clause_refs: [],
    confidence: entry.conf,
    symptoms_text: '',
    pulse: '',
    low_info: false,
    outcome: '',
    pitfall: '',
    physician: '',
    dynasty: '',
    trainable: entry.trainable !== false,
    shard: entry.shard,
    case_class: entry.class,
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
  const base = indexEntryToCase(entry)
  return {
    ...base,
    source_locator: detail.source_locator ?? base.source_locator,
    original_text: detail.original_text ?? '',
    pattern: detail.pattern ?? '',
    formula: detail.formula ?? '',
    formula_primary: detail.formula_primary ?? '',
    masked_text: detail.masked_text,
    clause_refs: Array.isArray(detail.clause_refs) ? detail.clause_refs : [],
    outcome: detail.outcome ?? '',
    pitfall: detail.pitfall ?? '',
    physician: detail.physician ?? '',
    dynasty: detail.dynasty ?? '',
    case_class: detail.case_class ?? base.case_class,
  }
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
