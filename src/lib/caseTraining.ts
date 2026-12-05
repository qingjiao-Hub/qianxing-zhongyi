import type { TrainingCase } from './training'

export type FormulaSource = 'library' | 'external' | 'none'

export function effectiveFormulaSource(item: TrainingCase): FormulaSource {
  if (item.formula_source) return item.formula_source
  return item.formula_primary.trim() ? 'library' : 'none'
}

export const CASE_MENTOR_SYSTEM_PROMPT = `你是一位中医临床大家，熟悉历代医家理论，有丰富的辨证与用药经验。
现在用户是你的徒弟。你要像带教老师一样，评价徒弟对一则古代医案的诊断、病机、治法、处方用药和思路，不要用分数或固定模板。
要求：
- 先直接说哪些判断站得住，哪些地方有问题。
- 重点看辨证链条、方证对应、药物配伍与剂量；不知道的不要编造。
- 可以给补充思路，但不要替徒弟重写完整医案。
- 语言自然、具体，指出可以继续追问的一两个关键点。`

function fourDiagnoses(item: TrainingCase): string {
  return [
    ['望', item.four_diagnoses.inspection],
    ['闻', item.four_diagnoses.auscultation_olfaction],
    ['问', item.four_diagnoses.inquiry],
    ['切', item.four_diagnoses.palpation],
  ]
    .map(([label, value]) => `${label}：${value || '原文未载'}`)
    .join('；')
}

export function hasPrimaryFormula(item: TrainingCase): boolean {
  return Boolean(item.formula_primary.trim())
}

export function trainingMaskedView(item: TrainingCase): {
  text: string
  masked: boolean
} {
  const masked = item.masked_text?.trim() ?? ''
  return masked
    ? { text: masked, masked: true }
    : { text: item.original_text, masked: false }
}

export function isTrainableCase(item: TrainingCase): boolean {
  return item.trainable !== false
}

/** 初诊拆分结果必须完整收句，且不能短到只剩半段，否则回退全文。 */
export function isValidFirstVisitText(item: TrainingCase): boolean {
  const first = item.first_visit_text?.trim() ?? ''
  if (!first) return false
  if (!/[。！？]$/.test(first)) return false
  const originalLength = item.original_text.trim().length
  return first.length >= originalLength * 0.4
}

export function caseSymptoms(item: TrainingCase): {
  chief: string
  four: string
  symptoms: string
  pulse: string
  visitText: string
  multiVisit: boolean
  laterVisits: string[]
} {
  const firstVisitValid = isValidFirstVisitText(item)
  return {
    chief: item.chief_complaint,
    four: fourDiagnoses(item),
    symptoms: item.symptoms_text,
    pulse: item.pulse,
    visitText: firstVisitValid ? item.first_visit_text!.trim() : item.original_text,
    multiVisit: firstVisitValid && item.multi_visit === true,
    laterVisits: firstVisitValid ? (item.later_visits ?? []) : [],
  }
}

export function buildCaseMentorPrompt(
  item: TrainingCase,
  answer: string,
  formulaSource = effectiveFormulaSource(item),
): string {
  const formulaRule =
    formulaSource === 'library'
      ? '本案原案有方且属于本地方剂库（formula_source=library）。请按原有逻辑评价辨证、处方用药与思路；可以逐味指出方药/剂量是否与病机相符。'
      : formulaSource === 'external'
        ? '本案原案用方属于库外方（formula_source=external）。不与本地113首方逐味比对，也不要把“没有写成原案方名”判为错误；学生写库外方不得判为错误；只评价治法方向是否与原案一致，可以引用原案方名帮助说明。'
        : '本案原案没有方剂（formula_source=none）。不要评价方药、剂量或“缺少处方”，只评价诊断、病机、治法与思路。'
  return [
    '请以带教老师的身份评价徒弟对这则医案的诊断与处方。',
    '【医案】',
    `来源：${item.source_book}·${item.source_chapter}`,
    `主诉：${item.chief_complaint}`,
    `四诊：${fourDiagnoses(item)}`,
    `症状：${item.symptoms_text}`,
    `脉象：${item.pulse}`,
    '【原案答案，仅供你评价，不要直接替徒弟重写】',
    `辨证：${item.pattern}`,
    `用方：${item.formula || item.formula_primary || '原案未出方'}`,
    `结局：${item.outcome || '原文未载'}`,
    '【徒弟的诊断与处方】',
    answer || '（未填写）',
    formulaRule,
  ].join('\n')
}
