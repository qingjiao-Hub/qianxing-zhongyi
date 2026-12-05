export const FEEDBACK_DIMENSIONS = ['病机', '主证', '鉴别', '方剂', '剂量'] as const
export type FeedbackDimension = (typeof FEEDBACK_DIMENSIONS)[number]

export const PROBLEM_NATURES = ['依据不足', '概念混', '推理跳'] as const
export type ProblemNature = (typeof PROBLEM_NATURES)[number]

export type FeedbackType = 'KEEP' | 'PROBLEM' | 'SHALLOW' | 'MISSED' | 'NEXT'

export interface FeedbackItem {
  type: FeedbackType
  dimension: FeedbackDimension | ''
  nature?: ProblemNature
  quote: string
  why: string
}

export interface TrainingFeedback {
  keep: FeedbackItem[]
  problems: FeedbackItem[]
  shallow: FeedbackItem[]
  missed: FeedbackItem[]
  next: FeedbackItem[]
  valid: boolean
  error?: string
}

export function emptyFeedback(): TrainingFeedback {
  return {
    keep: [],
    problems: [],
    shallow: [],
    missed: [],
    next: [],
    valid: true,
  }
}

export interface FeedbackParseOptions {
  formulaNames?: string[]
  studentText?: string
}

const TYPE_ORDER: FeedbackType[] = ['KEEP', 'PROBLEM', 'SHALLOW', 'MISSED', 'NEXT']
const MAX_PER_TYPE = 3
const MAX_CHARS = 320

function fallback(text: string, error: string): TrainingFeedback {
  return {
    keep: [{ type: 'KEEP', dimension: '病机', quote: '', why: text.trim() || '（AI 未返回可解析内容）' }],
    problems: [],
    shallow: [],
    missed: [],
    next: [],
    valid: false,
    error,
  }
}

function isDimension(value: string): value is FeedbackDimension {
  return (FEEDBACK_DIMENSIONS as readonly string[]).includes(value)
}

function isProblemNature(value: string): value is ProblemNature {
  return (PROBLEM_NATURES as readonly string[]).includes(value)
}

function isQuestion(value: string): boolean {
  return /[？?]\s*$/.test(value)
}

/** 解析固定标记文本；解析失败不抛错，整段作为 KEEP 的 why。 */
export function parseFeedback(
  text: string,
  options: FeedbackParseOptions = {},
): TrainingFeedback {
  const raw = (text ?? '').replace(/```(?:text)?/gi, '').replace(/```/g, '').trim()
  if (!raw) return fallback(raw, '空点评')
  if (raw.length > MAX_CHARS) return fallback(raw, `点评超过 ${MAX_CHARS} 字`)

  const feedback: TrainingFeedback = {
    keep: [],
    problems: [],
    shallow: [],
    missed: [],
    next: [],
    valid: true,
  }
  const errors: string[] = []
  const formulaNames = (options.formulaNames ?? []).filter((name) => name.length >= 2)
  const studentText = options.studentText ?? ''

  for (const line of raw.split(/\r?\n/).map((item) => item.trim()).filter(Boolean)) {
    const match = line.match(/^\[([^\]]+)\]\s*(.*)$/)
    if (!match) {
      errors.push(`无法识别：${line.slice(0, 24)}`)
      continue
    }
    const header = match[1].split('|').map((item) => item.trim())
    const type = header[0] as FeedbackType
    const body = match[2]
    const [quotePart, whyPart] = body.split(/\s*\|\|\|\s*/, 2)
    const quote = (quotePart ?? '').trim()
    const why = (whyPart ?? '').trim()
    if (!TYPE_ORDER.includes(type)) {
      errors.push(`未知类型：${header[0]}`)
      continue
    }
    if (type === 'NEXT') {
      if (header.length !== 1) errors.push('NEXT 不接受维度')
      if (!quote) errors.push('NEXT 缺少问句')
      if (!isQuestion(quote)) errors.push('NEXT 必须是问句')
      if (formulaNames.some((name) => quote.includes(name))) errors.push('NEXT 不得出现方名')
      feedback.next.push({ type, dimension: '', quote, why })
      continue
    }
    if (header.length < 2 || !isDimension(type === 'PROBLEM' ? header[2] ?? '' : header[1])) {
      errors.push(`${type} 缺少合法维度`)
      continue
    }
    const dimension = (type === 'PROBLEM' ? header[2] : header[1]) as FeedbackDimension
    let nature: ProblemNature | undefined
    if (type === 'PROBLEM') {
      if (header.length !== 3 || !isProblemNature(header[1]) || !isDimension(header[2])) {
        errors.push('PROBLEM 缺少合法性质或维度')
        continue
      }
      nature = header[1]
    } else if (header.length !== 2) {
      errors.push(`${type} 维度数量不正确`)
      continue
    }
    if (!quote || !why) {
      errors.push(`${type} 缺少原句或说明`)
      continue
    }
    if (studentText && !studentText.includes(quote)) {
      errors.push(`${type} 引用不是学生原句`)
      continue
    }
    const item: FeedbackItem = { type, dimension, nature, quote, why }
    if (type === 'KEEP') feedback.keep.push(item)
    else if (type === 'PROBLEM') feedback.problems.push(item)
    else if (type === 'SHALLOW') feedback.shallow.push(item)
    else feedback.missed.push(item)
  }

  for (const type of TYPE_ORDER) {
    const bucket =
      type === 'KEEP'
        ? feedback.keep
        : type === 'PROBLEM'
          ? feedback.problems
          : type === 'SHALLOW'
            ? feedback.shallow
            : type === 'MISSED'
              ? feedback.missed
              : feedback.next
    if (bucket.length > MAX_PER_TYPE) errors.push(`${type} 超过 ${MAX_PER_TYPE} 条`)
  }
  if (feedback.keep.length === 0) errors.push('至少需要 1 条 KEEP')
  if (feedback.next.length === 0) errors.push('至少需要 1 条 NEXT')
  if (errors.length > 0) {
    feedback.valid = false
    feedback.error = errors.join('；')
    return fallback(raw, feedback.error)
  }
  return feedback
}

/** 供 AI 结果校验与测试复用：只返回是否合格，不抛错。 */
export function validateFeedback(
  text: string,
  options: FeedbackParseOptions = {},
): { ok: boolean; error?: string } {
  const feedback = parseFeedback(text, options)
  return feedback.valid ? { ok: true } : { ok: false, error: feedback.error }
}
