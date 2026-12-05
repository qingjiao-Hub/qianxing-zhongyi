import { describe, expect, it } from 'vitest'
import { parsePrescription } from './prescriptionParse'
import {
  formulaDoseRatio,
  rankSimilarFormulas,
} from './prescriptionMatch'

const guizhiTang = '桂枝 9g\n白芍 9g\n甘草 6g\n生姜 9g\n大枣 12枚'

describe('跟师方近似成方与加减差异', () => {
  it('桂枝汤原方应排第一且组成一致', () => {
    const matches = rankSimilarFormulas(parsePrescription(guizhiTang))
    expect(matches.length).toBeGreaterThan(0)
    expect(matches[0].formula.name).toBe('桂枝汤')
    expect(matches[0].relation).toBe('same')
    expect(matches[0].added).toEqual([])
    expect(matches[0].omitted).toEqual([])
    expect(matches[0].comparison.expectedCount).toBe(5)
    expect(matches[0].isWeak).toBe(false)
  })

  it('加附子后，库内已有的桂枝加附子汤排第一，桂枝汤排第二并列出加药', () => {
    const matches = rankSimilarFormulas(parsePrescription(`${guizhiTang}\n附子 9g`))
    expect(matches[0].formula.name).toBe('桂枝加附子汤')
    expect(matches[0].added).toEqual([])
    const base = matches.find((match) => match.formula.name === '桂枝汤')
    expect(base).toBeDefined()
    expect(base?.relation).toBe('modified')
    expect(base?.added).toContain('附子')
    expect(base?.omitted).toEqual([])
  })

  it('减大枣后列为减药', () => {
    const matches = rankSimilarFormulas(
      parsePrescription('桂枝 9g\n白芍 9g\n甘草 6g\n生姜 9g'),
    )
    expect(matches[0].formula.name).toBe('桂枝汤')
    expect(matches[0].omitted).toContain('大枣')
    expect(matches[0].relation).toBe('partial')
  })

  it('比例偏差会进入剂量差异', () => {
    const matches = rankSimilarFormulas(
      parsePrescription('桂枝 15g\n白芍 9g\n甘草 6g\n生姜 9g\n大枣 12枚'),
    )
    const primary = matches[0]
    expect(primary.formula.name).toBe('桂枝汤')
    // 以第一味共有药（桂枝）为基准，桂枝本身比例不变，偏大的是它相对芍药/甘草/生姜的比例。
    expect(primary.comparison.ratioConsistent).toBe(false)
    expect(primary.dosageDiffs.length).toBeGreaterThan(0)
    expect(primary.dosageDiffs.some((diff) => diff.name !== '桂枝')).toBe(true)
  })

  it('麻黄汤这类药味更贴合的方排在桂枝汤前', () => {
    const matches = rankSimilarFormulas(
      parsePrescription('麻黄 9g\n桂枝 6g\n甘草 3g\n杏仁 9g'),
    )
    expect(matches[0].formula.name).toBe('麻黄汤')
  })

  it('原方出处可回到伤寒论条文', () => {
    const [match] = rankSimilarFormulas(parsePrescription(guizhiTang), 1)
    expect(match.origins.length).toBeGreaterThan(0)
    expect(match.origins[0].bookName).toBe('伤寒论')
    expect(match.origins[0].label).toContain('第')
    expect(match.origins[0].href).toContain('/classics/')
  })

  it('原方比例按单位分组、整数剂量化成最简比', () => {
    const ratio = formulaDoseRatio([
      '桂枝三两',
      '芍药三两',
      '甘草二两',
      '生姜三两',
      '大枣十二枚',
    ])
    expect(ratio.text).toContain('桂枝 3')
    expect(ratio.text).toContain('甘草 2')
    // 单味药的大枣不参与比例文字，只保留分组
    expect(ratio.text).not.toContain('大枣')
    expect(ratio.groups.some((group) => group.unit === '枚')).toBe(true)
  })

  it('上焦宣痹汤作为底方：五味全中，即使加了很多药也不算弱', () => {
    const matches = rankSimilarFormulas(
      parsePrescription(
        '枇杷叶 9g\n郁金 6g\n射干 6g\n通草 4g\n香豉 6g\n茯苓 9g\n甘草 6g\n桔梗 9g\n厚朴 9g',
      ),
    )
    expect(matches[0].formula.name).toBe('上焦宣痹汤')
    expect(matches[0].coverage).toBe(1)
    expect(matches[0].isWeak).toBe(false)
    expect(matches[0].added).toEqual(
      expect.arrayContaining(['茯苓', '甘草', '桔梗', '厚朴']),
    )
  })

  it('自拟大方只重合两三味时标成药对参照，不硬说成底方', () => {
    const matches = rankSimilarFormulas(
      parsePrescription(
        '桔梗 9g\n甘草 6g\n射干 6g\n郁金 6g\n茯苓 9g\n防风 9g\n地龙 6g\n僵蚕 6g\n蒺藜 9g\n柴胡 6g\n白芍 9g\n槟榔 9g\n厚朴 9g',
      ),
    )
    expect(matches.length).toBeGreaterThan(0)
    expect(matches[0].isWeak).toBe(true)
  })

  it('没有两味以上重合时不硬凑成方', () => {
    expect(rankSimilarFormulas([])).toEqual([])
  })
})
