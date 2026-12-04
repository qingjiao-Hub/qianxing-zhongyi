export const BACKUP_APP = 'shanghan-recitation'
export const BACKUP_PREFIX = 'shanghan.'
export const STORAGE_NOTICE_KEY = 'shanghan.publicStorageNotice.v1'

export interface BackupPayload {
  app: typeof BACKUP_APP
  exportedAt: string
  data: Record<string, string>
}

type StorageLike = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem'>

export function collectBackupData(storage: StorageLike = window.localStorage): BackupPayload {
  const data: Record<string, string> = {}
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index)
    if (!key || !key.startsWith(BACKUP_PREFIX)) continue
    const value = storage.getItem(key)
    if (value !== null) data[key] = value
  }
  return {
    app: BACKUP_APP,
    exportedAt: new Date().toISOString(),
    data,
  }
}

export function backupFileName(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `伤寒论背诵-${year}-${month}-${day}.json`
}

export function exportBackup(storage: StorageLike = window.localStorage): void {
  const payload = collectBackupData(storage)
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = backupFileName()
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export type BackupParseResult =
  | { ok: true; value: BackupPayload }
  | { ok: false; error: string }

export function parseBackup(raw: string): BackupParseResult {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return { ok: false, error: '文件不是有效的 JSON。' }
  }
  if (!value || typeof value !== 'object') {
    return { ok: false, error: '不是本站导出的备份文件。' }
  }
  const candidate = value as Partial<BackupPayload>
  if (candidate.app !== BACKUP_APP || !candidate.data || typeof candidate.data !== 'object') {
    return { ok: false, error: '不是本站导出的备份文件。' }
  }
  if (typeof candidate.exportedAt !== 'string') {
    return { ok: false, error: '备份文件缺少导出时间。' }
  }
  const data: Record<string, string> = {}
  for (const [key, entry] of Object.entries(candidate.data)) {
    if (!key.startsWith(BACKUP_PREFIX) || typeof entry !== 'string') {
      return { ok: false, error: '备份文件包含无法识别的数据。' }
    }
    data[key] = entry
  }
  return {
    ok: true,
    value: { app: BACKUP_APP, exportedAt: candidate.exportedAt, data },
  }
}

export function importBackup(
  payload: BackupPayload,
  storage: StorageLike = window.localStorage,
): number {
  let count = 0
  for (const [key, value] of Object.entries(payload.data)) {
    if (!key.startsWith(BACKUP_PREFIX)) continue
    storage.setItem(key, value)
    count += 1
  }
  return count
}

export function hasSeenStorageNotice(storage: Pick<Storage, 'getItem'> = window.localStorage): boolean {
  try {
    return storage.getItem(STORAGE_NOTICE_KEY) === '1'
  } catch {
    return false
  }
}

export function markStorageNoticeSeen(
  storage: Pick<Storage, 'setItem'> = window.localStorage,
): void {
  try {
    storage.setItem(STORAGE_NOTICE_KEY, '1')
  } catch {
    // 本地存储不可用时，本次关闭仍然生效。
  }
}
