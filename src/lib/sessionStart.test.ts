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
    expect(loadStartPreference('shanghan')).toEqual({
      mode: 'default',
      number: 1,
      direction: 'asc',
    })
  })

  it('自定义条号按 sessionStorage 保存和读取', () => {
    saveStartPreference('shanghan', { mode: 'custom', number: 100, direction: 'asc' })
    expect(loadStartPreference('shanghan')).toEqual({
      mode: 'custom',
      number: 100,
      direction: 'asc',
    })
    saveStartPreference('shanghan', { mode: 'default', number: 1, direction: 'asc' })
    expect(loadStartPreference('shanghan')).toEqual({
      mode: 'default',
      number: 1,
      direction: 'asc',
    })
  })

  it('倒序方向随起始条号一起保存，默认进度也可保留倒序', () => {
    saveStartPreference('shanghan', { mode: 'custom', number: 99, direction: 'desc' })
    expect(loadStartPreference('shanghan')).toEqual({
      mode: 'custom',
      number: 99,
      direction: 'desc',
    })
    saveStartPreference('shanghan', { mode: 'default', number: 1, direction: 'desc' })
    expect(loadStartPreference('shanghan')).toEqual({
      mode: 'default',
      number: 1,
      direction: 'desc',
    })
  })

  it('旧版只存 mode/number 的记录仍按正序读取', () => {
    memory.set('shanghan.startPreference.v1.shanghan', JSON.stringify({ mode: 'custom', number: 88 }))
    expect(loadStartPreference('shanghan')).toEqual({
      mode: 'custom',
      number: 88,
      direction: 'asc',
    })
  })

  it('超出总条数时回到第 1 条', () => {
    expect(normalizeStartNumber(400, 398)).toBe(1)
    expect(normalizeStartNumber(398, 398)).toBe(398)
    expect(normalizeStartNumber(0, 398)).toBe(1)
    expect(normalizeStartNumber('100', 398)).toBe(100)
  })
})
