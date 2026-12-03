export const PINYIN_DICTIONARY_KEY = 'shanghan.pinyinDictionary.v1'

export interface PinyinEntry {
  term: string
  readings: string
  updatedAt: string
}

export function normalizeReadings(input: string): string {
  return input
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' / ')
}

export function loadPinyinEntries(): PinyinEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(PINYIN_DICTIONARY_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const entries: PinyinEntry[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      const entry = item as Partial<PinyinEntry>
      if (typeof entry.term !== 'string' || typeof entry.readings !== 'string') continue
      const term = entry.term.trim()
      const readings = normalizeReadings(entry.readings)
      if (!term || !readings) continue
      entries.push({
        term,
        readings,
        updatedAt:
          typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString(),
      })
    }
    return entries
  } catch {
    return []
  }
}

export function savePinyinEntries(entries: PinyinEntry[]): void {
  if (typeof window === 'undefined') throw new Error('当前环境不支持本地存储')
  window.localStorage.setItem(PINYIN_DICTIONARY_KEY, JSON.stringify(entries))
}
