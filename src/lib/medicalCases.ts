export interface FourDiagnoses {
  inspection: string
  auscultation_olfaction: string
  inquiry: string
  palpation: string
}

export interface MedicalCase {
  case_id: string
  source_book: string
  source_chapter: string
  source_excerpt: string
  chief_complaint: string
  four_diagnoses: FourDiagnoses
  pattern: string
  formula: string
  outcome: string
  six_channel: string
}

export const SIX_CHANNELS = ['太阳', '阳明', '少阳', '太阴', '少阴', '厥阴'] as const

export const FOUR_DIAGNOSIS_LABELS: Array<{ key: keyof FourDiagnoses; label: string }> = [
  { key: 'inspection', label: '望' },
  { key: 'auscultation_olfaction', label: '闻' },
  { key: 'inquiry', label: '问' },
  { key: 'palpation', label: '切' },
]

/** 原案用方字段常带注文（如“、承气汤（原案先被巴豆误下）”），取第一个方名作为答案。 */
export function primaryFormula(formula: string): string {
  const stripped = formula.replace(/[（(][^）)]*[）)]/g, '').trim()
  const first = stripped
    .split(/[、,，/／]/)
    .map((item) => item.trim())
    .filter(Boolean)[0]
  return first ?? formula.trim()
}

function hashSeed(text: string): number {
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** 同一医案每次生成的选项顺序一致，方便测试与回看。 */
function seededShuffle<T>(items: T[], seed: number): T[] {
  const result = [...items]
  let state = seed || 1
  for (let index = result.length - 1; index > 0; index -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const swap = state % (index + 1)
    ;[result[index], result[swap]] = [result[swap], result[index]]
  }
  return result
}

function pickDistractors(pool: string[], answer: string, count: number): string[] {
  const seen = new Set([answer])
  const picked: string[] = []
  for (const item of pool) {
    const value = item.trim()
    if (!value || seen.has(value)) continue
    seen.add(value)
    picked.push(value)
    if (picked.length >= count) break
  }
  return picked
}

export type CaseStepId = 'six_channel' | 'pattern' | 'formula'

export interface CaseQuizStep {
  id: CaseStepId
  title: string
  prompt: string
  options: string[]
  answer: string
  explanation: string
}

/**
 * 三步辨证：六经定位 → 病机推演 → 方证对应。
 * 干扰项全部来自同一批医案的真实字段，不虚构病机与方名。
 */
export function buildCaseQuiz(item: MedicalCase, allCases: MedicalCase[]): CaseQuizStep[] {
  const others = allCases.filter((candidate) => candidate.case_id !== item.case_id)
  const seed = hashSeed(item.case_id)

  const patternAnswer = item.pattern.trim()
  const patternPool = others.map((candidate) => candidate.pattern.trim())
  const patternOptions = seededShuffle(
    [patternAnswer, ...pickDistractors(patternPool, patternAnswer, 3)],
    seed + 7,
  )

  const formulaAnswer = primaryFormula(item.formula)
  const formulaPool = others.map((candidate) => primaryFormula(candidate.formula))
  const formulaOptions = seededShuffle(
    [formulaAnswer, ...pickDistractors(formulaPool, formulaAnswer, 3)],
    seed + 13,
  )

  const channelOptions = seededShuffle([...SIX_CHANNELS], seed + 3)

  return [
    {
      id: 'six_channel',
      title: '六经定位',
      prompt: '按六经辨证，本案当属哪一经？',
      options: channelOptions,
      answer: item.six_channel,
      // 六经这一步只给结论，病机留给下一问，避免提前泄题。
      explanation: `原案归于${item.six_channel}病。`,
    },
    {
      id: 'pattern',
      title: '病机推演',
      prompt: '哪一条最符合本案的病机？',
      options: patternOptions,
      answer: patternAnswer,
      explanation: `原案辨证：${patternAnswer}。结局：${item.outcome}`,
    },
    {
      id: 'formula',
      title: '方证对应',
      prompt: '原案最终以哪一方取效？',
      options: formulaOptions,
      answer: formulaAnswer,
      explanation: `原案用方：${item.formula}。结局：${item.outcome}`,
    },
  ]
}

/** 结束后喂给 AI 导师的复盘提问，控制在输入框长度以内。 */
export function buildCaseTutorQuestion(item: MedicalCase): string {
  const four = FOUR_DIAGNOSIS_LABELS.map(({ key, label }) => {
    const value = item.four_diagnoses[key]?.trim() || '原文未载'
    return `${label}：${value}`
  }).join('；')

  return [
    '请复盘这则古代医案，并回答我的疑问。',
    `主诉：${item.chief_complaint}。`,
    `四诊：${four}。`,
    `原案辨证：${item.pattern}。`,
    `原案用方：${item.formula}；结局：${item.outcome}。`,
    `我想弄清：为什么是「${primaryFormula(item.formula)}」而不是相似的方？病机的关键转折在哪一步？`,
  ].join('')
}

let caseCache: Promise<MedicalCase[]> | null = null

/** 运行时懒加载医案样本；不进入主 JS 包。 */
export function loadMedicalCases(): Promise<MedicalCase[]> {
  if (!caseCache) {
    caseCache = fetch(`${import.meta.env.BASE_URL}data/classic-cases.json`).then(async (response) => {
      if (!response.ok) throw new Error(`医案库加载失败（${response.status}）`)
      return (await response.json()) as MedicalCase[]
    })
  }
  return caseCache
}

/** 与本地数据结构解耦的取用入口，便于测试时注入样本。 */
export function nextCaseId(
  current: MedicalCase,
  allCases: MedicalCase[],
): string | null {
  if (allCases.length === 0) return null
  const index = allCases.findIndex((item) => item.case_id === current.case_id)
  if (index < 0) return allCases[0]?.case_id ?? null
  return allCases[(index + 1) % allCases.length]?.case_id ?? null
}
