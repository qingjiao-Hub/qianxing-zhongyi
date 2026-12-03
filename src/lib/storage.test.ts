import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProgressState } from '../types'
import {
  PROGRESS_BACKUP_KEY,
  PROGRESS_STORAGE_KEY,
  clearProgress,
  createDefaultProgress,
  loadProgress,
  normalizeSessionSize,
  saveProgress,
} from './storage'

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

function sampleProgress(): ProgressState {
  const progress = createDefaultProgress()
  progress.items['sh-001'] = {
    itemId: 'sh-001',
    mastery: 'familiar',
    stage: 0,
    nextReviewAt: '2026-12-02',
    lastReviewedAt: '2026-12-01T08:00:00.000Z',
    reviewCount: 1,
  }
  progress.daily['2026-12-01'] = { reviewed: 0, newLearned: 1 }
  return progress
}

beforeEach(() => {
  memory.clear()
  vi.stubGlobal('window', { localStorage: storage })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('学习进度持久化', () => {
  it('写入后能重新读取，并同时写入备份键', () => {
    const progress = sampleProgress()
    expect(saveProgress(progress)).toBe(true)
    expect(memory.has(PROGRESS_STORAGE_KEY)).toBe(true)
    expect(memory.has(PROGRESS_BACKUP_KEY)).toBe(true)
    expect(loadProgress().items['sh-001']?.mastery).toBe('familiar')
    expect(loadProgress().daily['2026-12-01']?.newLearned).toBe(1)
  })

  it('主键损坏时从备份恢复', () => {
    saveProgress(sampleProgress())
    memory.set(PROGRESS_STORAGE_KEY, '{broken-json')
    const loaded = loadProgress()
    expect(loaded.items['sh-001']?.mastery).toBe('familiar')
    expect(memory.get(PROGRESS_STORAGE_KEY)).toContain('sh-001')
  })

  it('主键被清空时从备份恢复', () => {
    saveProgress(sampleProgress())
    memory.delete(PROGRESS_STORAGE_KEY)
    expect(loadProgress().items['sh-001']?.mastery).toBe('familiar')
  })

  it('主动清除进度时同时删除主键和备份', () => {
    saveProgress(sampleProgress())
    clearProgress()
    expect(memory.has(PROGRESS_STORAGE_KEY)).toBe(false)
    expect(memory.has(PROGRESS_BACKUP_KEY)).toBe(false)
    expect(loadProgress().items).toEqual({})
  })

  it('不同书籍使用不同 key，清除一本不影响另一本', () => {
    const shanghan = sampleProgress()
    const jingui = createDefaultProgress()
    jingui.items['jg-001'] = {
      itemId: 'jg-001',
      mastery: 'fuzzy',
      stage: 1,
      nextReviewAt: '2026-12-05',
      lastReviewedAt: '2026-12-02T08:00:00.000Z',
      reviewCount: 2,
    }

    saveProgress(shanghan, 'shanghan')
    saveProgress(jingui, 'jingui')
    expect(loadProgress('shanghan').items['sh-001']?.mastery).toBe('familiar')
    expect(loadProgress('jingui').items['jg-001']?.mastery).toBe('fuzzy')
    expect(loadProgress('shanghan').items['jg-001']).toBeUndefined()

    clearProgress('jingui')
    expect(loadProgress('jingui').items).toEqual({})
    expect(loadProgress('shanghan').items['sh-001']?.mastery).toBe('familiar')
  })

  it('支持任意正整数每日数量并持久化', () => {
    const progress = sampleProgress()
    progress.settings.sessionSize = 37
    saveProgress(progress)
    expect(loadProgress().settings.sessionSize).toBe(37)
    expect(normalizeSessionSize(0)).toBe(10)
    expect(normalizeSessionSize(1200)).toBe(999)
    expect(normalizeSessionSize('24')).toBe(24)
  })
})
