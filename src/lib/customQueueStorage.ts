import type { BookId } from '../data/books'

export interface SavedCustomQueue {
  bookId: BookId
  itemIds: string[]
  /** 0-based card index to resume. */
  index: number
}

const PREFIX = 'shanghan.customQueue.v1'
const EXIT_NOTICE_KEY = 'shanghan.customQueueExited.v1'

function keyFor(bookId: BookId): string {
  return `${PREFIX}.${bookId}`
}

export function saveCustomQueue(queue: SavedCustomQueue): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(keyFor(queue.bookId), JSON.stringify(queue))
  } catch {
    // ignore
  }
}

export function loadCustomQueue(bookId: BookId): SavedCustomQueue | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(keyFor(bookId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<SavedCustomQueue>
    if (
      parsed.bookId !== bookId ||
      !Array.isArray(parsed.itemIds) ||
      parsed.itemIds.length === 0 ||
      !parsed.itemIds.every((id) => typeof id === 'string') ||
      !Number.isInteger(parsed.index)
    ) {
      return null
    }
    return {
      bookId,
      itemIds: parsed.itemIds,
      index: Math.max(0, parsed.index!),
    }
  } catch {
    return null
  }
}

export function clearCustomQueue(bookId: BookId): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(keyFor(bookId))
  } catch {
    // ignore
  }
}

export function markCustomQueueExited(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(EXIT_NOTICE_KEY, '1')
  } catch {
    // ignore
  }
}

export function consumeCustomQueueExited(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const value = window.sessionStorage.getItem(EXIT_NOTICE_KEY) === '1'
    if (value) window.sessionStorage.removeItem(EXIT_NOTICE_KEY)
    return value
  } catch {
    return false
  }
}
