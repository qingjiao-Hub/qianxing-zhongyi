import type { HerbComparison } from './herbComparison'
import { streamTutorChat, type TutorChatMessage } from './tutorApi'
import type { TrainingCase } from './training'
import type { TrainingAnswers } from './trainingRecords'
import { parseFeedback, type TrainingFeedback } from './trainingFeedback'

export const TRAIN_AI_CACHE_PREFIX = 'shanghan.train.ai.v1.'

export interface TrainingCritique {
  feedback: TrainingFeedback
  raw: string
}

export interface TrainingCritiqueInput {
  item: TrainingCase
  answers: TrainingAnswers
  comparison: HerbComparison
  unsure?: string
  force?: boolean
  signal?: AbortSignal
  formulaNames?: string[]
}

export const TRAIN_AI_SYSTEM_PROMPT = `你是一位严格的中医经典训练点评官，只评价用户的辨证答案，不替用户重写完整病案。
不要输出 JSON、Markdown 或分数。只输出固定标记的纯文本，每行一条：
[KEEP|病机] 学生原句 ||| 为什么这句成立、值得保留
[PROBLEM|依据不足|方剂] 学生原句 ||| 错在哪
[PROBLEM|概念混|鉴别] 学生原句 ||| 混了哪两个概念
[PROBLEM|推理跳|主证] 学生原句 ||| 缺了哪一步
[SHALLOW|剂量] 学生原句 ||| 方向对，差哪一层
[MISSED|主证] 漏掉的关键信息 ||| 为什么关键
[NEXT] 下次怎么想的入手点（必须是问句）
维度只能取：病机 / 主证 / 鉴别 / 方剂 / 剂量。
性质只能取：依据不足 / 概念混 / 推理跳。
分类标准：依据不足 = 结论没错但无原文/症状支撑，或引错依据；概念混 = 把两个不同中医概念混为一谈（如表虚当阳虚）；推理跳 = 结论凭空出现，中间缺一环；不到位 = 方向对，但只说到表层，没到能定方的精度。
规则：KEEP 至少 1 条；NEXT 至少 1 条；PROBLEM / SHALLOW / MISSED 必须给维度；每类最多 3 条；全文不超过 320 字。
来源层级：①【经典】逐字引用并标书名卷次；②【通行认识】自身知识，必须写明「此为通行认识，非经典原文」；③【本地检索】标出处；④【网络】标 URL 并写「未经核对」。允许在没有 ① 的情况下用 ② 正常回答，但绝不允许把 ②③④ 冒充成 ①。
引用必须是学生原句，不得改写；NEXT 不得出现方名与证型名。`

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
    details,
  ].join('\n')
}

export function buildCritiquePrompt(input: TrainingCritiqueInput): string {
  return [
    '请严格按系统提示输出固定标记的纯文本点评，不要 JSON，不要分数。',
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

export function parseCritiqueResponse(
  raw: string,
  options: { formulaNames?: string[]; studentText?: string } = {},
): TrainingCritique {
  return {
    feedback: parseFeedback(raw, options),
    raw,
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
    return value && value.feedback && value.raw ? value : null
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
  if (!input.force) {
    const cached = getCachedCritique(input.item.case_id)
    if (cached) return cached
  }
  const messages: TutorChatMessage[] = [{ role: 'user', content: buildCritiquePrompt(input) }]
  const raw = await stream({
    messages,
    systemPrompt: TRAIN_AI_SYSTEM_PROMPT,
    signal: input.signal,
  })
  const critique = parseCritiqueResponse(raw, {
    formulaNames: input.formulaNames,
    studentText: Object.values(input.answers).filter(Boolean).join('\n'),
  })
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
          `针对点评的追问：${input.question}`,
          `用户回答：${input.answer}`,
          '请定性为「对」「半对」或「偏了」，再用一句话说明为什么。',
        ].join('\n'),
      },
    ],
    systemPrompt:
      '你是严格的中医经典训练点评官。只输出一句话，先给「对/半对/偏了」，再说明一句理由。来源层级按系统规则。',
    signal: input.signal,
  })
  return raw.trim()
}
