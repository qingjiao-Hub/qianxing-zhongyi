import { describe, expect, it } from 'vitest'
import cases from '../../public/data/classic-cases.json'

describe('六经医案样本', () => {
  it('包含 10 个结构化医案，来源覆盖两部医案书', () => {
    expect(cases).toHaveLength(10)
    expect(new Set(cases.map((item) => item.source_book))).toEqual(
      new Set(['名医类案', '临证指南医案']),
    )
  })

  it('每个样本都有主诉、四诊、辨证、方剂与结果', () => {
    for (const item of cases) {
      expect(item.chief_complaint).toBeTruthy()
      expect(item.four_diagnoses).toBeTruthy()
      expect(item.pattern).toBeTruthy()
      expect(item.formula).toBeTruthy()
      expect(item.outcome).toBeTruthy()
      expect(item.six_channel).toBeTruthy()
    }
  })
})
