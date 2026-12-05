import { describe, expect, it } from 'vitest'
import { hitStarts, paragraphHitAnchor, parseParagraphParam } from './sectionAnchor'

const hits = [[{ index: 0, length: 2 }], [], [{ index: 1, length: 2 }, { index: 8, length: 2 }]]

describe('原典篇内定位', () => {
  it('按段统计命中起点', () => {
    expect(hitStarts(hits)).toEqual([0, 1, 1])
  })

  it('?p= 指向该段第一处命中', () => {
    expect(paragraphHitAnchor(hits, 0)).toEqual({ start: 0, count: 1 })
    expect(paragraphHitAnchor(hits, 1)).toEqual({ start: 1, count: 0 })
    expect(paragraphHitAnchor(hits, 2)).toEqual({ start: 1, count: 2 })
  })

  it('越界或非法值不给出锚点', () => {
    expect(paragraphHitAnchor(hits, 3)).toBeNull()
    expect(paragraphHitAnchor(hits, -1)).toBeNull()
    expect(paragraphHitAnchor(hits, 1.5)).toBeNull()
  })

  it('解析 ?p=', () => {
    expect(parseParagraphParam('12')).toBe(12)
    expect(parseParagraphParam('0')).toBe(0)
    expect(parseParagraphParam(null)).toBe(-1)
    expect(parseParagraphParam('')).toBe(-1)
    expect(parseParagraphParam('abc')).toBe(-1)
    expect(parseParagraphParam('-3')).toBe(-1)
    expect(parseParagraphParam('2.5')).toBe(-1)
  })
})
