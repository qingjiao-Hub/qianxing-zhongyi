import raw from '../../formula-claims.json'
import { jinguiClauseLink, shanghanClauseLink } from './originalLinks'

export type FormulaSourceType = 'formula' | 'case' | 'classic' | 'book'

export interface FormulaSource {
  type: FormulaSourceType
  book: string
  author?: string
  caseId?: string
  sourceId?: string
  sectionId?: string
  formula?: string
  variant?: string
  quote?: string
}

export interface FormulaClaim {
  target: string
  targetType: string
  sources: FormulaSource[]
}

export interface FormulaEntry {
  id: string
  name: string
  ingredients: string[]
  claims: FormulaClaim[]
}

interface FormulaClaimsFile {
  version: number
  generated_at: string
  totals: {
    formulas: number
    formulasWithClaims: number
    claims: number
    sources: number
  }
  formulas: FormulaEntry[]
}

export const FORMULA_CLAIMS = raw as FormulaClaimsFile

export function findFormula(idOrName: string): FormulaEntry | null {
  const value = decodeURIComponent(idOrName).trim()
  return (
    FORMULA_CLAIMS.formulas.find(
      (formula) => formula.id === value || formula.name === value,
    ) ?? null
  )
}

export function searchFormulas(query: string): FormulaEntry[] {
  const q = query.trim()
  if (!q) return FORMULA_CLAIMS.formulas
  return FORMULA_CLAIMS.formulas.filter(
    (formula) =>
      formula.name.includes(q) ||
      formula.ingredients.some((ingredient) => ingredient.includes(q)) ||
      formula.claims.some((claim) => claim.target.includes(q)),
  )
}

export function formulaSourceLink(source: FormulaSource): string | null {
  if (source.type === 'case' && source.caseId) {
    return `/train/case/${encodeURIComponent(source.caseId)}`
  }
  if (source.type === 'classic' && source.sourceId && source.sectionId) {
    const query = source.formula ? `?q=${encodeURIComponent(source.formula)}` : ''
    return `/classics/${encodeURIComponent(source.sourceId)}/${source.sectionId}${query}`
  }
  // 新补入的原典：伤寒论方剂条文、金匮要略同名方。
  if (source.formula && source.book === '金匮要略') {
    return jinguiClauseLink(source.formula) ?? shanghanClauseLink(source.formula)
  }
  if (source.formula && source.book === '伤寒论') {
    return shanghanClauseLink(source.formula)
  }
  return null
}

export function formulaSourceLabel(source: FormulaSource): string {
  if (source.type === 'case') return '医案'
  if (source.type === 'classic') return '典籍'
  if (source.type === 'book') return '本草'
  return '方剂'
}
