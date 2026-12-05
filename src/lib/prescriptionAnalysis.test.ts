import { describe, expect, it } from 'vitest'
import { analyzePrescriptionLocal, resolveHerbEntry } from './prescriptionAnalysis'

describe('跟师方药名解析', () => {
  it('炮制名归到库内本名', () => {
    expect(resolveHerbEntry('姜厚朴')?.name).toBe('厚朴')
    expect(resolveHerbEntry('炒僵蚕')?.name).toBe('白僵蚕')
    expect(resolveHerbEntry('醋北柴胡')?.name).toBe('柴胡')
    expect(resolveHerbEntry('炒蒺藜')?.name).toBe('蒺藜')
    expect(resolveHerbEntry('蜜炙杷叶')?.name).toBe('枇杷')
    expect(resolveHerbEntry('地龙')?.name).toBe('蚯蚓')
    expect(resolveHerbEntry('甘草片')?.name).toBe('甘草')
  })

  it('本身是药名的「生姜」不会被剥成「姜」', () => {
    expect(resolveHerbEntry('生姜')?.name).toBe('生姜')
  })

  it('确认不在库里的药保持未收录', () => {
    expect(resolveHerbEntry('假药甲乙')).toBeNull()
  })

  it('小通草只作通草检索归并，页面会标注基原不同', () => {
    expect(resolveHerbEntry('小通草')?.name).toBe('通草')
  })
})

describe('跟师方本地分析', () => {
  it('拆药、药条、主治、近似方一次汇总', () => {
    const analysis = analyzePrescriptionLocal(
      '桂枝 9g\n白芍 9g\n甘草 6g\n生姜 9g\n大枣 12枚',
    )
    expect(analysis.herbCount).toBe(5)
    expect(analysis.uniqueHerbCount).toBe(5)
    expect(analysis.knownCount).toBe(5)
    expect(analysis.unknownNames).toEqual([])

    const guizhi = analysis.herbDetails[0]
    expect(guizhi.found).toBe(true)
    expect(guizhi.entryName).toBe('桂枝')
    expect(guizhi.shennong?.bookName).toBe('神农本草经')
    expect(guizhi.shennong?.href).toContain('/classics/')
    expect(guizhi.indications.length).toBeGreaterThan(0)
    expect(guizhi.formulaNames).toContain('桂枝汤')

    expect(analysis.primary?.formula.name).toBe('桂枝汤')
    expect(analysis.added).toEqual([])
    expect(analysis.omitted).toEqual([])
  })

  it('白芍归一为芍药后仍能命中芍药药条', () => {
    const analysis = analyzePrescriptionLocal('白芍 9g')
    const baishao = analysis.herbDetails[0]
    expect(baishao.herb.name).toBe('芍药')
    expect(baishao.found).toBe(true)
    expect(baishao.shennong).not.toBeNull()
  })

  it('未收录药名单独列出，不影响其他药', () => {
    const analysis = analyzePrescriptionLocal('桂枝 9g、假药甲乙 3g')
    expect(analysis.knownCount).toBe(1)
    expect(analysis.unknownNames).toEqual(['假药甲乙'])
    expect(analysis.herbDetails[1].found).toBe(false)
    expect(analysis.herbDetails[1].indications).toEqual([])
  })

  it('上焦宣痹汤加减：炮制名、淡豆豉、小通草归并后能认作底方', () => {
    const analysis = analyzePrescriptionLocal(
      [
        '射干 6g',
        '郁金 6g',
        '蜜炙枇杷叶 9g',
        '淡豆豉 6g',
        '小通草 4g',
        '姜厚朴 9g',
        '茯苓 9g',
        '玄参 6g',
        '桔梗 9g',
        '甘草 6g',
        '槟榔 9g',
        '防风 9g',
        '炒僵蚕 6g',
        '地龙 6g',
        '醋北柴胡 10g',
        '白芍 9g',
        '炒蒺藜 9g',
      ].join('\n'),
    )
    expect(analysis.primary?.formula.name).toBe('上焦宣痹汤')
    expect(analysis.primary?.coverage).toBe(1)
    expect(analysis.matches[0].isWeak).toBe(false)
    const xiaotongcao = analysis.herbDetails.find((detail) => detail.herb.raw.startsWith('小通草'))
    expect(xiaotongcao?.entryName).toBe('通草')
    expect(xiaotongcao?.note).toContain('基原不同')
    const douchi = analysis.herbDetails.find((detail) => detail.herb.raw.startsWith('淡豆豉'))
    expect(douchi?.entryName).toBe('香豉')
  })
})
