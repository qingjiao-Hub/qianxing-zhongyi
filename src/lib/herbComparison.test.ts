import { describe, expect, it } from 'vitest'
import { compareHerbs, normalizeHerbName, parseUserFormula } from './herbComparison'

describe('药名归一与逐味对照', () => {
  it('归一桂枝/桂、术/白术、芍药/白芍/赤芍', () => {
    expect(normalizeHerbName('桂')).toBe('桂枝')
    expect(normalizeHerbName('桂枝')).toBe('桂枝')
    expect(normalizeHerbName('术')).toBe('白术')
    expect(normalizeHerbName('白术')).toBe('白术')
    expect(normalizeHerbName('白芍')).toBe('芍药')
    expect(normalizeHerbName('赤芍')).toBe('芍药')
    expect(normalizeHerbName('芍药')).toBe('芍药')
  })

  it('桂枝三两 vs 桂枝9g 判比例一致', () => {
    const result = compareHerbs('桂枝 9', ['桂枝三两'])
    expect(result.matchedCount).toBe(1)
    expect(result.expectedCount).toBe(1)
    expect(result.ratioConsistent).toBe(true)
  })

  it('桂枝15g/芍药9g 判比例错', () => {
    const result = compareHerbs('桂枝 15\n芍药 9', ['桂枝三两', '芍药三两'])
    expect(result.matchedCount).toBe(2)
    expect(result.ratioConsistent).toBe(false)
  })

  it('缺失药味与多余药味', () => {
    const result = compareHerbs('桂枝 9\n附子 9', ['桂枝三两', '芍药三两'])
    expect(result.missing).toContain('芍药')
    expect(result.extra).toContain('附子')
    expect(result.matchedCount).toBe(1)
  })

  it('古法量只比存在性，不参与比例', () => {
    const result = compareHerbs('大枣 12', ['大枣十二枚'])
    expect(result.matchedCount).toBe(1)
    expect(result.ratioConsistent).toBeNull()
    expect(result.details[0].ratioChecked).toBe(false)
  })

  it('比例校验以第一味共有药为基准，差异不摊到别的药上', () => {
    const result = compareHerbs('桂枝 9\n芍药 9\n甘草 6', [
      '桂枝三两',
      '芍药三两',
      '甘草三两',
    ])
    expect(result.ratioReference).toBe('桂枝')
    expect(result.ratioConsistent).toBe(false)
    const off = result.details.filter((detail) => detail.ratioOk === false)
    expect(off.map((detail) => detail.expected)).toEqual(['甘草'])
  })

  it('解析「药名 + 克数」每味一行', () => {
    const parsed = parseUserFormula('桂枝 9\n白芍 9g\n甘草 6克')
    expect(parsed.map((item) => item.name)).toEqual(['桂枝', '芍药', '甘草'])
    expect(parsed.map((item) => item.amount)).toEqual([9, 9, 6])
  })
})
