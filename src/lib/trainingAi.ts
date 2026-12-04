import { formulaScore, type HerbComparison } from './herbComparison'
import { streamTutorChat, type TutorChatMessage } from './tutorApi'
import type { TrainingCase } from './training'
import type { TrainingAnswers, TrainingScore } from './trainingRecords'

export const TRAIN_AI_CACHE_PREFIX = 'shanghan.train.ai.v1.'

export interface TrainingCritique {
  scores: TrainingScore
  reasons: Record<string, string>
  weakest: string
  question: string
  raw: string
  positionScored?: boolean
}

export interface TrainingCritiqueInput {
  item: TrainingCase
  answers: TrainingAnswers
  comparison: HerbComparison
  unsure?: string
  force?: boolean
  signal?: AbortSignal
}

export function trainingSystemPrompt(positionScored: boolean): string {
  return `你是一位严格的中医经典训练点评官，只评价用户的辨证答案，不替用户重写完整病案。
必须只输出一个 JSON 对象，不要 Markdown 代码块，不要额外文字：
{"scores":{"位置":0,"病性":0,"病机":0,"方药":0,"思路":0},"reasons":{"位置":"...","病性":"...","病机":"...","方药":"...","思路":"..."},"weakest":"${positionScored ? '位置|病性|病机|方药|思路' : '病性|病机|方药|思路'}", "question":"针对最弱项只问一个问题"}
评分档位：病性0-2，病机0-2，方药0-3（药味齐2分+比例1分），思路0-1，${positionScored ? '位置0-2，总分10。' : '总分8。六经标签正在重建，位置仅供讨论，scores.位置固定为0，不计入总分，weakest 不得选择位置。'}
严格按档位，宁可低分，不许模糊给分。每个理由必须引用用户原句，不能编造古籍原文。
代码已经给出逐味方药对照，方药分数必须以对照结果为主要依据；比例不确定时只按存在性给分。
只问一个问题，问句必须针对最弱项，不能泛泛而谈。`
}

export const TRAIN_AI_SYSTEM_PROMPT = trainingSystemPrompt(false)

function formatCase(item: TrainingCase): string {
  const four = [
    ['望', item.four_diagnoses.inspection],
    ['闻', item.four_diagnoses.auscultation_olfaction],
    ['问', item.four_diagnoses.inquiry],
    ['切', item.four_diagnoses.palpation],
  ]
    .map(([label, value]) => `${label}：${value || '原文未载'}`)
    .join('；')
  return [
    `案号：${item.case_id}`,
    `来源：${item.source_book}·${item.source_chapter}`,
    `主诉：${item.chief_complaint}`,
    `四诊：${four}`,
    `原案辨证：${item.pattern}`,
    `原案用方：${item.formula_primary}`,
    `原案结局：${item.outcome || '原文未载'}`,
  ].join('\n')
}

function formatComparison(comparison: HerbComparison): string {
  const details = comparison.details
    .map(
      (detail) =>
        `${detail.expected}：${detail.matched ? `已写${detail.userAmount || '（无剂量）'}` : '缺失'}` +
        `${detail.ratioChecked ? `，比例${detail.ratioOk ? '一致' : '不一致'}` : ''}`,
    )
    .join('\n')
  return [
    `药味齐：${comparison.matchedCount}/${comparison.expectedCount}`,
    `缺失：${comparison.missing.join('、') || '无'}`,
    `多余：${comparison.extra.join('、') || '无'}`,
    `比例：${comparison.ratioConsistent === null ? '古法量仅比存在性' : comparison.ratioConsistent ? '一致' : '不一致'}`,
    `代码建议方药分：${formulaScore(comparison)}/3`,
    details,
  ].join('\n')
}

export function buildCritiquePrompt(input: TrainingCritiqueInput): string {
  return [
    '请严格按系统提示评分，只返回 JSON。',
    '【原案】',
    formatCase(input.item),
    '【用户五段】',
    `位置：${input.answers.位置}`,
    `病性：${input.answers.病性}`,
    `病机：${input.answers.病机}`,
    `方药：${input.answers.方药}`,
    `思路：${input.answers.思路}`,
    input.unsure ? `最不确定：${input.unsure}` : '',
    '【代码方药对照】',
    formatComparison(input.comparison),
  ]
    .filter(Boolean)
    .join('\n')
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function parseCritiqueResponse(
  raw: string,
  comparison: HerbComparison,
  positionScored = false,
): TrainingCritique {
  const cleaned = raw.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('AI 没有返回可解析的 JSON 点评。')
  let parsed: unknown
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1))
  } catch {
    throw new Error('AI 点评不是有效的 JSON。')
  }
  const data = parsed as {
    scores?: Partial<Record<keyof TrainingScore, unknown>>
    reasons?: Record<string, unknown>
    weakest?: unknown
    question?: unknown
  }
  const score = data.scores
  const reasons = data.reasons
  if (!score || !reasons) throw new Error('AI 点评缺少 scores 或 reasons。')
  const dimensions: Array<[keyof TrainingScore, number]> = [
    ['位置', 2],
    ['病性', 2],
    ['病机', 2],
    ['方药', 3],
    ['思路', 1],
  ]
  const scores = { 位置: 0, 病性: 0, 病机: 0, 方药: 0, 思路: 0, total: 0 }
  for (const [key, max] of dimensions) {
    const value = Number(score[key])
    if (!Number.isFinite(value)) throw new Error(`AI 点评缺少「${key}」分数。`)
    scores[key] = clamp(Math.round(value * 10) / 10, 0, max)
    if (typeof reasons[key] !== 'string' || !reasons[key].trim()) {
      throw new Error(`AI 点评缺少「${key}」理由。`)
    }
  }
  // 位置是否计分跟随医案数据里的 six_channel_verified。
  if (!positionScored) scores.位置 = 0
  scores.方药 = formulaScore(comparison)
  scores.total =
    Math.round(
      (scores.位置 + scores.病性 + scores.病机 + scores.方药 + scores.思路) * 10,
    ) / 10
  const weakest = typeof data.weakest === 'string' ? data.weakest : ''
  const weakestOptions = positionScored
    ? ['位置', '病性', '病机', '方药', '思路']
    : ['病性', '病机', '方药', '思路']
  if (!weakestOptions.includes(weakest)) {
    throw new Error('AI 点评没有指出有效的最弱项。')
  }
  if (typeof data.question !== 'string' || !data.question.trim()) {
    throw new Error('AI 点评没有给出追问。')
  }
  return {
    scores,
    reasons: Object.fromEntries(
      dimensions.map(([key]) => [key, String(reasons[key]).trim()]),
    ),
    weakest,
    question: data.question.trim(),
    raw,
    positionScored,
  }
}

export function cacheKey(caseId: string): string {
  return `${TRAIN_AI_CACHE_PREFIX}${caseId}`
}

export function getCachedCritique(
  caseId: string,
  storage: Pick<Storage, 'getItem'> = window.localStorage,
): TrainingCritique | null {
  try {
    const raw = storage.getItem(cacheKey(caseId))
    if (!raw) return null
    const value = JSON.parse(raw) as TrainingCritique
    return value && value.scores && value.reasons ? value : null
  } catch {
    return null
  }
}

export function saveCachedCritique(
  caseId: string,
  critique: TrainingCritique,
  storage: Pick<Storage, 'setItem'> = window.localStorage,
): void {
  try {
    storage.setItem(cacheKey(caseId), JSON.stringify(critique))
  } catch {
    // 缓存失败不影响本次点评。
  }
}

export async function requestTrainingCritique(
  input: TrainingCritiqueInput,
  stream: typeof streamTutorChat = streamTutorChat,
): Promise<TrainingCritique> {
  const positionScored = input.item.six_channel_verified === true
  if (!input.force) {
    const cached = getCachedCritique(input.item.case_id)
    if (cached && (cached.positionScored ?? false) === positionScored) return cached
  }
  const messages: TutorChatMessage[] = [{ role: 'user', content: buildCritiquePrompt(input) }]
  const raw = await stream({
    messages,
    systemPrompt: trainingSystemPrompt(positionScored),
    signal: input.signal,
  })
  const critique = parseCritiqueResponse(raw, input.comparison, positionScored)
  saveCachedCritique(input.item.case_id, critique)
  return critique
}

export async function requestFollowUp(
  input: {
    item: TrainingCase
    question: string
    answer: string
    signal?: AbortSignal
  },
  stream: typeof streamTutorChat = streamTutorChat,
): Promise<string> {
  const raw = await stream({
    messages: [
      {
        role: 'user',
        content: [
          '只回答一句话，不要展开。',
          `原案：${formatCase(input.item)}`,
          `针对最弱项的问题：${input.question}`,
          `用户回答：${input.answer}`,
          '请定性为「对」「半对」或「偏了」，再用一句话说明为什么。',
        ].join('\n'),
      },
    ],
    systemPrompt:
      '你是严格的中医经典训练点评官。只输出一句话，先给「对/半对/偏了」，再说明一句理由。不要编造古籍原文，不要追问。',
    signal: input.signal,
  })
  return raw.trim()
}
