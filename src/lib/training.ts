import { parseFormulaIngredients } from './herbComparison'
import { indexEntryToCase, loadCaseIndex } from './caseData'

export const TRAINING_CHANNELS = ['太阳', '阳明', '少阳', '太阴', '少阴', '厥阴', '未归'] as const
export type TrainingChannel = (typeof TRAINING_CHANNELS)[number]

export const TRAIN_CATEGORIES = [
  '伤寒',
  '温病',
  '疟痢',
  '中风',
  '虚劳',
  '痰饮',
  '血证',
  '妇人',
  '小儿',
  '外科',
  '五官',
  '杂病',
] as const
export type TrainCategory = (typeof TRAIN_CATEGORIES)[number]

export interface FourDiagnoses {
  inspection: string
  auscultation_olfaction: string
  inquiry: string
  palpation: string
}

export type FormulaSource = 'library' | 'external' | 'none'
export type CaseType = 'real' | 'virtual' | 'uncertain'

export const CASE_TYPE_LABELS: Record<CaseType, string> = {
  real: '真实',
  virtual: '虚拟',
  uncertain: '存疑',
}

export function caseTypeLabel(item: TrainingCase): string {
  return item.case_type ? CASE_TYPE_LABELS[item.case_type] : ''
}

export interface TrainingCase {
  case_id: string
  source_book: string
  source_volume: string
  source_chapter: string
  category_l1: string
  source_locator: string
  six_channel: string
  six_channel_verified?: boolean
  chief_complaint: string
  four_diagnoses: FourDiagnoses
  pattern: string
  formula: string
  formula_primary: string
  first_visit_text?: string
  later_visits?: string[]
  multi_visit?: boolean
  formula_source?: FormulaSource
  case_type?: CaseType
  masked_text?: string
  trainable?: boolean
  shard?: string
  case_class?: string
  data_invalid?: boolean
  original_text: string
  clause_refs: string[]
  confidence: 'A' | 'B'
  symptoms_text: string
  pulse: string
  low_info: boolean
  outcome?: string
  pitfall?: string
  physician?: string
  dynasty?: string
}

export interface FormulaLexicon {
  formulaNames: string[]
  herbNames: string[]
}

/** 只有整批当前数据都明确标记 true，才把六经作为已校验口径。 */
export function isSixChannelVerified(cases: TrainingCase[]): boolean {
  return cases.length > 0 && cases.every((item) => item.six_channel_verified === true)
}

export interface TrainingData {
  cases: TrainingCase[]
  categoryMap: Record<string, string> | null
  lexicon: FormulaLexicon | null
  source: 'index' | 'v2' | 'fallback'
  skipped: SkippedCase[]
  fallbackReason?: string
}

const REQUIRED_FIELDS: Array<keyof TrainingCase> = [
  'case_id',
  'source_book',
  'source_volume',
  'source_chapter',
  'category_l1',
  'source_locator',
  'six_channel',
  'chief_complaint',
  'four_diagnoses',
  'pattern',
  'original_text',
  'confidence',
]

function asText(value: unknown, field: string, caseId: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`医案 ${caseId} 缺少字段 ${field}`)
  }
  return value
}

function asDiagnoses(value: unknown, caseId: string): FourDiagnoses {
  if (!value || typeof value !== 'object') {
    throw new Error(`医案 ${caseId} 缺少字段 four_diagnoses`)
  }
  const record = value as Record<string, unknown>
  return {
    inspection: typeof record.inspection === 'string' ? record.inspection : '',
    auscultation_olfaction:
      typeof record.auscultation_olfaction === 'string' ? record.auscultation_olfaction : '',
    inquiry: typeof record.inquiry === 'string' ? record.inquiry : '',
    palpation: typeof record.palpation === 'string' ? record.palpation : '',
  }
}

export interface SkippedCase {
  caseId: string
  reason: string
}

export interface NormalizeV2Result {
  cases: TrainingCase[]
  skipped: SkippedCase[]
  missing: string[]
}

/** 逐条解析：单条坏数据只跳过，只有整批没有任何可用医案时才失败。 */
export function normalizeV2Cases(input: unknown): NormalizeV2Result {
  if (!Array.isArray(input)) throw new Error('medical-cases-v2.json 不是数组')
  const missing: string[] = []
  const skipped: SkippedCase[] = []
  const cases: TrainingCase[] = []
  for (const raw of input) {
    const record = raw as Record<string, unknown>
    const caseId = typeof record.case_id === 'string' && record.case_id.trim()
      ? record.case_id.trim()
      : '(未知)'
    const localMissing = REQUIRED_FIELDS.filter(
      (field) => record[field] === undefined || record[field] === null,
    )
    if (localMissing.length > 0) {
      for (const field of localMissing) missing.push(`${caseId}:${field}`)
      skipped.push({ caseId, reason: `缺少字段：${localMissing.join('、')}` })
      continue
    }
    try {
      const confidence = String(record.confidence).toUpperCase()
      if (confidence !== 'A' && confidence !== 'B') {
        throw new Error(`confidence 不是 A/B：${String(record.confidence)}`)
      }
      const clauses = Array.isArray(record.clause_refs)
        ? record.clause_refs.filter((item) => typeof item === 'string')
        : []
      const symptoms = typeof record.symptoms_text === 'string' ? record.symptoms_text : ''
      const pulse = typeof record.pulse === 'string' ? record.pulse : ''
      cases.push({
        case_id: caseId,
        source_book: asText(record.source_book, 'source_book', caseId),
        source_volume: asText(record.source_volume, 'source_volume', caseId),
        source_chapter: asText(record.source_chapter, 'source_chapter', caseId),
        category_l1: asText(record.category_l1, 'category_l1', caseId),
        source_locator: asText(record.source_locator, 'source_locator', caseId),
        six_channel: asText(record.six_channel, 'six_channel', caseId),
        six_channel_verified: record.six_channel_verified === true,
        chief_complaint: asText(record.chief_complaint, 'chief_complaint', caseId),
        four_diagnoses: asDiagnoses(record.four_diagnoses, caseId),
        pattern: asText(record.pattern, 'pattern', caseId),
        formula:
          typeof record.formula === 'string'
            ? record.formula.trim()
            : typeof record.formula_primary === 'string'
              ? record.formula_primary.trim()
              : '',
        formula_primary:
          typeof record.formula_primary === 'string' ? record.formula_primary.trim() : '',
        first_visit_text:
          typeof record.first_visit_text === 'string' && record.first_visit_text.trim()
            ? record.first_visit_text.trim()
            : undefined,
        later_visits: Array.isArray(record.later_visits)
          ? record.later_visits.filter((item): item is string => typeof item === 'string')
          : undefined,
        multi_visit: record.multi_visit === true,
        formula_source:
          record.formula_source === 'library' ||
          record.formula_source === 'external' ||
          record.formula_source === 'none'
            ? record.formula_source
            : undefined,
        case_type:
          record.case_type === 'real' ||
          record.case_type === 'virtual' ||
          record.case_type === 'uncertain'
            ? record.case_type
            : undefined,
        masked_text:
          typeof record.masked_text === 'string' && record.masked_text.trim()
            ? record.masked_text.trim()
            : undefined,
        trainable: record.trainable !== false,
        original_text: asText(record.original_text, 'original_text', caseId),
        clause_refs: clauses,
        confidence,
        symptoms_text: symptoms,
        pulse,
        low_info: Boolean(record.low_info) || symptoms.trim().length < 8,
        outcome: typeof record.outcome === 'string' ? record.outcome : '',
        pitfall: typeof record.pitfall === 'string' ? record.pitfall : '',
        physician: typeof record.physician === 'string' ? record.physician : '',
        dynasty: typeof record.dynasty === 'string' ? record.dynasty : '',
      })
    } catch (reason) {
      skipped.push({
        caseId,
        reason: reason instanceof Error ? reason.message : '字段解析失败',
      })
    }
  }
  if (cases.length === 0) {
    throw new Error(
      `医案主数据没有可用记录（共 ${input.length} 条，异常 ${skipped.length} 条）：${
        skipped.slice(0, 3).map((item) => `${item.caseId} ${item.reason}`).join('；') || '空数组'
      }`,
    )
  }
  return { cases, skipped, missing }
}

/** classic-cases.json 只有 10 条旧样本；作为 v2 不存在时的降级数据。 */
export function normalizeFallbackCases(
  input: unknown,
  categoryMap: Record<string, string> | null,
): TrainingCase[] {
  if (!Array.isArray(input)) throw new Error('classic-cases.json 不是数组')
  return input.map((raw, index) => {
    const record = raw as Record<string, unknown>
    const caseId = typeof record.case_id === 'string' ? record.case_id : `fallback-${index + 1}`
    const diagnoses = asDiagnoses(record.four_diagnoses, caseId)
    const primary = String(record.formula ?? '').replace(/[（(][^）)]*[）)]/g, '').split(/[、,，/／]/)[0].trim()
    const chapter = typeof record.source_chapter === 'string' ? record.source_chapter : ''
    const symptoms = [
      diagnoses.inspection,
      diagnoses.auscultation_olfaction,
      diagnoses.inquiry,
      diagnoses.palpation,
    ]
      .filter((value) => value && value !== '原文未载')
      .join(' ')
    return {
      case_id: caseId,
      source_book: typeof record.source_book === 'string' ? record.source_book : '医案',
      source_volume: '',
      source_chapter: chapter,
      category_l1: categoryMap?.[chapter] ?? '',
      source_locator: '',
      six_channel: typeof record.six_channel === 'string' ? record.six_channel : '未归',
      six_channel_verified: false,
      chief_complaint: typeof record.chief_complaint === 'string' ? record.chief_complaint : '',
      four_diagnoses: diagnoses,
      pattern: typeof record.pattern === 'string' ? record.pattern : '',
      formula: typeof record.formula === 'string' ? record.formula : primary,
      formula_primary: primary,
      original_text: typeof record.source_excerpt === 'string' ? record.source_excerpt : '',
      clause_refs: [],
      confidence: 'A' as const,
      symptoms_text: symptoms || String(record.chief_complaint ?? ''),
      pulse: diagnoses.palpation || '原文未载',
      low_info: symptoms.trim().length < 8,
      outcome: typeof record.outcome === 'string' ? record.outcome : '',
      pitfall: '',
    }
  })
}

async function fetchJson(
  fetcher: typeof fetch,
  url: string,
  noStore = false,
): Promise<unknown> {
  const response = noStore ? await fetcher(url, { cache: 'no-store' }) : await fetcher(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

export function buildFormulaLexicon(input: unknown): FormulaLexicon | null {
  if (!Array.isArray(input)) return null
  const formulaNames: string[] = []
  const herbNames = new Set<string>()
  for (const raw of input) {
    const formula = raw as { formula_name?: unknown; ingredients?: unknown }
    if (typeof formula.formula_name === 'string') formulaNames.push(formula.formula_name)
    if (Array.isArray(formula.ingredients)) {
      for (const ingredient of parseFormulaIngredients(
        formula.ingredients.filter((item): item is string => typeof item === 'string'),
      )) {
        if (ingredient.name.length >= 2) herbNames.add(ingredient.name)
      }
    }
  }
  if (formulaNames.length === 0 && herbNames.size === 0) return null
  return { formulaNames, herbNames: [...herbNames] }
}

/** 闭卷第 1 步只展示症状；把混入症状段的方名/药名替换掉，避免泄题。 */
export function blindTrainingText(text: string, lexicon: FormulaLexicon | null): string {
  if (!lexicon || !text) return text
  const terms = [...lexicon.formulaNames, ...lexicon.herbNames]
    .filter((term) => term.length >= 2)
    .sort((a, b) => b.length - a.length)
  let result = text
  for (const term of terms) result = result.split(term).join('〔略〕')
  return result
}

/** 第 1 步只允许出现主诉、症状、脉象；四诊与作者答案都不进入这个视图。 */
export function stepOneView(item: TrainingCase, lexicon: FormulaLexicon | null) {
  const pulse = item.pulse.trim()
  return {
    chief: blindTrainingText(item.chief_complaint, lexicon),
    symptoms: blindTrainingText(item.symptoms_text || item.chief_complaint, lexicon),
    pulse: pulse && pulse !== '原文未载' ? blindTrainingText(pulse, lexicon) : null,
  }
}

let trainingCache: Promise<TrainingData> | null = null

export const TRAINING_DATA_VERSION =
  typeof __DATA_VERSION__ === 'string' ? __DATA_VERSION__ : 'dev'

export function resetTrainingDataCache(): void {
  trainingCache = null
}

export async function loadTrainingData(
  fetcher: typeof fetch = fetch,
  options: { noStore?: boolean } = {},
): Promise<TrainingData> {
  if (trainingCache) return trainingCache
  trainingCache = (async () => {
    const base = import.meta.env.BASE_URL
    const version = encodeURIComponent(TRAINING_DATA_VERSION)
    const dataUrl = (file: string) => `${base}data/${file}?v=${version}`
    const noStore = options.noStore ?? false
    let categoryMap: Record<string, string> | null = null
    try {
      const map = await fetchJson(fetcher, dataUrl('category-map.json'), noStore)
      if (map && typeof map === 'object' && !Array.isArray(map)) {
        categoryMap = map as Record<string, string>
      }
    } catch {
      categoryMap = null
    }

    let lexicon: FormulaLexicon | null = null
    try {
      lexicon = buildFormulaLexicon(await fetchJson(fetcher, dataUrl('formulas.json'), noStore))
    } catch {
      lexicon = null
    }

    let fallbackReason = ''
    try {
      const index = await loadCaseIndex(fetcher, noStore)
      if (index.cases.length === 0) throw new Error('案例索引为空')
      return {
        cases: index.cases.map(indexEntryToCase),
        categoryMap,
        lexicon,
        source: 'index' as const,
        skipped: [],
      }
    } catch (reason) {
      fallbackReason = reason instanceof Error ? reason.message : '医案索引加载失败'
    }

    try {
      const raw = await fetchJson(fetcher, dataUrl('medical-cases-v2.json'), noStore)
      const normalized = normalizeV2Cases(raw)
      return {
        cases: normalized.cases,
        categoryMap,
        lexicon,
        source: 'v2' as const,
        skipped: normalized.skipped,
      }
    } catch (reason) {
      const reasonText = reason instanceof Error ? reason.message : '医案主数据加载失败'
      fallbackReason = `${fallbackReason}；${reasonText}`
    }
    const raw = await fetchJson(fetcher, dataUrl('classic-cases.json'), noStore)
    return {
      cases: normalizeFallbackCases(raw, categoryMap),
      categoryMap,
      lexicon,
      source: 'fallback' as const,
      skipped: [],
      fallbackReason,
    }
  })()
  try {
    return await trainingCache
  } catch (error) {
    trainingCache = null
    throw error
  }
}

export function visibleCases(
  cases: TrainingCase[],
  includeB: boolean,
  includeLowInfo = false,
): TrainingCase[] {
  return cases.filter(
    (item) =>
      item.data_invalid !== true &&
      (includeB || item.confidence === 'A') &&
      (includeLowInfo || !item.low_info),
  )
}

export interface CaseFilter {
  book?: string
  chapter?: string
  category?: string
  channel?: string
  includeB: boolean
  includeLowInfo?: boolean
}

export interface FilterResult {
  cases: TrainingCase[]
  relaxed: string | null
}

export function filterTrainingCases(all: TrainingCase[], filter: CaseFilter): FilterResult {
  const base = visibleCases(all, filter.includeB, filter.includeLowInfo ?? false)
  const apply = (channel: string | undefined, category: string | undefined) =>
    base.filter((item) => {
      if (filter.book && item.source_book !== filter.book) return false
      if (filter.chapter && item.source_chapter !== filter.chapter) return false
      if (category && item.category_l1 !== category) return false
      if (channel && item.six_channel !== channel) return false
      return true
    })

  let items = apply(filter.channel, filter.category)
  if (items.length > 0 || (!filter.channel && !filter.category)) {
    return { cases: items, relaxed: null }
  }
  if (filter.category) {
    items = apply(filter.channel, undefined)
    if (items.length > 0) return { cases: items, relaxed: '已放宽大类条件' }
  }
  if (filter.channel) {
    items = apply(undefined, filter.category)
    if (items.length > 0) return { cases: items, relaxed: '已放宽六经条件' }
  }
  items = apply(undefined, undefined)
  return { cases: items, relaxed: '已放宽筛选条件' }
}

export function countPracticed(records: Array<{ caseId: string }>, cases: TrainingCase[]): number {
  const practiced = new Set(records.map((record) => record.caseId))
  return cases.filter((item) => practiced.has(item.case_id)).length
}

export function firstSentence(text: string): string {
  const value = text.trim()
  const first = value.split(/[。！？；]/)[0]?.trim()
  return first || value.slice(0, 40)
}

export function clauseLabel(ref: string): string {
  const [bookId, number] = ref.split('#')
  const bookNames: Record<string, string> = {
    shanghan: '伤寒论',
    jingui: '金匮要略',
    shennong: '神农本草经',
  }
  const book = bookNames[bookId] ?? bookId
  return number ? `${book} 第${number}条` : ref
}

export interface CategorySummary {
  category: string
  count: number
  practiced: number
}

export interface BookSummary {
  book: string
  count: number
  practiced: number
}

export function summarizeBooks(
  cases: TrainingCase[],
  records: Array<{ caseId: string }>,
): BookSummary[] {
  const practiced = new Set(records.map((record) => record.caseId))
  const map = new Map<string, { count: number; practiced: number }>()
  for (const item of cases) {
    const current = map.get(item.source_book) ?? { count: 0, practiced: 0 }
    current.count += 1
    if (practiced.has(item.case_id)) current.practiced += 1
    map.set(item.source_book, current)
  }
  return [...map.entries()].map(([book, value]) => ({ book, ...value }))
}

export function summarizeCategories(
  cases: TrainingCase[],
  records: Array<{ caseId: string }>,
): CategorySummary[] {
  const practiced = new Set(records.map((record) => record.caseId))
  const map = new Map<string, { count: number; practiced: number }>()
  for (const item of cases) {
    if (!item.category_l1) continue
    const current = map.get(item.category_l1) ?? { count: 0, practiced: 0 }
    current.count += 1
    if (practiced.has(item.case_id)) current.practiced += 1
    map.set(item.category_l1, current)
  }
  return [...map.entries()].map(([category, value]) => ({ category, ...value }))
}

export interface ChannelTotal {
  channel: TrainingChannel
  total: number
  categories: Record<string, number>
}

export interface CrossTable {
  categories: string[]
  channels: TrainingChannel[]
  rows: Array<{ category: string; cells: Record<string, number>; total: number }>
  totals: Record<string, number>
  grandTotal: number
}

export function buildCrossTable(cases: TrainingCase[]): CrossTable {
  const categories = [...TRAIN_CATEGORIES].filter((category) =>
    cases.some((item) => item.category_l1 === category),
  )
  const channels = [...TRAINING_CHANNELS]
  const rows = categories.map((category) => {
    const cells: Record<string, number> = {}
    for (const channel of channels) {
      cells[channel] = cases.filter(
        (item) => item.category_l1 === category && item.six_channel === channel,
      ).length
    }
    return { category, cells, total: Object.values(cells).reduce((sum, value) => sum + value, 0) }
  })
  const totals: Record<string, number> = {}
  for (const channel of channels) {
    totals[channel] = rows.reduce((sum, row) => sum + row.cells[channel], 0)
  }
  return {
    categories,
    channels,
    rows,
    totals,
    grandTotal: rows.reduce((sum, row) => sum + row.total, 0),
  }
}

export function randomCases(cases: TrainingCase[], count: number): TrainingCase[] {
  const shuffled = [...cases]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]]
  }
  return shuffled.slice(0, Math.min(count, shuffled.length))
}

const SYMPTOM_SPLIT = /[。！？；，、\s]+/g

export function citedOriginalSymptom(text: string, item: TrainingCase): boolean {
  const sources = [
    item.chief_complaint,
    item.four_diagnoses.inspection,
    item.four_diagnoses.auscultation_olfaction,
    item.four_diagnoses.inquiry,
    item.four_diagnoses.palpation,
  ]
    .flatMap((value) => value.split(SYMPTOM_SPLIT))
    .map((value) => value.trim())
    .filter((value) => value.length >= 2 && value !== '原文未载')
  return sources.some((symptom) => text.includes(symptom))
}

export function validateAnswers(answers: {
  位置: string
  病性: string
  病机: string
  方药: string
  思路: string
}): string | null {
  if (!answers.位置.trim()) return '请选择病位'
  if (!answers.病性.trim()) return '请填写病性'
  if (!answers.病机.trim()) return '请填写病机'
  if (!answers.方药.trim()) return '请填写方药'
  if (!answers.思路.trim()) return '请填写思路'
  return null
}
