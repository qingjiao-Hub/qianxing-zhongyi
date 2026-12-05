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

export function buildCaseMentorPrompt(item: TrainingCase, answer: string): string {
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
    `用方：${item.formula || item.formula_primary}`,
    `结局：${item.outcome || '原文未载'}`,
    '【徒弟的诊断与处方】',
    answer || '（未填写）',
    '请指出：哪些判断有依据，哪些地方依据不足或推理跳跃，处方用药是否对得上，下一次应该从哪一步入手。',
  ].join('\n')
}
