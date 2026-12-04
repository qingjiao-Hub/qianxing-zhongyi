import { afterEach, describe, expect, it, vi } from 'vitest'
import { LEGACY_RECORDING_CLEANUP_KEY, cleanupLegacyRecordings } from './recordings'

class MemoryStorage {
  private readonly values = new Map<string, string>()

  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }
}

function fakeIndexedDb(exists: boolean) {
  const deleted: string[] = []
  const factory = {
    databases: async () => (exists ? [{ name: 'shanghan-recitation' }] : []),
    deleteDatabase: (name: string) => {
      deleted.push(name)
      const request = {
        onsuccess: null as null | (() => void),
        onerror: null as null | (() => void),
        onblocked: null as null | (() => void),
      }
      queueMicrotask(() => request.onsuccess?.())
      return request
    },
  }
  return { factory, deleted }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('旧录音库清理', () => {
  it('旧库存在时整体清理一次，并写入标记', async () => {
    const storage = new MemoryStorage()
    const { factory, deleted } = fakeIndexedDb(true)
    vi.stubGlobal('indexedDB', factory)
    await expect(cleanupLegacyRecordings(storage)).resolves.toBe(true)
    expect(deleted).toEqual(['shanghan-recitation'])
    expect(storage.getItem(LEGACY_RECORDING_CLEANUP_KEY)).toBe('1')
    await expect(cleanupLegacyRecordings(storage)).resolves.toBe(false)
    expect(deleted).toHaveLength(1)
  })

  it('没有旧库时不写清理标记', async () => {
    const storage = new MemoryStorage()
    const { factory, deleted } = fakeIndexedDb(false)
    vi.stubGlobal('indexedDB', factory)
    await expect(cleanupLegacyRecordings(storage)).resolves.toBe(false)
    expect(deleted).toHaveLength(0)
    expect(storage.getItem(LEGACY_RECORDING_CLEANUP_KEY)).toBeNull()
  })
})
