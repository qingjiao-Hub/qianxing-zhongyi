import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  NOTE_MAX_LENGTH,
  NOTE_OVERRIDES_KEY,
  clearNoteOverride,
  getNoteOverride,
  loadNoteOverrides,
  sanitizeNote,
  saveNoteOverride,
} from './noteStorage'

const memory = new Map<string, string>()

const storage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memory.set(key, value)
  },
  removeItem: (key: string) => {
    memory.delete(key)
  },
}

beforeEach(() => {
  memory.clear()
  vi.stubGlobal('window', { localStorage: storage })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('学习提示自定义', () => {
  it('保存后能重新读取', () => {
    saveNoteOverride({}, 'sh-012', '桂枝汤证主条')
    expect(loadNoteOverrides()['sh-012']).toBe('桂枝汤证主条')
  })

  it('同一张表里可以存多条，互不影响', () => {
    let overrides = saveNoteOverride({}, 'sh-012', '甲')
    overrides = saveNoteOverride(overrides, 'sh-398', '乙')
    expect(loadNoteOverrides()).toEqual({ 'sh-012': '甲', 'sh-398': '乙' })
    expect(getNoteOverride(overrides, 'sh-398')).toBe('乙')
  })

  it('保存空白等于清除覆盖', () => {
    const overrides = saveNoteOverride({}, 'sh-012', '甲')
    const cleared = saveNoteOverride(overrides, 'sh-012', '   ')
    expect(cleared).toEqual({})
    expect(loadNoteOverrides()).toEqual({})
  })

  it('恢复内建提要会删掉覆盖项', () => {
    const overrides = saveNoteOverride({}, 'sh-012', '甲')
    expect(clearNoteOverride(overrides, 'sh-012')).toEqual({})
    expect(getNoteOverride(loadNoteOverrides(), 'sh-012')).toBeUndefined()
  })

  it('超长文本被截断到上限，尾部空白被去掉', () => {
    const long = '提'.repeat(NOTE_MAX_LENGTH + 50)
    expect(sanitizeNote(long).length).toBe(NOTE_MAX_LENGTH)
    expect(sanitizeNote('太阳病提纲   ')).toBe('太阳病提纲')
  })

  it('本地存储内容损坏时回退为空表', () => {
    memory.set(NOTE_OVERRIDES_KEY, '{broken')
    expect(loadNoteOverrides()).toEqual({})
  })

  it('非字符串或空值的条目被忽略', () => {
    memory.set(
      NOTE_OVERRIDES_KEY,
      JSON.stringify({ 'sh-001': '有效', 'sh-002': 123, 'sh-003': '   ', 'sh-004': { a: 1 } }),
    )
    expect(loadNoteOverrides()).toEqual({ 'sh-001': '有效' })
  })

  it('清空所有覆盖后不再写入空对象', () => {
    const overrides = saveNoteOverride({}, 'sh-001', '甲')
    clearNoteOverride(overrides, 'sh-001')
    expect(memory.has(NOTE_OVERRIDES_KEY)).toBe(false)
  })
})
