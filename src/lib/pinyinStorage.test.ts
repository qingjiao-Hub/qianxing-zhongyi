import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  PINYIN_DICTIONARY_KEY,
  loadPinyinEntries,
  normalizeReadings,
  savePinyinEntries,
} from './pinyinStorage'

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

describe('自建读音词典持久化', () => {
  it('保存后能重新读取，并规范化多读音', () => {
    savePinyinEntries([
      { term: '几几', readings: normalizeReadings('shū shū/jǐ jǐ'), updatedAt: '2026-12-02' },
    ])
    expect(memory.has(PINYIN_DICTIONARY_KEY)).toBe(true)
    expect(loadPinyinEntries()).toEqual([
      { term: '几几', readings: 'shū shū / jǐ jǐ', updatedAt: '2026-12-02' },
    ])
  })

  it('忽略损坏或缺少字段的旧数据', () => {
    memory.set(PINYIN_DICTIONARY_KEY, '{bad-json')
    expect(loadPinyinEntries()).toEqual([])
    memory.set(PINYIN_DICTIONARY_KEY, '[{"term":"","readings":"x"}]')
    expect(loadPinyinEntries()).toEqual([])
  })
})
