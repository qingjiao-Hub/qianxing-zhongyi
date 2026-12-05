import { describe, expect, it } from 'vitest'
import { findClaimMatch, limitToReveal } from './claimJump'

const claims = [{ target: '恶风' }, { target: '发热' }, { target: '身热' }, { target: '潮热' }]

describe('从搜索跳进详情页的主治定位', () => {
  it('命中第一条包含关键词的主治', () => {
    expect(findClaimMatch(claims, '发热')).toEqual({ index: 1, target: '发热' })
    expect(findClaimMatch(claims, '潮热')).toEqual({ index: 3, target: '潮热' })
    expect(findClaimMatch(claims, '咳')).toEqual({ index: -1, target: '' })
  })

  it('完全相同优先，其次以关键词开头，最后才是包含', () => {
    const mixed = [
      { target: '无汁发热' },
      { target: '发热而渴' },
      { target: '发热' },
      { target: '身热' },
    ]
    expect(findClaimMatch(mixed, '发热')).toEqual({ index: 2, target: '发热' })
    expect(findClaimMatch(mixed, '发热而渴')).toEqual({ index: 1, target: '发热而渴' })
    expect(findClaimMatch(mixed, '热')).toEqual({ index: 0, target: '无汁发热' })
  })

  it('没有关键词或没命中时返回 -1', () => {
    expect(findClaimMatch(claims, '')).toEqual({ index: -1, target: '' })
    expect(findClaimMatch(claims, '   ')).toEqual({ index: -1, target: '' })
    expect(findClaimMatch(claims, '咳嗽')).toEqual({ index: -1, target: '' })
    expect(findClaimMatch([], '发热')).toEqual({ index: -1, target: '' })
  })

  it('命中项在首批之外时，展开到整页边界', () => {
    expect(limitToReveal(-1, 30, 30)).toBe(30)
    expect(limitToReveal(0, 30, 30)).toBe(30)
    expect(limitToReveal(29, 30, 30)).toBe(30)
    expect(limitToReveal(30, 30, 30)).toBe(60)
    expect(limitToReveal(65, 30, 30)).toBe(90)
    expect(limitToReveal(12, 25, 25)).toBe(25)
    expect(limitToReveal(26, 25, 25)).toBe(50)
  })
})
