import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  FIRST_USE_STORAGE_KEY,
  MOTTO_STORAGE_KEY,
  canChangeMotto,
  loadMotto,
  saveMottoToStorage,
} from './mottoStorage'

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

describe('座右铭存储与 3 天锁定', () => {
  it('保存后能重新读取', () => {
    saveMottoToStorage({
      text: '博极医源，精勤不倦',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    })
    expect(loadMotto()?.text).toBe('博极医源，精勤不倦')
    expect(memory.get(MOTTO_STORAGE_KEY)).toContain('博极医源')
  })

  it('首次没有座右铭时可以直接设置', () => {
    expect(canChangeMotto(null, '2026-12-01T00:00:00.000Z', 0)).toBe(true)
  })

  it('未满 3 天且没有连续打卡时不能修改', () => {
    const motto = {
      text: '坚持',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    }
    expect(canChangeMotto(motto, '2026-12-01T00:00:00.000Z', 2, new Date('2026-12-03T12:00:00'))).toBe(
      false,
    )
  })

  it('连续打卡 3 天后可以修改', () => {
    const motto = {
      text: '坚持',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    }
    expect(canChangeMotto(motto, '2026-12-01T00:00:00.000Z', 3, new Date('2026-12-01T12:00:00'))).toBe(
      true,
    )
  })

  it('首次使用满 3 个自然日后可以修改', () => {
    const motto = {
      text: '坚持',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    }
    expect(canChangeMotto(motto, '2026-12-01T00:00:00.000Z', 0, new Date('2026-12-04T00:00:01'))).toBe(
      true,
    )
    expect(memory.has(FIRST_USE_STORAGE_KEY)).toBe(false)
  })
})
