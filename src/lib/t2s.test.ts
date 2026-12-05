import { describe, expect, it } from 'vitest'
import { TRADITIONAL_CHAR_COUNT, toSimplified } from './t2s'

describe('繁简查询归一', () => {
  it('桂枝湯转为桂枝汤', () => {
    expect(toSimplified('桂枝湯')).toBe('桂枝汤')
  })

  it('傷寒論转为伤寒论', () => {
    expect(toSimplified('傷寒論')).toBe('伤寒论')
  })

  it('常见医学术语归一', () => {
    expect(toSimplified('傷寒論證醫藥氣陰陽虛實熱發頭體當歸參麥門冬黃連瀉嘔脈證')).toBe(
      '伤寒论证医药气阴阳虚实热发头体当归参麦门冬黄连泻呕脉证',
    )
  })

  it('简体输入不变', () => {
    expect(toSimplified('桂枝汤')).toBe('桂枝汤')
    expect(toSimplified('伤寒论')).toBe('伤寒论')
  })

  it('映射规模足够覆盖高频字', () => {
    expect(TRADITIONAL_CHAR_COUNT).toBeGreaterThan(300)
  })
})
