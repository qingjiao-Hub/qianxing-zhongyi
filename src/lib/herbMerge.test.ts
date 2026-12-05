import { describe, expect, it } from 'vitest'
import {
  canonicalHerbName,
  displayAliasesFor,
  isDroppedHerbName,
  mergeHerbEntries,
} from './herbMerge'
import type { HerbEntry, HerbSource } from './herbClaims'

const source = (quote: string, book = '伤寒论'): HerbSource => ({
  type: 'formula',
  book,
  formula: '桂枝汤',
  quote,
})

describe('药名合并', () => {
  it('异名并入正名，并保留为别名', () => {
    expect(canonicalHerbName('浓朴')).toBe('厚朴')
    expect(canonicalHerbName('卮子')).toBe('栀子')
    expect(canonicalHerbName('术')).toBe('白术')
    expect(canonicalHerbName('厚朴')).toBe('厚朴')
    expect(canonicalHerbName('不在表里的药')).toBe('不在表里的药')
    expect(displayAliasesFor('厚朴')).toContain('浓朴')
  })

  it('剂量残句只合并、不当别名显示', () => {
    expect(canonicalHerbName('石膏如鸡子大')).toBe('石膏')
    expect(displayAliasesFor('石膏')).toEqual([])
  })

  it('非药名残句被剔除', () => {
    expect(isDroppedHerbName('产后')).toBe(true)
    expect(isDroppedHerbName('咽喉')).toBe(true)
    expect(isDroppedHerbName('厚朴')).toBe(false)
  })

  it('同一味药的两个条目合并，来源去重取并集', () => {
    const a: HerbEntry = {
      id: '厚朴',
      name: '厚朴',
      aliases: [],
      claims: [{ target: '腹满', targetType: '主治', sources: [source('腹满')] }],
    }
    const b: HerbEntry = {
      id: '浓朴',
      name: '浓朴',
      aliases: ['赤朴'],
      claims: [
        { target: '腹满', targetType: '主治', sources: [source('腹满'), source('腹胀')] },
        { target: '下气', targetType: '主治', sources: [source('下气')] },
      ],
    }
    const { herbs } = mergeHerbEntries([a, b])
    expect(herbs).toHaveLength(1)
    const merged = herbs[0]
    expect(merged.name).toBe('厚朴')
    expect(merged.aliases).toEqual(expect.arrayContaining(['赤朴', '浓朴']))
    const 腹满 = merged.claims.find((claim) => claim.target === '腹满')!
    expect(腹满.sources).toHaveLength(2)
    expect(merged.claims.map((claim) => claim.target).sort()).toEqual(['下气', '腹满'])
  })

  it('症状与病机不合并：措辞不同的词条各自保留', () => {
    const a: HerbEntry = {
      id: '麻黄',
      name: '麻黄',
      aliases: [],
      claims: [{ target: '发热', targetType: '主治', sources: [source('发热')] }],
    }
    const b: HerbEntry = {
      id: '麻黄',
      name: '麻黄',
      aliases: [],
      claims: [
        { target: '身热', targetType: '主治', sources: [source('身热')] },
        { target: '潮热', targetType: '主治', sources: [source('潮热')] },
      ],
    }
    const { herbs } = mergeHerbEntries([a, b])
    expect(herbs[0].claims.map((claim) => claim.target)).toEqual(['发热', '身热', '潮热'])
    // 词条数量 = 原文不同的条数，没有做任何同义词归一
    expect(new Set(herbs[0].claims.map((claim) => claim.target)).size).toBe(3)
  })

  it('剔除条目时不留下空药名', () => {
    const dropped: HerbEntry = {
      id: '产后',
      name: '产后',
      aliases: [],
      claims: [{ target: '腹痛', targetType: '主治', sources: [source('腹痛')] }],
    }
    const { herbs } = mergeHerbEntries([dropped])
    expect(herbs).toHaveLength(0)
  })
})
