import raw from '../../formula-original.json'

export interface FormulaOriginal {
  /** 原文组成 */
  composition: string
  /** 原文用法（方后注） */
  usage: string
  source: string
  /** 涉及条文号（来自 formulas.json related_clauses） */
  clauses: string[]
}

export interface ClauseFormula extends FormulaOriginal {
  name: string
}

const FORMULA_ORIGINALS = raw as unknown as Record<string, FormulaOriginal>

const clauseIndex = new Map<string, string[]>()
for (const [name, entry] of Object.entries(FORMULA_ORIGINALS)) {
  for (const clause of entry.clauses ?? []) {
    const list = clauseIndex.get(clause) ?? []
    list.push(name)
    clauseIndex.set(clause, list)
  }
}

// related_clauses 有的条文没标全（如第 301 条附子汤），没有映射时按方名在原文里找一次。
function mentionedFormulas(original: string): string[] {
  const names = Object.keys(FORMULA_ORIGINALS).sort((a, b) => b.length - a.length)
  const taken: Array<[number, number]> = []
  const found: string[] = []
  for (const name of names) {
    let from = 0
    while (from <= original.length - name.length) {
      const at = original.indexOf(name, from)
      if (at < 0) break
      const end = at + name.length
      const overlaps = taken.some(([start, stop]) => at < stop && start < end)
      if (!overlaps) {
        taken.push([at, end])
        found.push(name)
        break
      }
      from = at + 1
    }
  }
  return found
}

/** 当前条文涉及的方剂（按条文号映射；没有映射时按方名出现在原文里兜底）。 */
export function formulasForClause(clauseNumber: string, original = ''): ClauseFormula[] {
  const names = clauseIndex.get(String(clauseNumber)) ?? []
  const resolved = names.length > 0 ? names : mentionedFormulas(original)
  return resolved
    .filter((name) => Boolean(FORMULA_ORIGINALS[name]))
    .map((name) => ({ name, ...FORMULA_ORIGINALS[name] }))
}
