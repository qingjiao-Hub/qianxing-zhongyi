import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearChallengeSession,
  loadChallengeSession,
  saveChallengeSession,
} from './challengeStorage'

const memory = new Map<string, string>()
const storage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => memory.set(key, value),
  removeItem: (key: string) => memory.delete(key),
}

beforeEach(() => {
  memory.clear()
  vi.stubGlobal('window', { sessionStorage: storage })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('默写挑战临时队列', () => {
  it('保存并读取多个提示，允许空数组', () => {
    saveChallengeSession({
      bookId: 'shanghan',
      itemIds: ['sh-001', 'sh-002'],
      order: 'original',
      hints: ['number', 'first', 'note'],
    })
    expect(loadChallengeSession()).toEqual({
      bookId: 'shanghan',
      itemIds: ['sh-001', 'sh-002'],
      order: 'original',
      hints: ['number', 'first', 'note'],
    })

    saveChallengeSession({
      bookId: 'shanghan',
      itemIds: ['sh-001'],
      order: 'random',
      hints: [],
    })
    expect(loadChallengeSession()?.hints).toEqual([])
  })

  it('兼容旧版单选 hint 数据', () => {
    memory.set(
      'shanghan.challenge.v1',
      JSON.stringify({
        bookId: 'shanghan',
        itemIds: ['sh-001'],
        order: 'original',
        hint: 'first',
      }),
    )
    expect(loadChallengeSession()?.hints).toEqual(['first'])
  })

  it('损坏数据返回 null', () => {
    memory.set('shanghan.challenge.v1', '{bad')
    expect(loadChallengeSession()).toBeNull()
  })

  it('清除后为空', () => {
    saveChallengeSession({
      bookId: 'shanghan',
      itemIds: ['sh-001'],
      order: 'random',
      hints: ['note'],
    })
    clearChallengeSession()
    expect(loadChallengeSession()).toBeNull()
  })
})
