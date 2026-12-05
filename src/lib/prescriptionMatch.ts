import {
  FORMULA_CLAIMS,
  formulaSourceLink,
  type FormulaEntry,
  type FormulaSource,
} from './formulaClaims'
import {
  compareHerbAmounts,
  parseFormulaIngredients,
  type HerbAmount,
  type HerbComparison,
} from './herbComparison'
import {
  originalRowsForFormula,
  type OriginalLinkRow,
} from './originalLinks'
import {
  mergePrescriptionHerbs,
  type PrescriptionHerb,
} from './prescriptionParse'

/** 方剂的出处链接（伤寒论条文 / 金匮篇 / 医案来源）。 */
export interface FormulaOrigin {
  bookName: string
  label: string
  detail: string
  href: string
}

export interface FormulaDoseRow {
  name: string
  amount: number | null
  unit: string
  /** 同一单位组内以最小正数为 1 的比例 */
  ratio: number | null
}

export interface FormulaRatioGroup {
  unit: string
  rows: FormulaDoseRow[]
}

export interface FormulaRatio {
  groups: FormulaRatioGroup[]
  /** 只含有两味以上、可算比例的组，例如「两：桂枝 1、芍药 1、甘草 0.67、生姜 1」 */
  text: string
}

export interface DosageDiff {
  name: string
  expected: string
  user: string
  expectedRatio: number | null
  userRatio: number | null
}

export interface FormulaMatch {
  formula: FormulaEntry
  /** 药味 Jaccard 相似度，0–1 */
  score: number
  /** 原方组成被覆盖的比例：共有味数 / 原方味数 */
  coverage: number
  relation: 'same' | 'modified' | 'partial'
  /** 全方重合太少，只能当药对/局部参照，不能当底方 */
  isWeak: boolean
  matched: string[]
  added: string[]
  omitted: string[]
  dosageDiffs: DosageDiff[]
  ratio: FormulaRatio
  origins: FormulaOrigin[]
  comparison: HerbComparison
}

interface PreparedFormula {
  formula: FormulaEntry
  expected: HerbAmount[]
  names: string[]
  nameSet: Set<string>
  signature: string
}

let preparedCache: PreparedFormula[] | null = null

function preparedFormulas(): PreparedFormula[] {
  if (preparedCache) return preparedCache
  preparedCache = FORMULA_CLAIMS.formulas
    // 组成越完整的方优先，去重时保留资料更全的一首。
    .slice()
    .sort((a, b) => b.claims.length - a.claims.length)
    .filter((formula) => formula.ingredients.length > 0)
    .map((formula) => {
      const expected = parseFormulaIngredients(formula.ingredients)
      const names = [...new Set(expected.map((item) => item.name).filter(Boolean))]
      return {
        formula,
        expected,
        names,
        nameSet: new Set(names),
        signature: names.slice().sort().join('|'),
      }
    })
  return preparedCache
}

function formatAmount(amount: number): string {
  return Number.isInteger(amount) ? String(amount) : String(Math.round(amount * 100) / 100)
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b)
}

/**
 * 同单位组内的比例文字。
 * 整数剂量优先用最大公约数化成最简整数比（三两、三两、二两 → 3、3、2）；
 * 有小数时退回「以最小量为 1」。
 */
function proportionText(unit: string, rows: FormulaDoseRow[]): string {
  const amounts = rows
    .map((row) => row.amount)
    .filter((amount): amount is number => amount !== null && amount > 0)
  if (rows.length < 2 || amounts.length < 2) return ''
  const allInteger = amounts.every((amount) => Number.isInteger(amount))
  const divisor = allInteger
    ? amounts.reduce((value, amount) => gcd(value, amount), amounts[0])
    : Math.min(...amounts)
  return `${unit}：${rows
    .map((row) =>
      row.amount === null || row.amount <= 0
        ? row.name
        : `${row.name} ${formatAmount(row.amount / divisor)}`,
    )
    .join('、')}`
}

export function toHerbAmounts(herbs: PrescriptionHerb[]): HerbAmount[] {
  return herbs.map((herb) => ({
    name: herb.name,
    amount: herb.amount,
    unit: herb.unit,
    ancient: herb.ancient,
  }))
}

/**
 * 原方用药比例：按单位分组，同组内以最小正量为 1。
 * 不同单位（两/枚/升）不强行换算，避免把古制换算误差带进分析。
 */
export function formulaDoseRatio(ingredients: string[]): FormulaRatio {
  const expected = parseFormulaIngredients(ingredients)
  const groups = new Map<string, HerbAmount[]>()
  for (const item of expected) {
    const key = item.unit || '无单位'
    const list = groups.get(key) ?? []
    list.push(item)
    groups.set(key, list)
  }

  const result: FormulaRatioGroup[] = []
  const textParts: string[] = []
  for (const [unit, items] of groups) {
    const positive = items
      .map((item) => item.amount)
      .filter((amount): amount is number => amount !== null && amount > 0)
    const base = positive.length > 0 ? Math.min(...positive) : null
    const rows: FormulaDoseRow[] = items.map((item) => ({
      name: item.name,
      amount: item.amount,
      unit: item.unit,
      ratio:
        base && item.amount !== null && item.amount > 0
          ? Math.round((item.amount / base) * 100) / 100
          : null,
    }))
    result.push({ unit, rows })
    const proportion = proportionText(unit, rows)
    if (proportion) textParts.push(proportion)
  }

  return { groups: result, text: textParts.join('；') }
}

function formulaOrigins(formula: FormulaEntry): FormulaOrigin[] {
  const rows: OriginalLinkRow[] = originalRowsForFormula(formula.name)
  if (rows.length > 0) {
    return rows.map((row) => ({
      bookName: row.bookName,
      label: row.label,
      detail: row.detail,
      href: row.href,
    }))
  }

  // 四部原典里没有锚点时，退回医案/注家的典籍来源，至少能回到原文。
  const sources: FormulaSource[] = formula.claims.flatMap((claim) => claim.sources)
  for (const source of sources) {
    const href = formulaSourceLink(source)
    if (!href) continue
    return [
      {
        bookName: source.book,
        label: source.author ?? source.book,
        detail: source.formula ?? '原文出处',
        href,
      },
    ]
  }
  return []
}

function buildMatch(
  prepared: PreparedFormula,
  user: HerbAmount[],
  userNames: string[],
  score: number,
): FormulaMatch {
  const comparison = compareHerbAmounts(user, prepared.expected)
  const matched = userNames.filter((name) => prepared.nameSet.has(name))
  const added = comparison.extra
  const omitted = comparison.missing
  const coverage =
    prepared.names.length === 0 ? 0 : matched.length / prepared.names.length
  // 17 味自拟方里只重合 2–3 味时，命中只是「共享了几味药」，
  // 不能当成「以这首方为底」；页面和 AI 都要降级表述。
  // 但如果原方 5 味全中（coverage 高），即使被加了十几味，仍应认作底方。
  const isWeak = matched.length < 3 || (score < 0.3 && coverage < 0.8)
  const dosageDiffs: DosageDiff[] = comparison.details
    .filter((detail) => detail.ratioChecked && detail.ratioOk === false)
    .map((detail) => ({
      name: detail.expected,
      expected: detail.expectedAmount,
      user: detail.userAmount,
      expectedRatio: detail.ratioExpected,
      userRatio: detail.ratioUser,
    }))
  const relation: FormulaMatch['relation'] =
    added.length === 0 && omitted.length === 0
      ? 'same'
      : omitted.length === 0
        ? 'modified'
        : 'partial'

  return {
    formula: prepared.formula,
    score,
    coverage,
    relation,
    isWeak,
    matched,
    added,
    omitted,
    dosageDiffs,
    ratio: formulaDoseRatio(prepared.formula.ingredients),
    origins: formulaOrigins(prepared.formula),
    comparison,
  }
}

/**
 * 找库里最相近的成方：按药味重合度排序，再算加减与剂量差异。
 * 至少要有 min(2, 用户药味数) 味重合，避免只共一味时给出无意义结果。
 */
export function rankSimilarFormulas(
  herbs: PrescriptionHerb[],
  limit = 3,
): FormulaMatch[] {
  const merged = mergePrescriptionHerbs(herbs)
  const user = toHerbAmounts(merged)
  const userNames = [...new Set(user.map((item) => item.name).filter(Boolean))]
  if (userNames.length === 0) return []

  const minMatched = Math.min(2, userNames.length)
  const candidates: Array<{ prepared: PreparedFormula; score: number }> = []
  const seen = new Set<string>()

  for (const prepared of preparedFormulas()) {
    const matched = userNames.filter((name) => prepared.nameSet.has(name))
    if (matched.length < minMatched) continue
    if (seen.has(prepared.signature)) continue
    seen.add(prepared.signature)

    const union = new Set([...prepared.names, ...userNames]).size
    candidates.push({
      prepared,
      score: union === 0 ? 0 : matched.length / union,
    })
  }

  candidates.sort(
    (a, b) =>
      b.score - a.score ||
      b.prepared.names.filter((name) => userNames.includes(name)).length -
        a.prepared.names.filter((name) => userNames.includes(name)).length ||
      b.prepared.formula.claims.length - a.prepared.formula.claims.length,
  )

  return candidates
    .slice(0, Math.max(1, limit))
    .map(({ prepared, score }) => buildMatch(prepared, user, userNames, score))
}

/** 供 AI 层把「学生方 vs 原方」写成文字。 */
export function describeDosageDiff(diff: DosageDiff): string {
  if (!diff.expected && !diff.user) return diff.name
  return `${diff.name}：原方 ${diff.expected || '未载'}，学生方 ${diff.user || '未载'}`
}
