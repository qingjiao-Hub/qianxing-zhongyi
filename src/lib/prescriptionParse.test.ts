import { describe, expect, it } from 'vitest'
import {
  formatPrescriptionHerb,
  mergePrescriptionHerbs,
  parsePrescription,
} from './prescriptionParse'

describe('跟师方拆药', () => {
  it('每味一行，克数', () => {
    const herbs = parsePrescription('桂枝 9g\n白芍 9g\n甘草 6g')
    expect(herbs.map((herb) => herb.name)).toEqual(['桂枝', '芍药', '甘草'])
    expect(herbs.map((herb) => herb.amount)).toEqual([9, 9, 6])
    expect(herbs.every((herb) => herb.unit === '克')).toBe(true)
    expect(herbs.every((herb) => herb.ancient === false)).toBe(true)
  })

  it('古法量：两、枚', () => {
    const herbs = parsePrescription('桂枝三两、芍药三两、甘草二两、生姜三两、大枣十二枚')
    expect(herbs.map((herb) => herb.name)).toEqual([
      '桂枝',
      '芍药',
      '甘草',
      '生姜',
      '大枣',
    ])
    expect(herbs.map((herb) => herb.amount)).toEqual([3, 3, 2, 3, 12])
    expect(herbs.map((herb) => herb.unit)).toEqual(['两', '两', '两', '两', '枚'])
    expect(herbs[4].ancient).toBe(true)
  })

  it('无分隔粘贴也能拆开', () => {
    const herbs = parsePrescription('桂枝9g白芍9g甘草6g')
    expect(herbs.map((herb) => herb.name)).toEqual(['桂枝', '芍药', '甘草'])
    expect(herbs.map((herb) => herb.amount)).toEqual([9, 9, 6])
  })

  it('编号列表与句点分隔也能拆开', () => {
    expect(parsePrescription('1. 桂枝 9g 2. 白芍 9g').map((herb) => herb.name)).toEqual([
      '桂枝',
      '芍药',
    ])
    expect(parsePrescription('桂枝9g.白芍9g').map((herb) => herb.name)).toEqual([
      '桂枝',
      '芍药',
    ])
  })

  it('括号里的剂量展开，修治词丢掉', () => {
    const herbs = parsePrescription('附子（先煎）9g，大枣（十二枚），甘草（炙）6g')
    expect(herbs.map((herb) => herb.name)).toEqual(['附子', '大枣', '甘草'])
    expect(herbs.map((herb) => herb.amount)).toEqual([9, 12, 6])
  })

  it('三七、五味子这类药名不被当成剂量', () => {
    const herbs = parsePrescription('三七 6g、五味子 3g')
    expect(herbs.map((herb) => herb.name)).toEqual(['三七', '五味子'])
    expect(herbs.map((herb) => herb.amount)).toEqual([6, 3])
  })

  it('同名药同单位合并且剂量相加', () => {
    const merged = mergePrescriptionHerbs(parsePrescription('桂枝 9g\n桂枝 6g'))
    expect(merged).toHaveLength(1)
    expect(merged[0].amount).toBe(15)
  })

  it('残句不猜剂量，保留原药名', () => {
    const herbs = parsePrescription('石膏如鸡子大')
    expect(herbs).toHaveLength(1)
    expect(herbs[0].amount).toBeNull()
    expect(herbs[0].name).toBe('石膏如鸡子大')
  })

  it('空文本与修治残词不产生药味', () => {
    expect(parsePrescription('')).toEqual([])
    expect(parsePrescription('炙、炒')).toEqual([])
  })

  it('展示格式带剂量', () => {
    const [herb] = parsePrescription('桂枝 9g')
    expect(formatPrescriptionHerb(herb)).toBe('桂枝 9克')
  })
})
