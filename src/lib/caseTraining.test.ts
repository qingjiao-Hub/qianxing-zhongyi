import { describe, expect, it } from 'vitest'
import {
  buildCaseMentorPrompt,
  caseSymptoms,
  effectiveFormulaSource,
  hasPrimaryFormula,
  isTrainableCase,
  isValidFirstVisitText,
  trainingMaskedView,
} from './caseTraining'
import { normalizeV2Cases } from './training'
import casesJson from '../../public/data/medical-cases-v2.json'

const cases = normalizeV2Cases(casesJson).cases
const noFormula = cases.find(
  (item) => item.formula_source === 'none' || !item.formula_primary,
)!
const external = cases.find((item) => item.formula_source === 'external')!
const library = cases.find((item) => item.formula_source === 'library')!

describe('医案导师点评', () => {
  it('无方医案不评价方药维度', () => {
    expect(noFormula).toBeTruthy()
    const prompt = buildCaseMentorPrompt(noFormula, '诊断：里虚；思路：先温中。', 'none')
    expect(prompt).toContain('formula_source=none')
    expect(prompt).toContain('不要评价方药、剂量')
  })

  it('库外方不做逐味比对，也不因方名不同判错', () => {
    const prompt = buildCaseMentorPrompt(external, '我用了升陷汤', 'external')
    expect(prompt).toContain('formula_source=external')
    expect(prompt).toContain('不与本地113首方逐味比对')
    expect(prompt).toContain('不得判为错误')
  })

  it('库内方按原逻辑评价', () => {
    const prompt = buildCaseMentorPrompt(library, '桂枝汤', 'library')
    expect(prompt).toContain('formula_source=library')
    expect(prompt).toContain('可以逐味指出')
  })

  it('first_visit_text 缺失时回退 original_text', () => {
    const item = { ...library, first_visit_text: undefined }
    expect(caseSymptoms(item).visitText).toBe(item.original_text)
    expect(effectiveFormulaSource(item)).toBe('library')
    expect(hasPrimaryFormula(library)).toBe(true)
  })

  it('有 masked_text 时题面用 masked_text', () => {
    const item = { ...library, masked_text: '剥题后的题面。' }
    expect(trainingMaskedView(item)).toEqual({ text: '剥题后的题面。', masked: true })
  })

  it('缺 masked_text 时回退原文并标记未剥题', () => {
    const item = { ...library, masked_text: undefined }
    expect(trainingMaskedView(item)).toEqual({ text: item.original_text, masked: false })
  })

  it('trainable=false 不可训练', () => {
    expect(isTrainableCase({ ...library, trainable: false })).toBe(false)
    expect(isTrainableCase({ ...library, trainable: true })).toBe(true)
    expect(isTrainableCase(library)).toBe(true)
  })

  it('多诊标记与后续诊次原样保留给 UI', () => {
    const item = {
      ...library,
      first_visit_text: '初诊完整。',
      original_text: '初诊完整。后续诊次。',
      multi_visit: true,
      later_visits: ['二诊内容', '三诊内容'],
    }
    const view = caseSymptoms(item)
    expect(view.multiVisit).toBe(true)
    expect(view.laterVisits).toEqual(['二诊内容', '三诊内容'])
  })

  it('first_visit_text 以逗号结尾时回退全文并关闭多诊提示', () => {
    const item = {
      ...library,
      first_visit_text: '只有半句，',
      original_text: '完整原文。这里还有后续内容。',
      later_visits: ['二诊内容'],
      multi_visit: true,
    }
    const view = caseSymptoms(item)
    expect(view.visitText).toBe(item.original_text)
    expect(view.multiVisit).toBe(false)
    expect(view.laterVisits).toEqual([])
    expect(isValidFirstVisitText(item)).toBe(false)
  })

  it('first_visit_text 长度不足 40% 时回退全文', () => {
    const item = {
      ...library,
      first_visit_text: '短。',
      original_text: '这是一段足够长的完整初诊原文，包含足够多的症状描述。',
      multi_visit: true,
    }
    const view = caseSymptoms(item)
    expect(view.visitText).toBe(item.original_text)
    expect(view.multiVisit).toBe(false)
    expect(view.laterVisits).toEqual([])
    expect(isValidFirstVisitText(item)).toBe(false)
  })

  it('first_visit_text 合格时显示初诊并保留多诊提示', () => {
    const item = {
      ...library,
      first_visit_text: '这是合格的初诊文本。',
      original_text: '这是合格的初诊文本。这是后续。',
      later_visits: ['后续诊次内容'],
      multi_visit: true,
    }
    const view = caseSymptoms(item)
    expect(view.visitText).toBe(item.first_visit_text)
    expect(view.multiVisit).toBe(true)
    expect(view.laterVisits).toEqual(['后续诊次内容'])
    expect(isValidFirstVisitText(item)).toBe(true)
  })
})
