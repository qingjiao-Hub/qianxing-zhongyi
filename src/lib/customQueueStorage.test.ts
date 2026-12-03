import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearCustomQueue,
  loadCustomQueue,
  saveCustomQueue,
} from './customQueueStorage'

const memory = new Map<string, string>()
const storage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => memory.set(key, value),
  removeItem: (key: string) => memory.delete(key),
}

beforeEach(() => {
  memory.clear()
  vi.stubGlobal('window', { localStorage: storage })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('自选背诵进度', () => {
  it('保存和恢复跨篇章队列', () => {
    saveCustomQueue({
      bookId: 'shanghan',
      itemIds: ['sh-001', 'sh-101'],
      index: 1,
    })
    expect(loadCustomQueue('shanghan')).toEqual({
      bookId: 'shanghan',
      itemIds: ['sh-001', 'sh-101'],
      index: 1,
    })
  })

  it('每本书独立保存', () => {
    saveCustomQueue({ bookId: 'shanghan', itemIds: ['sh-001'], index: 0 })
    expect(loadCustomQueue('jingui')).toBeNull()
  })

  it('清空后读取为空', () => {
    saveCustomQueue({ bookId: 'shanghan', itemIds: ['sh-001'], index: 0 })
    clearCustomQueue('shanghan')
    expect(loadCustomQueue('shanghan')).toBeNull()
  })
})
