import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  loadStartPreference,
  normalizeStartNumber,
  saveStartPreference,
} from './sessionStart'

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

describe('起始条号偏好', () => {
  it('默认从默认进度开始', () => {
    expect(loadStartPreference('shanghan')).toEqual({ mode: 'default', number: 1 })
  })

  it('自定义条号按 sessionStorage 保存和读取', () => {
    saveStartPreference('shanghan', { mode: 'custom', number: 100 })
    expect(loadStartPreference('shanghan')).toEqual({ mode: 'custom', number: 100 })
    saveStartPreference('shanghan', { mode: 'default', number: 1 })
    expect(loadStartPreference('shanghan')).toEqual({ mode: 'default', number: 1 })
  })

  it('超出总条数时回到第 1 条', () => {
    expect(normalizeStartNumber(400, 398)).toBe(1)
    expect(normalizeStartNumber(398, 398)).toBe(398)
    expect(normalizeStartNumber(0, 398)).toBe(1)
    expect(normalizeStartNumber('100', 398)).toBe(100)
  })
})
