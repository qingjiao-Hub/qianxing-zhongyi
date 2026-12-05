import { describe, expect, it } from 'vitest'
import {
  findHerb,
  herbSourceLink,
  HERB_CLAIMS,
  searchHerbs,
} from './herbClaims'

describe('药物作用索引', () => {
  it('索引包含药物和主治，能找到桂枝', () => {
    expect(HERB_CLAIMS.totals.herbs).toBeGreaterThan(300)
    expect(HERB_CLAIMS.totals.claims).toBeGreaterThan(1000)
    const herb = findHerb('桂枝')
    expect(herb).not.toBeNull()
    expect(herb!.claims.length).toBeGreaterThan(0)
  })

  it('按药名或症状搜索', () => {
    expect(searchHerbs('桂枝').some((herb) => herb.name === '桂枝')).toBe(true)
    expect(searchHerbs('发热').length).toBeGreaterThan(0)
  })

  it('典籍与医案来源生成可回跳链接', () => {
    const herb = HERB_CLAIMS.herbs.find((entry) =>
      entry.claims.some((claim) => claim.sources.some((source) => source.type === 'classic')),
    )!
    const classic = herb.claims
      .flatMap((claim) => claim.sources)
      .find((source) => source.type === 'classic')!
    expect(herbSourceLink(classic, herb.name)).toContain('/classics/')

    const caseHerb = HERB_CLAIMS.herbs.find((entry) =>
      entry.claims.some((claim) => claim.sources.some((source) => source.type === 'case')),
    )!
    const caseSource = caseHerb.claims
      .flatMap((claim) => claim.sources)
      .find((source) => source.type === 'case')!
    expect(herbSourceLink(caseSource, caseHerb.name)).toContain('/train/case/')
  })

  it('无原文锚点的方剂来源不生成死链', () => {
    const herb = HERB_CLAIMS.herbs.find((entry) =>
      entry.claims.some((claim) => claim.sources.some((source) => source.type === 'formula')),
    )!
    const formula = herb.claims
      .flatMap((claim) => claim.sources)
      .find((source) => source.type === 'formula')!
    expect(herbSourceLink(formula, herb.name)).toBeNull()
  })
})
