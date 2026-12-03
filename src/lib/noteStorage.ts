import type { NoteOverrides } from '../types'

export const NOTE_OVERRIDES_KEY = 'shanghan.noteOverrides.v1'
export const NOTE_MAX_LENGTH = 300

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function sanitizeNote(text: string): string {
  return text.replace(/\s+$/g, '').slice(0, NOTE_MAX_LENGTH)
}

function parseOverrides(raw: string | null): NoteOverrides {
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return {}
    const result: NoteOverrides = {}
    for (const [itemId, value] of Object.entries(parsed)) {
      if (typeof itemId !== 'string') continue
      if (typeof value !== 'string') continue
      const note = sanitizeNote(value)
      if (note.trim()) result[itemId] = note
    }
    return result
  } catch {
    return {}
  }
}

/** 读取用户自建的「学习提示」覆盖表；localStorage 不可用时返回空表。 */
export function loadNoteOverrides(): NoteOverrides {
  if (typeof window === 'undefined') return {}
  try {
    return parseOverrides(window.localStorage.getItem(NOTE_OVERRIDES_KEY))
  } catch {
    return {}
  }
}

function persist(overrides: NoteOverrides): NoteOverrides {
  if (typeof window === 'undefined') return overrides
  try {
    if (Object.keys(overrides).length === 0) {
      window.localStorage.removeItem(NOTE_OVERRIDES_KEY)
    } else {
      window.localStorage.setItem(NOTE_OVERRIDES_KEY, JSON.stringify(overrides))
    }
  } catch {
    // 存不下时仍返回内存结果，本次会话可用。
  }
  return overrides
}

export function saveNoteOverride(
  overrides: NoteOverrides,
  itemId: string,
  text: string,
): NoteOverrides {
  const note = sanitizeNote(text)
  if (!note.trim()) return clearNoteOverride(overrides, itemId)
  return persist({ ...overrides, [itemId]: note })
}

export function clearNoteOverride(overrides: NoteOverrides, itemId: string): NoteOverrides {
  if (!(itemId in overrides)) return overrides
  const next = { ...overrides }
  delete next[itemId]
  return persist(next)
}

export function getNoteOverride(overrides: NoteOverrides, itemId: string): string | undefined {
  return overrides[itemId]
}
