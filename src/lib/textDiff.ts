export type DiffMark = 'match' | 'wrong' | 'missing' | 'extra' | 'neutral'

export interface DiffChar {
  char: string
  mark: DiffMark
}

export interface TextDiffResult {
  original: DiffChar[]
  typed: DiffChar[]
  correct: number
  wrong: number
  missing: number
  extra: number
  total: number
  accuracy: number
}

interface Unit {
  char: string
  rawIndex: number
  comparable: boolean
}

function buildUnits(text: string): Unit[] {
  return Array.from(text).map((char, rawIndex) => ({
    char,
    rawIndex,
    comparable: !/[\s\p{P}]/u.test(char),
  }))
}

/**
 * 字符级 Levenshtein 对齐。标点、空格不参与差异计算，但仍会展示。
 */
export function compareText(original: string, typed: string): TextDiffResult {
  const originalUnits = buildUnits(original)
  const typedUnits = buildUnits(typed)
  const a = originalUnits.filter((unit) => unit.comparable)
  const b = typedUnits.filter((unit) => unit.comparable)

  const n = a.length
  const m = b.length
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = 1; i <= n; i += 1) dp[i][0] = i
  for (let j = 1; j <= m; j += 1) dp[0][j] = j

  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      if (a[i - 1].char === b[j - 1].char) {
        dp[i][j] = dp[i - 1][j - 1]
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1])
      }
    }
  }

  const originalMarks = originalUnits.map<DiffChar>((unit) => ({
    char: unit.char,
    mark: unit.comparable ? 'match' : 'neutral',
  }))
  const typedMarks = typedUnits.map<DiffChar>((unit) => ({
    char: unit.char,
    mark: unit.comparable ? 'match' : 'neutral',
  }))

  let i = n
  let j = m
  let correct = 0
  let wrong = 0
  let missing = 0
  let extra = 0

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1].char === b[j - 1].char && dp[i][j] === dp[i - 1][j - 1]) {
      originalMarks[a[i - 1].rawIndex].mark = 'match'
      typedMarks[b[j - 1].rawIndex].mark = 'match'
      correct += 1
      i -= 1
      j -= 1
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      originalMarks[a[i - 1].rawIndex].mark = 'wrong'
      typedMarks[b[j - 1].rawIndex].mark = 'wrong'
      wrong += 1
      i -= 1
      j -= 1
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      originalMarks[a[i - 1].rawIndex].mark = 'missing'
      missing += 1
      i -= 1
    } else {
      typedMarks[b[j - 1].rawIndex].mark = 'extra'
      extra += 1
      j -= 1
    }
  }

  const total = n
  return {
    original: originalMarks,
    typed: typedMarks,
    correct,
    wrong,
    missing,
    extra,
    total,
    accuracy: total === 0 ? 100 : Math.round((correct / total) * 100),
  }
}
