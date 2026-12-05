import { SYMPTOM_SYNONYMS } from '../utils/ragMatcher'
import type { FormulaRecord } from '../utils/ragMatcher'
import type { TrainingCase } from './training'
import { toSimplified } from './t2s'

export const SEARCH_HISTORY_KEY = 'shanghan.search.history.v1'

const FORMULA_ALIASES: Record<string, string> = {
  桂枝: '桂枝汤',
  麻黄: '麻黄汤',
  柴胡: '小柴胡汤',
  白虎: '白虎汤',
  承气: '大承气汤',
  四逆: '四逆汤',
  理中: '理中丸',
  真武: '真武汤',
  五苓: '五苓散',
  小青龙: '小青龙汤',
  大青龙: '大青龙汤',
  麻黄汤: '麻黄汤',
  桂枝汤: '桂枝汤',
}

export function normalizeSearch(text: string): string {
  let value = toSimplified(text)
    .toLowerCase()
    .replace(/[，。！？、；：,.!?;:\s"'“”‘’（）()《》]/g, '')
  for (const word of Object.keys(SYMPTOM_SYNONYMS).sort((a, b) => b.length - a.length)) {
    value = value.split(word).join(SYMPTOM_SYNONYMS[word])
  }
  return value
}

export function symptomTerms(query: string): string[] {
  const normalized = normalizeSearch(query)
  if (!normalized) return []
  const terms = new Set<string>([normalized])
  for (const [word, canonical] of Object.entries(SYMPTOM_SYNONYMS)) {
    if (canonical === normalized) terms.add(word)
  }
  return [...terms]
}

/** 少于 3 字不加载/不展示典籍原文，避免无意义检索和大索引下载。 */
export function canSearchClassics(query: string): boolean {
  return normalizeSearch(query).length >= 3
}

export function matchFormula(query: string, formulas: FormulaRecord[]): FormulaRecord | null {
  const value = toSimplified(query.trim())
  if (!value) return null
  const exact =
    formulas.find((formula) => formula.formula_name === value) ??
    formulas.find((formula) => FORMULA_ALIASES[value] === formula.formula_name)
  if (exact) return exact
  if (value.length < 2) return null
  return formulas.find((formula) => formula.formula_name.includes(value)) ?? null
}

export interface SymptomFormulaHit {
  formula: FormulaRecord
  matched: string[]
}

export function searchFormulasBySymptoms(
  query: string,
  formulas: FormulaRecord[],
): SymptomFormulaHit[] {
  const normalized = normalizeSearch(query)
  if (!normalized) return []
  return formulas
    .map((formula) => {
      const matched = formula.key_symptoms.filter((symptom) => {
        const value = normalizeSearch(symptom)
        return value.length >= 2 && (normalized.includes(value) || value.includes(normalized))
      })
      return { formula, matched }
    })
    .filter((hit) => hit.matched.length > 0)
    .sort((a, b) => b.matched.length - a.matched.length || a.formula.formula_name.localeCompare(b.formula.formula_name, 'zh-CN'))
}

export function casesForFormula(
  formulaName: string,
  cases: TrainingCase[],
  includeB: boolean,
): TrainingCase[] {
  const wanted = toSimplified(formulaName)
  return cases.filter(
    (item) =>
      (includeB || item.confidence === 'A') && toSimplified(item.formula_primary) === wanted,
  )
}

export interface SymptomCaseHit {
  cases: TrainingCase[]
  terms: string[]
}

export function casesForSymptoms(
  query: string,
  cases: TrainingCase[],
  includeB: boolean,
): SymptomCaseHit {
  const terms = symptomTerms(query)
  if (terms.length === 0) return { cases: [], terms }
  const normalizedTerms = terms.map(normalizeSearch).filter((term) => term.length >= 2)
  return {
    terms,
    cases: cases.filter((item) => {
      if (!includeB && item.confidence !== 'A') return false
      const haystack = normalizeSearch(`${item.symptoms_text} ${item.chief_complaint}`)
      return normalizedTerms.some((term) => haystack.includes(term))
    }),
  }
}

export function loadSearchHistory(storage: Pick<Storage, 'getItem'> = window.localStorage): string[] {
  try {
    const raw = storage.getItem(SEARCH_HISTORY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string').slice(0, 10) : []
  } catch {
    return []
  }
}

export function pushSearchHistory(
  query: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> = window.localStorage,
): string[] {
  const value = query.trim()
  if (!value) return loadSearchHistory(storage)
  const history = [value, ...loadSearchHistory(storage).filter((item) => item !== value)].slice(0, 10)
  try {
    storage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(history))
  } catch {
    // 本地存储不可用时保留当前输入。
  }
  return history
}

export function removeSearchHistory(
  query: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> = window.localStorage,
): string[] {
  const history = loadSearchHistory(storage).filter((item) => item !== query)
  try {
    storage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(history))
  } catch {
    // ignore
  }
  return history
}

export function frequentFormulas(
  records: Array<{ caseId: string }>,
  cases: TrainingCase[],
  formulas: FormulaRecord[],
  limit = 8,
): string[] {
  const byCase = new Map(cases.map((item) => [item.case_id, item]))
  const counts = new Map<string, number>()
  for (const record of records) {
    const item = byCase.get(record.caseId)
    if (!item) continue
    counts.set(item.formula_primary, (counts.get(item.formula_primary) ?? 0) + 1)
  }
  const ranked = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'))
    .map(([name]) => name)
  const valid = ranked.filter((name) => formulas.some((formula) => formula.formula_name === name))
  return valid.slice(0, limit)
}
