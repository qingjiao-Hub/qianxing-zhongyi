import { describe, expect, it } from 'vitest'
import { orderForDirection, parseReciteDirection, takeSessionWindow } from './sessionOrder'

const ids = Array.from({ length: 398 }, (_, index) => `sh-${String(index + 1).padStart(3, '0')}`)

describe('背诵方向与队列窗口', () => {
  it('解析 order 参数，默认正序', () => {
    expect(parseReciteDirection('desc')).toBe('desc')
    expect(parseReciteDirection('asc')).toBe('asc')
    expect(parseReciteDirection(null)).toBe('asc')
    expect(parseReciteDirection('weird')).toBe('asc')
  })

  it('正序从起始条号往后取', () => {
    expect(takeSessionWindow(ids, 99, 10, 'asc')).toEqual(
      Array.from({ length: 10 }, (_, index) => `sh-${String(99 + index).padStart(3, '0')}`),
    )
  })

  it('倒序从起始条号往前取，例如 99 → 90', () => {
    expect(takeSessionWindow(ids, 99, 10, 'desc')).toEqual(
      Array.from({ length: 10 }, (_, index) => `sh-${String(99 - index).padStart(3, '0')}`),
    )
  })

  it('倒序到第 1 条截断，数量够时 99 → 1 全取', () => {
    expect(takeSessionWindow(ids, 99, 999, 'desc')).toEqual(
      Array.from({ length: 99 }, (_, index) => `sh-${String(99 - index).padStart(3, '0')}`),
    )
    expect(takeSessionWindow(ids, 3, 10, 'desc')).toEqual(['sh-003', 'sh-002', 'sh-001'])
  })

  it('倒序也按总条数兜底起始条号', () => {
    expect(takeSessionWindow(ids, 400, 2, 'desc')).toEqual(['sh-001'])
  })

  it('orderForDirection 只反转已有队列，正序原样返回', () => {
    expect(orderForDirection(['a', 'b', 'c'], 'asc')).toEqual(['a', 'b', 'c'])
    expect(orderForDirection(['a', 'b', 'c'], 'desc')).toEqual(['c', 'b', 'a'])
  })
})
