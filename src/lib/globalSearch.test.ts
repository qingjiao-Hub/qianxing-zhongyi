import { describe, expect, it } from 'vitest'
import {
  canSearchClassics,
  casesForFormula,
  casesForSymptoms,
  matchFormula,
  normalizeSearch,
  searchFormulasBySymptoms,
  symptomTerms,
} from './globalSearch'
import type { FormulaRecord } from '../utils/ragMatcher'
import type { TrainingCase } from './training'

function formula(overrides: Partial<FormulaRecord> = {}): FormulaRecord {
  return {
    formula_id: 'f-001',
    formula_name: '桂枝汤',
    ingredients: ['桂枝三两', '芍药三两', '甘草二两'],
    related_clauses: ['12'],
    core_pathogenesis: '营卫不和',
    key_symptoms: ['发热', '汗出', '恶风'],
    confusable_formulas: [{ name: '麻黄汤', distinction: '有汗 vs 无汗' }],
    applications: '',
    ...overrides,
  }
}

function medicalCase(overrides: Partial<TrainingCase> = {}): TrainingCase {
  return {
    case_id: 'case-1',
    source_book: '临证指南医案',
    source_volume: '卷一',
    source_chapter: '下利',
    category_l1: '疟痢',
    source_locator: 'x',
    six_channel: '阳明',
    chief_complaint: '下利，发热',
    four_diagnoses: {
      inspection: '',
      auscultation_olfaction: '',
      inquiry: '下利',
      palpation: '',
    },
    pattern: '肠热',
    formula: '白头翁汤',
    formula_primary: '白头翁汤',
    original_text: '',
    clause_refs: [],
    confidence: 'A',
    symptoms_text: '下利，发热，口渴',
    pulse: '原文未载',
    low_info: false,
    ...overrides,
  }
}

describe('全局搜索', () => {
  it('拉肚子归一为下利并命中症状', () => {
    expect(normalizeSearch('拉肚子')).toBe('下利')
    expect(symptomTerms('拉肚子')).toContain('下利')
    const hit = searchFormulasBySymptoms('拉肚子', [
      formula({ formula_id: 'f-1', formula_name: '白头翁汤', key_symptoms: ['下利脓血', '发热'] }),
    ])
    expect(hit).toHaveLength(1)
    expect(hit[0].matched).toContain('下利脓血')
  })

  it('方名精确命中优先于症状匹配', () => {
    const formulas = [formula(), formula({ formula_id: 'f-2', formula_name: '麻黄汤', key_symptoms: ['无汗而喘'] })]
    expect(matchFormula('桂枝汤', formulas)?.formula_name).toBe('桂枝汤')
    expect(matchFormula('桂枝湯', formulas)?.formula_name).toBe('桂枝汤')
    expect(matchFormula('麻黄', formulas)?.formula_name).toBe('麻黄汤')
  })

  it('少于三字不触发典籍检索', () => {
    expect(canSearchClassics('下利')).toBe(false)
    expect(canSearchClassics('下利清谷')).toBe(true)
  })

  it('症状未命中时保留已尝试表述', () => {
    const result = casesForSymptoms('拉肚子', [medicalCase()], false)
    expect(result.cases).toHaveLength(1)
    expect(result.terms).toEqual(expect.arrayContaining(['下利']))
    const miss = casesForSymptoms('拉肚子', [medicalCase({ chief_complaint: '咳嗽', symptoms_text: '咳嗽' })], false)
    expect(miss.cases).toHaveLength(0)
    expect(miss.terms).toContain('下利')
  })

  it('按方名取医案，默认 A 口径', () => {
    const cases = [
      medicalCase({ case_id: 'a', formula_primary: '桂枝汤', confidence: 'A' }),
      medicalCase({ case_id: 'b', formula_primary: '桂枝汤', confidence: 'B' }),
    ]
    expect(casesForFormula('桂枝汤', cases, false).map((item) => item.case_id)).toEqual(['a'])
    expect(casesForFormula('桂枝汤', cases, true)).toHaveLength(2)
  })
})
