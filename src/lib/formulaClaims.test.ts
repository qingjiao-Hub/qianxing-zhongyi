import { describe, expect, it } from 'vitest'
import {
  findFormula,
  formulaSourceLink,
  FORMULA_CLAIMS,
  searchFormulas,
} from './formulaClaims'

describe('方剂作用索引', () => {
  it('索引包含扩充后的方剂，能找到桂枝汤', () => {
    expect(FORMULA_CLAIMS.totals.formulas).toBeGreaterThan(113)
    const formula = findFormula('桂枝汤')
    expect(formula).not.toBeNull()
    expect(formula!.ingredients.length).toBeGreaterThan(0)
    expect(formula!.claims.length).toBeGreaterThan(0)
  })

  it('按方名、组成和症状搜索', () => {
    expect(searchFormulas('桂枝汤').some((formula) => formula.name === '桂枝汤')).toBe(true)
    expect(searchFormulas('发热').length).toBeGreaterThan(0)
  })

  it('医案来源可回跳原文', () => {
    const formula = FORMULA_CLAIMS.formulas.find((entry) =>
      entry.claims.some((claim) => claim.sources.some((source) => source.type === 'case')),
    )!
    const source = formula.claims
      .flatMap((claim) => claim.sources)
      .find((entry) => entry.type === 'case')!
    expect(formulaSourceLink(source)).toContain('/train/case/')
  })

  it('加减方仍归入原方并保留原方名', () => {
    const formula = FORMULA_CLAIMS.formulas.find((entry) =>
      entry.claims.some((claim) =>
        claim.sources.some((source) => source.variant?.includes(entry.name)),
      ),
    )!
    const source = formula.claims
      .flatMap((claim) => claim.sources)
      .find((entry) => entry.variant?.includes(formula.name))!
    expect(source.formula).toBe(formula.name)
    expect(source.variant).toBeTruthy()
  })

  it('补采的典籍方剂来源可回跳原文', () => {
    const formula = FORMULA_CLAIMS.formulas.find((entry) =>
      entry.claims.some((claim) =>
        claim.sources.some((source) => source.type === 'classic' && source.sourceId),
      ),
    )!
    const source = formula.claims
      .flatMap((claim) => claim.sources)
      .find((entry) => entry.type === 'classic' && entry.sourceId)!
    expect(formulaSourceLink(source)).toContain('/classics/')
  })

  it('伤寒论方剂来源回跳新补入的原典条文', () => {
    const link = formulaSourceLink({ type: 'formula', book: '伤寒论', formula: '桂枝汤' })
    expect(link).toContain('/classics/ORIGINAL-SHANGHAN/')
    expect(formulaSourceLink({ type: 'formula', book: '伤寒论', formula: '查无此方' })).toBeNull()
  })
})
