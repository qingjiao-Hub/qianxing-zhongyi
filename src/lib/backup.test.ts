import { describe, expect, it } from 'vitest'
import {
  BACKUP_APP,
  STORAGE_NOTICE_KEY,
  collectBackupData,
  hasSeenStorageNotice,
  importBackup,
  markStorageNoticeSeen,
  parseBackup,
} from './backup'

class MemoryStorage {
  private readonly values = new Map<string, string>()

  get length(): number {
    return this.values.size
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }
}

describe('进度备份', () => {
  it('只导出 shanghan. 前缀且保留原始字符串', () => {
    const storage = new MemoryStorage()
    storage.setItem('shanghan.progress.v1', '{"version":1}')
    storage.setItem('shanghan.motto.v1', '"坚持"')
    storage.setItem('other.key', 'ignore')
    const payload = collectBackupData(storage)
    expect(payload.app).toBe(BACKUP_APP)
    expect(Object.keys(payload.data)).toEqual(['shanghan.progress.v1', 'shanghan.motto.v1'])
    expect(payload.data['shanghan.progress.v1']).toBe('{"version":1}')
  })

  it('导出格式可被重新解析并逐键写回', () => {
    const source = new MemoryStorage()
    source.setItem('shanghan.progress.v1', '{"version":1}')
    const payload = collectBackupData(source)
    const parsed = parseBackup(JSON.stringify(payload))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    const target = new MemoryStorage()
    expect(importBackup(parsed.value, target)).toBe(1)
    expect(target.getItem('shanghan.progress.v1')).toBe('{"version":1}')
  })

  it('拒绝非本站格式和非法条目', () => {
    expect(parseBackup('{}').ok).toBe(false)
    expect(parseBackup('not-json').ok).toBe(false)
    expect(
      parseBackup(
        JSON.stringify({ app: BACKUP_APP, exportedAt: 'now', data: { 'wrong.key': 'x' } }),
      ).ok,
    ).toBe(false)
  })

  it('公告标记只写一次并可读取', () => {
    const storage = new MemoryStorage()
    expect(hasSeenStorageNotice(storage)).toBe(false)
    markStorageNoticeSeen(storage)
    expect(storage.getItem(STORAGE_NOTICE_KEY)).toBe('1')
    expect(hasSeenStorageNotice(storage)).toBe(true)
  })
})
