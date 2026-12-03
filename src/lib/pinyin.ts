import type { Clause } from '../types'
import type { PinyinEntry } from './pinyinStorage'

export interface ClausePinyin {
  term: string
  readings: string
}

/**
 * 用户自建词典优先于内置 pinyin。只展示确实出现在当前条文里的词。
 */
export function getClausePinyin(
  clause: Clause,
  userEntries: PinyinEntry[],
): ClausePinyin[] {
  const merged = new Map<string, string>()

  for (const [term, readings] of Object.entries(clause.pinyin ?? {})) {
    if (term && readings && clause.original.includes(term)) {
      merged.set(term, readings)
    }
  }

  for (const entry of userEntries) {
    if (entry.term && entry.readings && clause.original.includes(entry.term)) {
      merged.set(entry.term, entry.readings)
    }
  }

  return [...merged.entries()]
    .map(([term, readings]) => ({ term, readings }))
    .sort((a, b) => clause.original.indexOf(a.term) - clause.original.indexOf(b.term))
}
