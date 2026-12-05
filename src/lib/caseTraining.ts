import type { TrainingCase } from './training'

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

export function caseSymptoms(item: TrainingCase): {
  chief: string
  four: string
  symptoms: string
  pulse: string
} {
  return {
    chief: item.chief_complaint,
    four: fourDiagnoses(item),
    symptoms: item.symptoms_text,
    pulse: item.pulse,
  }
}

export function hasPrimaryFormula(item: TrainingCase): boolean {
  return Boolean(item.formula_primary.trim())
}

export function buildCaseMentorPrompt(
  item: TrainingCase,
  answer: string,
  originalHasFormula = hasPrimaryFormula(item),
): string {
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
    `用方：${originalHasFormula ? item.formula || item.formula_primary : '原案未出方'}`,
    `结局：${item.outcome || '原文未载'}`,
    '【徒弟的诊断与处方】',
    answer || '（未填写）',
    originalHasFormula
      ? '本案原案有方。请按原有逻辑评价辨证、处方用药与思路；可以指出方药/剂量是否与病机相符。'
      : '本案原案未出方（originalHasFormula=false）。不得批评学生「方剂/剂量」缺失；如果学生写了处方，只评价「治法方向是否与原案一致」，不要与原案方名或具体药物逐味比对；重点评价诊断、病机、治法与思路。',
  ].join('\n')
}
