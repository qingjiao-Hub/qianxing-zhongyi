import { describe, expect, it } from 'vitest'
import formulasJson from '../../public/data/formulas.json'
import herbsJson from '../../public/data/herbs.json'
import {
  extractKeywords,
  matchFormulaHerbs,
  retrieveFormulaContext,
  type FormulaRecord,
  type HerbEntry,
} from './ragMatcher'

const formulas = formulasJson as FormulaRecord[]
const herbs = herbsJson.herbs as HerbEntry[]

describe('方剂 RAG 匹配', () => {
  it('方剂表为完整的 113 首', () => {
    expect(formulas).toHaveLength(113)
    expect(new Set(formulas.map((formula) => formula.formula_id)).size).toBe(113)
  })

  it('提取方剂组成并匹配本草原文', () => {
    const guizhi = formulas.find((formula) => formula.formula_name === '桂枝汤')!
    const matched = matchFormulaHerbs(guizhi, herbs)
    expect(matched.length).toBeGreaterThanOrEqual(5)
    expect(matched.some((item) => item.requestedName === '桂枝' && item.herb.name.includes('牡桂'))).toBe(true)
    expect(matched.some((item) => item.requestedName === '生姜' && item.herb.name.includes('干姜'))).toBe(true)

    const result = retrieveFormulaContext('详细解释一下桂枝汤的方义和里面桂枝的作用', formulas, herbs)
    expect(result.formulas[0].formula_name).toBe('桂枝汤')
    expect(result.context).toContain('【组成药物本草原文】')
    expect(result.context).toContain('牡桂')
    expect(result.context).toContain('芍药')
    expect(result.context).toContain('神农本草经')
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
