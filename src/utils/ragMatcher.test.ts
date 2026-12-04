import { describe, expect, it } from 'vitest'
import formulasJson from '../../public/data/formulas.json'
import { extractKeywords, retrieveFormulaContext, type FormulaRecord } from './ragMatcher'

const formulas = formulasJson as FormulaRecord[]

describe('方剂 RAG 匹配', () => {
  it('方剂表为完整的 113 首', () => {
    expect(formulas).toHaveLength(113)
    expect(new Set(formulas.map((formula) => formula.formula_id)).size).toBe(113)
  })

  it('“我出汗怕风”匹配桂枝汤', () => {
    const result = retrieveFormulaContext('我出汗怕风', formulas)
    expect(result.formulas.length).toBeGreaterThan(0)
    expect(result.formulas[0].formula_name).toBe('桂枝汤')
    expect(result.context).toContain('营卫不和')
    expect(result.context).toContain('鉴别点')
    expect(result.context).toContain('应用扩展')
  })

  it('“发热无汗而喘”匹配麻黄汤', () => {
    const result = retrieveFormulaContext('发热无汗而喘', formulas)
    expect(result.formulas.length).toBeGreaterThan(0)
    expect(result.formulas[0].formula_name).toBe('麻黄汤')
    expect(result.matches[0].matchedSymptoms).toEqual(
      expect.arrayContaining(['发热', '无汗而喘']),
    )
  })

  it('“我最近拉肚子”不匹配核心方剂', () => {
    const result = retrieveFormulaContext('我最近拉肚子', formulas)
    expect(result.formulas).toEqual([])
    expect(result.context).toBe('')
  })

  it('直接输入方名时优先返回该方', () => {
    const result = retrieveFormulaContext('请解释桂枝汤', formulas)
    expect(result.formulas[0].formula_name).toBe('桂枝汤')
    expect(result.matches[0].score).toBeGreaterThanOrEqual(100)
  })

  it('关键词抽取包含症状归一化结果', () => {
    const keywords = extractKeywords('我出汗怕风')
    expect(keywords).toContain('汗出')
    expect(keywords).toContain('恶风')
  })
})
