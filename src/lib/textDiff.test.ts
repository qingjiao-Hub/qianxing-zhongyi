import { describe, expect, it } from 'vitest'
import { compareText } from './textDiff'

describe('打字默写比对', () => {
  it('完全一致时全部匹配', () => {
    const result = compareText('太阳病，脉浮。', '太阳病，脉浮。')
    expect(result.correct).toBe(5)
    expect(result.wrong).toBe(0)
    expect(result.missing).toBe(0)
    expect(result.extra).toBe(0)
    expect(result.accuracy).toBe(100)
  })

  it('写错的字标红', () => {
    const result = compareText('太阳病', '太阴病')
    const wrong = result.original.filter((item) => item.mark === 'wrong')
    expect(wrong.map((item) => item.char)).toEqual(['阳'])
    expect(result.wrong).toBe(1)
    expect(result.correct).toBe(2)
  })

  it('漏掉的字标为 missing', () => {
    const result = compareText('太阳病', '太阳')
    expect(result.original.find((item) => item.char === '病')?.mark).toBe('missing')
    expect(result.missing).toBe(1)
    expect(result.typed.some((item) => item.mark === 'missing')).toBe(false)
  })

  it('多写的字标为 extra', () => {
    const result = compareText('太阳', '太阳病')
    expect(result.typed.find((item) => item.char === '病')?.mark).toBe('extra')
    expect(result.extra).toBe(1)
  })

  it('标点和空格不参与差异计算', () => {
    const result = compareText('太阳病，脉浮。', '太阳病脉浮')
    expect(result.wrong).toBe(0)
    expect(result.missing).toBe(0)
    expect(result.extra).toBe(0)
    expect(result.accuracy).toBe(100)
  })
})
