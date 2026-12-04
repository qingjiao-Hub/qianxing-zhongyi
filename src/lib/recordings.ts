export const LEGACY_RECORDING_DB_NAME = 'shanghan-recitation'
export const LEGACY_RECORDING_CLEANUP_KEY = 'shanghan.recordings.legacyCleanup.v1'

type CleanupStorage = Pick<Storage, 'getItem' | 'setItem'>

/**
 * 旧版录音保存在 IndexedDB。录音改为内存态后，首次进入背诵页时整库删除一次。
 * 删除完成后写入标记，后续不再重复清理。
 */
export async function cleanupLegacyRecordings(
  storage: CleanupStorage = window.localStorage,
): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false

  try {
    if (storage.getItem(LEGACY_RECORDING_CLEANUP_KEY) === '1') return false
  } catch {
    return false
  }

  const factory = indexedDB as IDBFactory & {
    databases?: () => Promise<Array<{ name?: string }>>
  }

  if (typeof factory.databases === 'function') {
    try {
      const databases = await factory.databases()
      if (!databases.some((database) => database.name === LEGACY_RECORDING_DB_NAME)) {
        return false
      }
    } catch {
      // 浏览器不支持枚举时，继续尝试删除。
    }
  }

  return new Promise<boolean>((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      try {
        storage.setItem(LEGACY_RECORDING_CLEANUP_KEY, '1')
      } catch {
        // 清理已完成，标记写入失败时下次最多再尝试一次。
      }
      resolve(true)
    }

    try {
      const request = indexedDB.deleteDatabase(LEGACY_RECORDING_DB_NAME)
      request.onsuccess = finish
      request.onerror = finish
      request.onblocked = finish
    } catch {
      finish()
      return
    }
    globalThis.setTimeout(finish, 1500)
  })
}
