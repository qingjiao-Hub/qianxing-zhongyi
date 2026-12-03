import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { PinyinEntry } from '../lib/pinyinStorage'
import {
  loadPinyinEntries,
  normalizeReadings,
  savePinyinEntries,
} from '../lib/pinyinStorage'

interface PinyinContextValue {
  entries: PinyinEntry[]
  addEntry: (term: string, readings: string) => { ok: boolean; error?: string }
  removeEntry: (term: string) => void
}

const PinyinContext = createContext<PinyinContextValue | null>(null)

export function PinyinProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<PinyinEntry[]>(() => loadPinyinEntries())

  const addEntry = useCallback((term: string, readings: string) => {
    const cleanTerm = term.trim()
    const cleanReadings = normalizeReadings(readings)
    if (!cleanTerm) return { ok: false, error: '请输入词条。' }
    if (!cleanReadings) return { ok: false, error: '请输入至少一个读音。' }

    const nextEntry: PinyinEntry = {
      term: cleanTerm,
      readings: cleanReadings,
      updatedAt: new Date().toISOString(),
    }
    const next = [nextEntry, ...entries.filter((entry) => entry.term !== cleanTerm)]
    try {
      savePinyinEntries(next)
      setEntries(next)
      return { ok: true }
    } catch {
      return { ok: false, error: '保存失败，请检查浏览器本地存储。' }
    }
  }, [entries])

  const removeEntry = useCallback((term: string) => {
    const next = entries.filter((entry) => entry.term !== term)
    try {
      savePinyinEntries(next)
      setEntries(next)
    } catch {
      // ignore
    }
  }, [entries])

  const value = useMemo(
    () => ({ entries, addEntry, removeEntry }),
    [addEntry, entries, removeEntry],
  )

  return <PinyinContext.Provider value={value}>{children}</PinyinContext.Provider>
}

export function usePinyin(): PinyinContextValue {
  const context = useContext(PinyinContext)
  if (!context) throw new Error('usePinyin 必须在 PinyinProvider 内使用')
  return context
}
