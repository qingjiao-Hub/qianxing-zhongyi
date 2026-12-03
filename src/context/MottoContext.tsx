import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useStudy } from './StudyContext'
import { getStreak } from '../lib/scheduler'
import {
  canChangeMotto,
  daysSinceFirstUse,
  getFirstUseAt,
  loadMotto,
  saveMottoToStorage,
  type Motto,
} from '../lib/mottoStorage'

interface SaveMottoResult {
  ok: boolean
  error?: string
}

interface MottoContextValue {
  motto: Motto | null
  canEdit: boolean
  daysSinceFirstUse: number
  streak: number
  saveMotto: (text: string) => SaveMottoResult
}

const MottoContext = createContext<MottoContextValue | null>(null)

export function MottoProvider({ children }: { children: ReactNode }) {
  const { progress } = useStudy()
  const [motto, setMotto] = useState<Motto | null>(() => loadMotto())
  const [firstUseAt] = useState(() => getFirstUseAt())
  const streak = getStreak(progress.daily)
  const days = daysSinceFirstUse(firstUseAt)
  const canEdit = canChangeMotto(motto, firstUseAt, streak)

  const saveMotto = useCallback(
    (text: string): SaveMottoResult => {
      const trimmed = text.trim()
      if (!trimmed) return { ok: false, error: '请先写下一句座右铭。' }
      if (trimmed.length > 40) return { ok: false, error: '座右铭最多 40 个字。' }
      if (motto && !canChangeMotto(motto, firstUseAt, getStreak(progress.daily))) {
        return { ok: false, error: '坚持 3 天才能更换座右铭哦，继续加油！' }
      }

      const now = new Date().toISOString()
      const next: Motto = {
        text: trimmed,
        createdAt: motto?.createdAt ?? now,
        updatedAt: now,
      }
      try {
        saveMottoToStorage(next)
        setMotto(next)
        return { ok: true }
      } catch {
        return { ok: false, error: '保存失败，请检查浏览器是否允许本地存储。' }
      }
    },
    [canEdit, firstUseAt, motto, progress.daily],
  )

  const value = useMemo(
    () => ({
      motto,
      canEdit,
      daysSinceFirstUse: days,
      streak,
      saveMotto,
    }),
    [canEdit, days, motto, saveMotto, streak],
  )

  return <MottoContext.Provider value={value}>{children}</MottoContext.Provider>
}

export function useMotto(): MottoContextValue {
  const context = useContext(MottoContext)
  if (!context) throw new Error('useMotto 必须在 MottoProvider 内使用')
  return context
}
