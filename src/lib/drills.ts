import type { FormulaRecord } from '../utils/ragMatcher'
import type { TrainingCase } from './training'

export type DrillMode = 'one-symptom' | 'one-pattern'

export interface SymptomDrill {
  id: string
  symptom: string
  formulas: FormulaRecord[]
}

export interface PatternDrill {
  id: string
  formula: FormulaRecord
  cases: TrainingCase[]
}

export function buildSymptomDrills(formulas: FormulaRecord[]): SymptomDrill[] {
  const bySymptom = new Map<string, FormulaRecord[]>()
  for (const formula of formulas) {
    for (const symptom of formula.key_symptoms) {
      const list = bySymptom.get(symptom) ?? []
      list.push(formula)
      bySymptom.set(symptom, list)
    }
  }
  return [...bySymptom.entries()]
    .filter(([, list]) => list.length >= 3)
    .map(([symptom, list]) => ({
      id: `symptom-${symptom}`,
      symptom,
      formulas: list,
    }))
    .sort((a, b) => b.formulas.length - a.formulas.length || a.symptom.localeCompare(b.symptom, 'zh-CN'))
}

export function buildPatternDrills(
  cases: TrainingCase[],
  formulas: FormulaRecord[],
): PatternDrill[] {
  const formulaByName = new Map(formulas.map((formula) => [formula.formula_name, formula]))
  const grouped = new Map<string, TrainingCase[]>()
  for (const item of cases) {
    if (item.confidence !== 'A') continue
    const list = grouped.get(item.formula_primary) ?? []
    list.push(item)
    grouped.set(item.formula_primary, list)
  }
  return [...grouped.entries()]
    .filter(([, list]) => list.length >= 3)
    .map(([name, list]) => {
      const formula = formulaByName.get(name)
      if (!formula) return null
      const unique: TrainingCase[] = []
      const seenChapters = new Set<string>()
      for (const item of list) {
        if (seenChapters.has(item.source_chapter)) continue
        seenChapters.add(item.source_chapter)
        unique.push(item)
        if (unique.length >= 4) break
      }
      if (unique.length < 4) {
        for (const item of list) {
          if (unique.includes(item)) continue
          unique.push(item)
          if (unique.length >= 4) break
        }
      }
      return { id: `pattern-${name}`, formula, cases: unique }
    })
    .filter((item): item is PatternDrill => item !== null)
    .sort((a, b) => a.formula.formula_name.localeCompare(b.formula.formula_name, 'zh-CN'))
}

export function classicSymptomText(drill: SymptomDrill): string {
  return drill.formulas
    .map((formula) => `${formula.formula_name}：${formula.core_pathogenesis}`)
    .join('\n')
}

export function classicPatternText(drill: PatternDrill): string {
  return `${drill.formula.formula_name}：${drill.formula.core_pathogenesis}`
}

export function hashAnswer(text: string): string {
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

export interface DrillJudgementValidation {
  ok: boolean
  error?: string
}

const SYMPTOM_PREFIXES = ['【成立在哪】', '【缺在哪】', '【连锁可能】', '【追问】']
const PATTERN_PREFIXES = ['【标准答案】', '【你的答案】', '【关系】', '【但要注意】', '【追问】']

export function validateDrillJudgement(mode: DrillMode, raw: string): DrillJudgementValidation {
  const text = raw.trim()
  if (!text) return { ok: false, error: '判定为空' }
  if (text.length > 220) return { ok: false, error: '判定超过 220 字' }
  const prefixes = mode === 'one-symptom' ? SYMPTOM_PREFIXES : PATTERN_PREFIXES
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (lines.length !== prefixes.length) {
    return { ok: false, error: `判定需要 ${prefixes.length} 行，实际 ${lines.length} 行` }
  }
  for (let index = 0; index < prefixes.length; index += 1) {
    if (!lines[index].startsWith(prefixes[index])) {
      return { ok: false, error: `缺少固定行「${prefixes[index]}」` }
    }
    if (lines[index].slice(prefixes[index].length).trim().length === 0) {
      return { ok: false, error: `「${prefixes[index]}」不能为空` }
    }
  }
  return { ok: true }
}

export function symptomClassicSummary(drill: SymptomDrill, visible = 3): {
  visible: FormulaRecord[]
  rest: FormulaRecord[]
  text: string
} {
  return {
    visible: drill.formulas.slice(0, visible),
    rest: drill.formulas.slice(visible),
    text: classicSymptomText(drill),
  }
}
