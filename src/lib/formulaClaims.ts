import raw from '../../formula-claims.json'

export type FormulaSourceType = 'formula' | 'case'

export interface FormulaSource {
  type: FormulaSourceType
  book: string
  author?: string
  caseId?: string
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
  return null
}

export function formulaSourceLabel(source: FormulaSource): string {
  return source.type === 'case' ? '医案' : '方剂'
}
