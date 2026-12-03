import type { BookId } from '../data/books'
import type { ChapterPlanMode, ProgressState, SessionSize } from '../types'

export const PROGRESS_STORAGE_KEY = 'shanghan.progress.v1'
export const PROGRESS_BACKUP_KEY = 'shanghan.progress.v1.backup'
export const PROGRESS_BOOK_PREFIX = 'shanghan.progress.v1'

export const SESSION_SIZES: SessionSize[] = [5, 10, 20]
export const MIN_SESSION_SIZE = 1
export const MAX_SESSION_SIZE = 999
export const MIN_CHAPTER_SPLIT_DAYS = 1
export const MAX_CHAPTER_SPLIT_DAYS = 99

export function normalizeSessionSize(value: unknown, fallback = 10): number {
  const number = Number(value)
  if (!Number.isFinite(number) || !Number.isInteger(number) || number < MIN_SESSION_SIZE) {
    return fallback
  }
  return Math.min(number, MAX_SESSION_SIZE)
}

export function normalizeChapterSplitDays(value: unknown, fallback = 3): number {
  const number = Number(value)
  if (!Number.isFinite(number) || !Number.isInteger(number) || number < MIN_CHAPTER_SPLIT_DAYS) {
    return fallback
  }
  return Math.min(number, MAX_CHAPTER_SPLIT_DAYS)
}

export function normalizeChapterPlanMode(value: unknown): ChapterPlanMode {
  return value === 'split' ? 'split' : 'whole'
}

/** 伤寒论沿用旧 key，其他书使用书后缀，保证互不覆盖。 */
export function progressKey(bookId: BookId = 'shanghan'): string {
  return bookId === 'shanghan' ? PROGRESS_STORAGE_KEY : `${PROGRESS_BOOK_PREFIX}.${bookId}`
}

export function progressBackupKey(bookId: BookId = 'shanghan'): string {
  return bookId === 'shanghan' ? PROGRESS_BACKUP_KEY : `${PROGRESS_BOOK_PREFIX}.${bookId}.backup`
}

export function createDefaultProgress(): ProgressState {
  return {
    version: 1,
    userId: null,
    items: {},
    daily: {},
    settings: {
      sessionSize: 10,
      chapterPlanMode: 'whole',
      chapterSplitDays: 3,
    },
  }
}

function sanitizeProgress(parsed: unknown): ProgressState | null {
  if (!parsed || typeof parsed !== 'object') return null
  const value = parsed as Partial<ProgressState>
  if (value.version !== 1) return null

  return {
    version: 1,
    userId: typeof value.userId === 'string' ? value.userId : null,
    items: value.items && typeof value.items === 'object' ? value.items : {},
    daily: value.daily && typeof value.daily === 'object' ? value.daily : {},
    settings: {
      sessionSize: normalizeSessionSize(value.settings?.sessionSize),
      chapterPlanMode: normalizeChapterPlanMode(value.settings?.chapterPlanMode),
      chapterSplitDays: normalizeChapterSplitDays(value.settings?.chapterSplitDays),
    },
  }
}

export function parseProgress(raw: string | null): ProgressState | null {
  if (!raw) return null
  try {
    return sanitizeProgress(JSON.parse(raw))
  } catch {
    return null
  }
}

function readStoredProgress(key: string): ProgressState | null {
  if (typeof window === 'undefined') return null
  try {
    return parseProgress(window.localStorage.getItem(key))
  } catch {
    return null
  }
}

export function loadProgress(bookId: BookId = 'shanghan'): ProgressState {
  if (typeof window === 'undefined') return createDefaultProgress()

  const primaryKey = progressKey(bookId)
  const backupKey = progressBackupKey(bookId)
  const primary = readStoredProgress(primaryKey)
  if (primary) return primary

  // 主键损坏/被清空时，尝试恢复最近一次备份。
  const backup = readStoredProgress(backupKey)
  if (backup) {
    try {
      window.localStorage.setItem(primaryKey, JSON.stringify(backup))
    } catch {
      // 备份仍可用，只是无法立刻修复主键。
    }
    return backup
  }

  return createDefaultProgress()
}

export function saveProgress(
  progress: ProgressState,
  bookId: BookId = 'shanghan',
): boolean {
  if (typeof window === 'undefined') return false
  const raw = JSON.stringify(progress)
  let saved = false

  try {
    window.localStorage.setItem(progressKey(bookId), raw)
    saved = true
  } catch {
    // 继续尝试备份键；两个键都失败时返回 false。
  }

  try {
    window.localStorage.setItem(progressBackupKey(bookId), raw)
    saved = true
  } catch {
    // ignore
  }

  return saved
}

export function clearProgress(bookId: BookId = 'shanghan'): void {
  if (typeof window === 'undefined') return
  for (const key of [progressKey(bookId), progressBackupKey(bookId)]) {
    try {
      window.localStorage.removeItem(key)
    } catch {
      // ignore
    }
  }
}
