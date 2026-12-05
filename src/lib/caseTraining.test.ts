import { describe, expect, it } from 'vitest'
import { buildCaseMentorPrompt, hasPrimaryFormula } from './caseTraining'
import { normalizeV2Cases } from './training'
import casesJson from '../../public/data/medical-cases-v2.json'

const cases = normalizeV2Cases(casesJson).cases
const noFormula = cases.find((item) => !item.formula_primary)!

describe('医案导师点评', () => {
  it('无主方的医案跳过方药评价', () => {
    expect(noFormula).toBeTruthy()
    expect(hasPrimaryFormula(noFormula)).toBe(false)
    const prompt = buildCaseMentorPrompt(noFormula, '诊断：里虚；思路：先温中。', false)
    expect(prompt).toContain('原案未出方')
    expect(prompt).toContain('不得批评学生「方剂/剂量」缺失')
    expect(prompt).toContain('只评价「治法方向是否与原案一致」')
  })

  it('有主方的医案正常评价处方', () => {
    const withFormula = cases.find((item) => item.formula_primary)!
    expect(hasPrimaryFormula(withFormula)).toBe(true)
    expect(buildCaseMentorPrompt(withFormula, '桂枝汤', true)).toContain('按原有逻辑评价')
  })
})
