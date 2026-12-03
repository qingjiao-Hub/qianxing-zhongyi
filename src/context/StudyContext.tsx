import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { ChapterPlanMode, ProgressState, Rating, SessionSize } from '../types'
import type { BookId } from '../data/books'
import { rateItem } from '../lib/scheduler'
import {
  clearProgress,
  createDefaultProgress,
  loadProgress,
  saveProgress,
} from '../lib/storage'
import { todayKey } from '../lib/date'

interface StudyContextValue {
  progress: ProgressState
  rate: (itemId: string, rating: Rating) => void
  setSessionSize: (size: SessionSize) => void
  setChapterPlan: (mode: ChapterPlanMode, splitDays: number) => void
  resetProgress: () => void
}

const StudyContext = createContext<StudyContextValue | null>(null)

export function StudyProvider({
  children,
  bookId = 'shanghan',
}: {
  children: ReactNode
  bookId?: BookId
}) {
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress(bookId))
  const progressRef = useRef(progress)

  const persist = useCallback(
    (next: ProgressState) => {
      progressRef.current = next
      saveProgress(next, bookId)
    },
    [bookId],
  )

  useEffect(() => {
    progressRef.current = progress
    saveProgress(progress, bookId)
  }, [bookId, progress])

  useEffect(() => {
    const flush = () => saveProgress(progressRef.current, bookId)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush()
    }

    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [bookId])

  const rate = useCallback(
    (itemId: string, rating: Rating) => {
      const previous = progressRef.current
      const existing = previous.items[itemId]
      const nextItem = rateItem(existing, rating, new Date(), itemId)
      const date = todayKey()
      const previousDay = previous.daily[date] ?? { reviewed: 0, newLearned: 0 }
      const studiedIds = previousDay.itemIds ?? []
      const next: ProgressState = {
        ...previous,
        items: {
          ...previous.items,
          [itemId]: nextItem,
        },
        daily: {
          ...previous.daily,
          [date]: {
            reviewed: previousDay.reviewed + (existing ? 1 : 0),
            newLearned: previousDay.newLearned + (existing ? 0 : 1),
            itemIds: studiedIds.includes(itemId) ? studiedIds : [...studiedIds, itemId],
          },
        },
      }

      // 评分当下同步写入 localStorage，避免用户评价后立刻关闭页面时丢失。
      persist(next)
      setProgress(next)
    },
    [persist],
  )

  const setSessionSize = useCallback(
    (size: SessionSize) => {
      const next: ProgressState = {
        ...progressRef.current,
        settings: { ...progressRef.current.settings, sessionSize: size },
      }
      persist(next)
      setProgress(next)
    },
    [persist],
  )

  const setChapterPlan = useCallback(
    (mode: ChapterPlanMode, splitDays: number) => {
      const next: ProgressState = {
        ...progressRef.current,
        settings: {
          ...progressRef.current.settings,
          chapterPlanMode: mode,
          chapterSplitDays: splitDays,
        },
      }
      persist(next)
      setProgress(next)
    },
    [persist],
  )

  const resetProgress = useCallback(() => {
    clearProgress(bookId)
    const next = createDefaultProgress()
    progressRef.current = next
    setProgress(next)
  }, [bookId])

  const value = useMemo(
    () => ({ progress, rate, setSessionSize, setChapterPlan, resetProgress }),
    [progress, rate, setChapterPlan, setSessionSize, resetProgress],
  )

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>
}

export function useStudy(): StudyContextValue {
  const context = useContext(StudyContext)
  if (!context) {
    throw new Error('useStudy 必须在 StudyProvider 内使用')
  }
  return context
}
