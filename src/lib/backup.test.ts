import { describe, expect, it } from 'vitest'
import {
  LAST_BACKUP_KEY,
  backupAgeDays,
  backupFileName,
  collectBackupData,
  exportBackup,
  getLastBackupAt,
  importBackup,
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

describe('私有站进度备份', () => {
  it('原样导出所有 shanghan.* 键', () => {
    const storage = new MemoryStorage()
    storage.setItem('shanghan.progress.v1', '{"version":1}')
    storage.setItem('shanghan.motto.v1', '"坚持"')
    storage.setItem('other.key', 'ignore')
    const payload = collectBackupData(storage)
    expect(payload).toMatchObject({ app: 'shanghan-recitation', schemaVersion: 1 })
    expect(Object.keys(payload.data)).toEqual(['shanghan.progress.v1', 'shanghan.motto.v1'])
    expect(payload.data['shanghan.progress.v1']).toBe('{"version":1}')
  })

  it('导入完整还原，且只写入本站键', () => {
    const source = new MemoryStorage()
    source.setItem('shanghan.progress.v1', '{"version":1}')
    source.setItem('shanghan.noteOverrides.v1', '{"sh-001":"提示"}')
    const parsed = parseBackup(JSON.stringify(collectBackupData(source)))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    const target = new MemoryStorage()
    expect(importBackup(parsed.value, target)).toBe(2)
    expect(target.getItem('shanghan.progress.v1')).toBe('{"version":1}')
    expect(target.getItem('shanghan.noteOverrides.v1')).toBe('{"sh-001":"提示"}')
  })

  it('非法文件与 schemaVersion 不符都会被拒绝', () => {
    expect(parseBackup('not-json').ok).toBe(false)
    expect(parseBackup('{}').ok).toBe(false)
    expect(
      parseBackup(
        JSON.stringify({
          app: 'shanghan-recitation',
          schemaVersion: 2,
          exportedAt: new Date().toISOString(),
          data: { 'shanghan.progress.v1': '{}' },
        }),
      ).ok,
    ).toBe(false)
  })

  it('导出文件名和上次备份时间', () => {
    expect(backupFileName(new Date(2026, 11, 4))).toBe('伤寒论进度-2026-12-04.json')
    const storage = new MemoryStorage()
    expect(getLastBackupAt(storage)).toBeNull()
    const old = new Date('2026-11-01T00:00:00.000Z')
    expect(backupAgeDays(old.toISOString(), new Date('2026-11-20T00:00:00.000Z'))).toBe(19)
  })

  it('导出动作写入上次备份时间', () => {
    const storage = new MemoryStorage()
    const originalDocument = globalThis.document
    const originalCreate = URL.createObjectURL
    const originalRevoke = URL.revokeObjectURL
    const anchor = { href: '', download: '', click: () => {}, remove: () => {} }
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: { createElement: () => anchor, body: { appendChild: () => {} } },
    })
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: () => 'blob:test' })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => {} })
    try {
      exportBackup(storage)
      expect(storage.getItem(LAST_BACKUP_KEY)).toEqual(expect.any(String))
      expect(anchor.download).toBe(backupFileName())
    } finally {
      Object.defineProperty(globalThis, 'document', { configurable: true, value: originalDocument })
      Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: originalCreate })
      Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: originalRevoke })
    }
  })
})
