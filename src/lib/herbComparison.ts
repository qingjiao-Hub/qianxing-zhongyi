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
  /** 比例校验的基准药（第一味可比较的共有药） */
  ratioReference: string | null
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
    枇杷叶: '枇杷',
    杷叶: '枇杷',
    蜜杷叶: '枇杷',
    蜜枇杷叶: '枇杷',
    陈皮: '橘柚',
    橘皮: '橘柚',
    橘红: '橘柚',
    麦冬: '麦门冬',
    龟板: '龟甲',
    龟版: '龟甲',
    牡丹皮: '牡丹',
    丹皮: '牡丹',
    桑寄生: '桑上寄生',
    火麻仁: '麻仁',
    山药: '薯蓣',
    白通草: '通草',
    香豆豉: '香豉',
    苏叶: '紫苏',
    紫苏叶: '紫苏',
    苏子: '紫苏',
    虎掌: '天南星',
    芎: '川芎',
    恶实: '牛蒡子',
    扁豆: '白扁豆',
    藕实: '莲子',
    莲实: '莲子',
    莲子肉: '莲子',
    缩砂密: '砂仁',
    钓藤: '钩藤',
    蝎: '全蝎',
    莎草: '香附',
    香附子: '香附',
    茺蔚: '益母草',
    玄胡索: '延胡索',
    白芥: '白芥子',
    兰草: '佩兰',
    荆芥: '假苏',
    黄芪: '黄耆',
    熟地黄: '地黄',
    熟地: '地黄',
    枳壳: '枳实',
    栝蒌: '瓜蒌',
    淡豆豉: '香豉',
    豆豉: '香豉',
    僵蚕: '白僵蚕',
    地龙: '蚯蚓',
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

/**
 * 逐味对照的核心计算。
 *
 * 抽出来供「跟师方研习」复用：用户输入先由 prescriptionParse 拆成 HerbAmount，
 * 不必再走 parseUserFormula 的纯数字文本格式。
 */
export function compareHerbAmounts(user: HerbAmount[], expected: HerbAmount[]): HerbComparison {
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
  // 以第一味可比较的共有药为基准。用「最小量」当基准时，
  // 原方与用户方的最小量若不是同一味药，差异会被算到别的药头上。
  const referenceName =
    ratioEligible.find((name) => {
      const expectedItem = expectedMap.get(name)!
      const userItem = userMap.get(name)!
      return (
        expectedItem.amount !== null &&
        expectedItem.amount > 0 &&
        userItem.amount !== null &&
        userItem.amount > 0
      )
    }) ?? null
  const expectedBase = referenceName
    ? (expectedMap.get(referenceName)!.amount as number)
    : null
  const userBase = referenceName ? (userMap.get(referenceName)!.amount as number) : null

  const details: HerbDetail[] = expectedNames.map((name) => {
    const expectedItem = expectedMap.get(name)!
    const userItem = userMap.get(name)
    const expectedRatio =
      !expectedItem.ancient && expectedItem.amount !== null && expectedBase !== null
        ? expectedItem.amount / expectedBase
        : null
    const userRatio =
      userItem && !userItem.ancient && userItem.amount !== null && userBase !== null
        ? userItem.amount / userBase
        : null
    const checked = Boolean(
      userItem && ratioEligible.includes(name) && expectedBase !== null && userBase !== null,
    )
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
      ratioEligible.length === 0
        ? null
        : ratioEligible.every((name) => {
            const detail = details.find((item) => item.expected === name)
            return detail?.ratioOk === true
          }),
    ratioReference: referenceName,
    details,
    expected,
    user,
  }
}

/** 经典入口：文本方药 vs 原方组成文本。 */
export function compareHerbs(userText: string, formulaIngredients: string[]): HerbComparison {
  return compareHerbAmounts(parseUserFormula(userText), parseFormulaIngredients(formulaIngredients))
}
