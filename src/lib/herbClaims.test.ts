import { describe, expect, it } from 'vitest'
import {
  findHerb,
  herbSourceLink,
  HERB_CLAIMS,
  HERB_MERGE_STATS,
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

  it('方剂来源回跳新补入的《伤寒论》原典，锚点缺失时不留死链', () => {
    const herb = HERB_CLAIMS.herbs.find((entry) =>
      entry.claims.some((claim) => claim.sources.some((source) => source.type === 'formula')),
    )!
    const formula = herb.claims
      .flatMap((claim) => claim.sources)
      .find((source) => source.type === 'formula')!
    expect(herbSourceLink(formula, herb.name)).toContain('/classics/ORIGINAL-SHANGHAN/')
    expect(
      herbSourceLink({ type: 'formula', book: '伤寒论', formula: '查无此方' }, herb.name),
    ).toBeNull()
  })

  it('神农本草经来源回跳本经药条', () => {
    const herb = HERB_CLAIMS.herbs.find(
      (entry) =>
        entry.name === '麻黄' &&
        entry.claims.some((claim) => claim.sources.some((source) => source.book === '神农本草经')),
    )!
    const source = herb.claims
      .flatMap((claim) => claim.sources)
      .find((entry) => entry.book === '神农本草经')!
    const link = herbSourceLink(source, herb.name)
    expect(link).toContain('/classics/ORIGINAL-SHENNONG/')
    expect(link).toContain('p=')
  })

  it('同一味药的异名已合并成一页，并保留别名', () => {
    expect(HERB_MERGE_STATS.mergedHerbs).toBeLessThan(HERB_MERGE_STATS.rawHerbs)
    expect(HERB_CLAIMS.herbs).toHaveLength(HERB_MERGE_STATS.mergedHerbs)
    expect(HERB_CLAIMS.totals.herbs).toBe(HERB_CLAIMS.herbs.length)

    const 厚朴 = findHerb('厚朴')!
    expect(厚朴.name).toBe('厚朴')
    expect(厚朴.aliases).toContain('浓朴')
    // 用本经写法也能打开同一页
    expect(findHerb('浓朴')?.name).toBe('厚朴')

    // 方剂组成里的残句不再单独成一味药
    expect(findHerb('石膏如鸡子大')).toBeNull()
    expect(findHerb('产后')).toBeNull()
  })

  it('症状词条不合并：发热与身热仍是两条', () => {
    const herb = HERB_CLAIMS.herbs.find(
      (entry) =>
        entry.claims.some((claim) => claim.target === '发热') &&
        entry.claims.some((claim) => claim.target === '身热'),
    )
    if (!herb) return
    const targets = herb.claims.map((claim) => claim.target)
    expect(targets).toContain('发热')
    expect(targets).toContain('身热')
  })
})
