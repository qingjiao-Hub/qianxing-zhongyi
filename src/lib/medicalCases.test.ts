import { describe, expect, it } from 'vitest'
import rawCases from '../../public/data/classic-cases.json'
import {
  SIX_CHANNELS,
  buildCaseQuiz,
  buildCaseTutorQuestion,
  nextCaseId,
  primaryFormula,
  type MedicalCase,
} from './medicalCases'

const cases = rawCases as unknown as MedicalCase[]

describe('primaryFormula', () => {
  it('只取第一个方名，去掉剂量与注文', () => {
    expect(primaryFormula('大柴胡汤、承气汤（原案先被巴豆误下）')).toBe('大柴胡汤')
    expect(primaryFormula('桂枝汤（啜热稀粥）')).toBe('桂枝汤')
    expect(primaryFormula('小承气汤')).toBe('小承气汤')
  })
})

describe('buildCaseQuiz 三步辨证', () => {
  it('每一则医案都生成六经、病机、方证三步', () => {
    for (const item of cases) {
      const quiz = buildCaseQuiz(item, cases)
      expect(quiz.map((step) => step.id)).toEqual(['six_channel', 'pattern', 'formula'])
      for (const step of quiz) {
        expect(step.options).toContain(step.answer)
        expect(new Set(step.options).size).toBe(step.options.length)
        expect(step.explanation.length).toBeGreaterThan(0)
      }
    }
  })

  it('六经题为六个选项，病机与方证各四选一', () => {
    const quiz = buildCaseQuiz(cases[0], cases)
    expect(quiz[0].options.slice().sort()).toEqual([...SIX_CHANNELS].sort())
    expect(quiz[1].options).toHaveLength(4)
    expect(quiz[2].options).toHaveLength(4)
  })

  it('同一则医案的选项顺序稳定，便于回看', () => {
    expect(buildCaseQuiz(cases[2], cases)).toEqual(buildCaseQuiz(cases[2], cases))
  })

  it('干扰项取自其他医案的真实字段，不做虚构', () => {
    const item = cases[3]
    const quiz = buildCaseQuiz(item, cases)
    const otherPatterns = new Set(
      cases.filter((entry) => entry.case_id !== item.case_id).map((entry) => entry.pattern.trim()),
    )
    for (const option of quiz[1].options) {
      if (option === item.pattern.trim()) continue
      expect(otherPatterns.has(option)).toBe(true)
    }
    const otherFormulas = new Set(
      cases
        .filter((entry) => entry.case_id !== item.case_id)
        .map((entry) => primaryFormula(entry.formula)),
    )
    for (const option of quiz[2].options) {
      if (option === primaryFormula(item.formula)) continue
      expect(otherFormulas.has(option)).toBe(true)
    }
  })
})

describe('buildCaseTutorQuestion', () => {
  it('把主诉、四诊与原案辨证一起带给 AI 导师', () => {
    const question = buildCaseTutorQuestion(cases[0])
    expect(question).toContain(cases[0].chief_complaint)
    expect(question).toContain(primaryFormula(cases[0].formula))
    expect(question).toContain('四诊')
    expect(question.length).toBeLessThan(1000)
  })
})

describe('nextCaseId', () => {
  it('按顺序推进，末案回到首案', () => {
    expect(nextCaseId(cases[0], cases)).toBe(cases[1].case_id)
    expect(nextCaseId(cases[cases.length - 1], cases)).toBe(cases[0].case_id)
    expect(nextCaseId(cases[0], [])).toBeNull()
  })
})
