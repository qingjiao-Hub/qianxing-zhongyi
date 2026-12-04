export interface HerbAmount {
  name: string
  amount: number | null
  unit: string
  ancient: boolean
}

export interface HerbDetail {
  expected: string
  user: string
  expectedAmount: string
  userAmount: string
  matched: boolean
  ratioChecked: boolean
  ratioExpected: number | null
  ratioUser: number | null
  ratioOk: boolean | null
}

export interface HerbComparison {
  expectedCount: number
  matchedCount: number
  missing: string[]
  extra: string[]
  ratioConsistent: boolean | null
  details: HerbDetail[]
  expected: HerbAmount[]
  user: HerbAmount[]
}

const CN_DIGITS: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
}

export function parseChineseNumber(value: string): number | null {
  if (value === '半') return 0.5
  if (/^[0-9]+(?:\.[0-9]+)?$/.test(value)) return Number(value)
  let total = 0
  let current = 0
  for (const char of value) {
    if (char === '十') {
      total += (current || 1) * 10
      current = 0
    } else if (char === '百') {
      total += (current || 1) * 100
      current = 0
    } else if (CN_DIGITS[char] !== undefined) {
      current = CN_DIGITS[char]
    } else {
      return null
    }
  }
  return total + current
}

export function normalizeHerbName(raw: string): string {
  let value = raw
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/(?:去皮|去节|去核|去翅足|炙|炒|生用|炮|酒洗|姜汁|碎|研|切|洗)/g, '')
    .trim()
  const aliases: Record<string, string> = {
    桂: '桂枝',
    桂枝: '桂枝',
    白芍: '芍药',
    赤芍: '芍药',
    芍药: '芍药',
    术: '白术',
    白术: '白术',
    炙甘草: '甘草',
    甘草: '甘草',
    干地黄: '地黄',
    生地黄: '地黄',
    地黄: '地黄',
    生姜: '生姜',
    干姜: '干姜',
  }
  return aliases[value] ?? value
}

function splitIngredient(raw: string): { name: string; amount: number | null; unit: string; ancient: boolean } {
  const value = raw.replace(/[（(][^）)]*[）)]/g, '').trim()
  const match = value.match(
    /^(.+?)([一二三四五六七八九十百千零〇半0-9]+(?:\.[0-9]+)?)\s*(两|斤|铢|枚|个|升|合|分|钱|片|条|茎|把|握|尺|斗|颗|粒|只|对|壮|寸|克|g)?/,
  )
  if (!match) {
    return { name: normalizeHerbName(value), amount: null, unit: '', ancient: true }
  }
  const amount = parseChineseNumber(match[2])
  const unit = match[3] ?? ''
  const ancient = !['两', '钱', '分', '克', 'g'].includes(unit) || amount === null
  return { name: normalizeHerbName(match[1]), amount, unit: unit === 'g' ? '克' : unit, ancient }
}

export function parseFormulaIngredients(ingredients: string[]): HerbAmount[] {
  return ingredients.map((item) => ({ ...splitIngredient(item), name: normalizeHerbName(splitIngredient(item).name) }))
}

export function parseUserFormula(text: string): HerbAmount[] {
  const result: HerbAmount[] = []
  for (const line of text.split(/[\n;；,，]+/)) {
    const value = line.trim()
    if (!value) continue
    const match = value.match(/^(.+?)\s*([0-9]+(?:\.[0-9]+)?)\s*(克|g|G|两|钱|分)?\s*$/)
    if (!match) {
      const name = normalizeHerbName(value)
      if (name) result.push({ name, amount: null, unit: '', ancient: true })
      continue
    }
    const unit = match[3] === 'g' || match[3] === 'G' ? '克' : (match[3] ?? '')
    result.push({
      name: normalizeHerbName(match[1]),
      amount: Number(match[2]),
      unit,
      ancient: unit !== '' && !['克', '两', '钱', '分'].includes(unit),
    })
  }
  return result
}

function uniqueNames(items: HerbAmount[]): string[] {
  return [...new Set(items.map((item) => item.name).filter(Boolean))]
}

export function compareHerbs(userText: string, formulaIngredients: string[]): HerbComparison {
  const expected = parseFormulaIngredients(formulaIngredients)
  const user = parseUserFormula(userText)
  const expectedNames = uniqueNames(expected)
  const userNames = uniqueNames(user)
  const userMap = new Map(user.map((item) => [item.name, item]))
  const expectedMap = new Map(expected.map((item) => [item.name, item]))

  const matchedNames = expectedNames.filter((name) => userMap.has(name))
  const missing = expectedNames.filter((name) => !userMap.has(name))
  const extra = userNames.filter((name) => !expectedMap.has(name))

  const ratioEligible = matchedNames.filter((name) => {
    const expectedItem = expectedMap.get(name)!
    const userItem = userMap.get(name)!
    return !expectedItem.ancient && expectedItem.amount !== null && userItem.amount !== null && !userItem.ancient
  })
  const expectedBase = Math.min(
    ...expected
      .filter((item) => !item.ancient && item.amount !== null && item.amount > 0)
      .map((item) => item.amount as number),
  )
  const userBase = Math.min(
    ...user
      .filter((item) => !item.ancient && item.amount !== null && item.amount > 0)
      .map((item) => item.amount as number),
  )

  const details: HerbDetail[] = expectedNames.map((name) => {
    const expectedItem = expectedMap.get(name)!
    const userItem = userMap.get(name)
    const expectedRatio =
      !expectedItem.ancient && expectedItem.amount !== null && Number.isFinite(expectedBase)
        ? expectedItem.amount / expectedBase
        : null
    const userRatio =
      userItem && !userItem.ancient && userItem.amount !== null && Number.isFinite(userBase)
        ? userItem.amount / userBase
        : null
    const checked = Boolean(userItem && ratioEligible.includes(name))
    const ratioOk =
      checked && expectedRatio !== null && userRatio !== null
        ? Math.abs(expectedRatio - userRatio) <= Math.max(0.01, expectedRatio * 0.1)
        : null
    return {
      expected: name,
      user: userItem ? userItem.name : '',
      expectedAmount: expectedItem.amount === null ? '' : `${expectedItem.amount}${expectedItem.unit}`,
      userAmount: userItem?.amount == null ? '' : `${userItem.amount}${userItem.unit}`,
      matched: Boolean(userItem),
      ratioChecked: checked,
      ratioExpected: expectedRatio,
      ratioUser: userRatio,
      ratioOk,
    }
  })

  return {
    expectedCount: expectedNames.length,
    matchedCount: matchedNames.length,
    missing,
    extra,
    ratioConsistent:
      ratioEligible.length === 0 ? null : ratioEligible.every((name) => {
        const detail = details.find((item) => item.expected === name)
        return detail?.ratioOk === true
      }),
    details,
    expected,
    user,
  }
}

export function formulaScore(comparison: HerbComparison): number {
  const herbPart =
    comparison.expectedCount > 0 ? (comparison.matchedCount / comparison.expectedCount) * 2 : 0
  const ratioPart = comparison.ratioConsistent === false ? 0 : 1
  return Math.round((herbPart + ratioPart) * 10) / 10
}
