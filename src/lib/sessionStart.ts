import type { BookId } from '../data/books'

export type StartMode = 'default' | 'custom'
export type ReciteDirection = 'asc' | 'desc'

export interface StartPreference {
  mode: StartMode
  number: number
  /** asc = 正序（往大号背），desc = 倒序（往小号背） */
  direction: ReciteDirection
}

const STORAGE_PREFIX = 'shanghan.startPreference.v1'

function keyFor(bookId: BookId): string {
  return `${STORAGE_PREFIX}.${bookId}`
}

export function normalizeStartNumber(value: unknown, total: number): number {
  const number = Number(value)
  if (!Number.isFinite(number) || !Number.isInteger(number) || number < 1) return 1
  if (total <= 0 || number > total) return 1
  return number
}

export function loadStartPreference(bookId: BookId): StartPreference {
  if (typeof window === 'undefined') return { mode: 'default', number: 1, direction: 'asc' }
  try {
    const raw = window.sessionStorage.getItem(keyFor(bookId))
    if (!raw) return { mode: 'default', number: 1, direction: 'asc' }
    const parsed = JSON.parse(raw) as Partial<StartPreference>
    const direction: ReciteDirection = parsed.direction === 'desc' ? 'desc' : 'asc'
    if (parsed.mode !== 'custom') return { mode: 'default', number: 1, direction }
    return {
      mode: 'custom',
      number: Number.isInteger(parsed.number) && (parsed.number ?? 0) > 0 ? parsed.number! : 1,
      direction,
    }
  } catch {
    return { mode: 'default', number: 1, direction: 'asc' }
  }
}

export function saveStartPreference(bookId: BookId, preference: StartPreference): void {
  if (typeof window === 'undefined') return
  try {
    if (preference.mode === 'default' && preference.direction !== 'desc') {
      window.sessionStorage.removeItem(keyFor(bookId))
    } else {
      window.sessionStorage.setItem(keyFor(bookId), JSON.stringify(preference))
    }
  } catch {
    // 隐私模式下仍允许本次使用内存状态。
  }
}
