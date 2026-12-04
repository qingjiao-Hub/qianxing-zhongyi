import { describe, expect, it } from 'vitest'
import {
  buildFormulaPairs,
  buildPairQuestion,
  loadPairProgress,
  nextPair,
  recordPairAnswer,
} from './pairTraining'
import type { FormulaRecord } from '../utils/ragMatcher'

function formula(name: string, symptoms: string[], confusable: Array<{ name: string; distinction: string }> = []): FormulaRecord {
  return {
    formula_id: name,
    formula_name: name,
    ingredients: [],
    related_clauses: [],
    core_pathogenesis: '',
    key_symptoms: symptoms,
    confusable_formulas: confusable,
    applications: '',
  }
}

class MemoryStorage {
  data = new Map<string, string>()
  getItem(key: string) {
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.data.set(key, value)
  }
}

const a = formula('桂枝汤', ['发热', '汗出', '恶风', '脉缓'], [
  { name: '麻黄汤', distinction: '有汗 vs 无汗' },
])
const b = formula('麻黄汤', ['发热', '恶风', '无汗而喘', '脉浮紧'])

describe('辨一对', () => {
  it('共同症状全部展示，独有症状不超过2个', () => {
    const pair = buildFormulaPairs([a, b])[0]
    const question = buildPairQuestion(pair, () => 0.9)
    expect(question.cards).toHaveLength(2)
    const baseCard = question.cards[question.correctIndex]
    expect(baseCard.symptoms).toEqual(expect.arrayContaining(['发热', '恶风']))
    expect(baseCard.symptoms.length - 2).toBeLessThanOrEqual(2)
    expect(question.cards[0].symptoms).not.toEqual(question.cards[1].symptoms)
  })

  it('卡片顺序随机由注入随机源控制', () => {
    const pair = buildFormulaPairs([a, b])[0]
    const first = buildPairQuestion(pair, () => 0.1)
    const second = buildPairQuestion(pair, () => 0.9)
    expect(first.cards.map((card) => card.formula.formula_name)).not.toEqual(
      second.cards.map((card) => card.formula.formula_name),
    )
  })

  it('同一组不重复出，记录只写一次', () => {
    const pair = buildFormulaPairs([a, b])[0]
    const storage = new MemoryStorage()
    const initial = loadPairProgress(storage)
    const once = recordPairAnswer(initial, pair.id, true, storage)
    const twice = recordPairAnswer(once, pair.id, false, storage)
    expect(twice.done).toEqual([pair.id])
    expect(twice.correct).toBe(1)
    expect(twice.attempts).toBe(1)
    expect(nextPair([pair], twice)).toBeNull()
  })
})
