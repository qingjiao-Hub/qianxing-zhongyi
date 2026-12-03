import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  books,
  DEFAULT_BOOK_ID,
  getBook,
  isBookId,
  type BookId,
  type BookRuntime,
} from '../data/books'

const CURRENT_BOOK_KEY = 'shanghan.currentBook.v1'

function loadCurrentBookId(): BookId {
  if (typeof window === 'undefined') return DEFAULT_BOOK_ID
  try {
    const saved = window.localStorage.getItem(CURRENT_BOOK_KEY)
    return isBookId(saved) ? saved : DEFAULT_BOOK_ID
  } catch {
    return DEFAULT_BOOK_ID
  }
}

interface BooksContextValue {
  books: BookRuntime[]
  currentBook: BookRuntime
  currentBookId: BookId
  chapters: BookRuntime['chapters']
  clauses: BookRuntime['clauses']
  clauseById: BookRuntime['clauseById']
  selectBook: (bookId: BookId) => void
}

const BooksContext = createContext<BooksContextValue | null>(null)

export function BooksProvider({ children }: { children: ReactNode }) {
  const [currentBookId, setCurrentBookId] = useState<BookId>(() => loadCurrentBookId())
  const selectBook = useCallback((bookId: BookId) => {
    setCurrentBookId(bookId)
    try {
      window.localStorage.setItem(CURRENT_BOOK_KEY, bookId)
    } catch {
      // 本地存储不可用时仍允许本次切换。
    }
  }, [])

  const value = useMemo(() => {
    const currentBook = getBook(currentBookId)
    return {
      books,
      currentBook,
      currentBookId,
      chapters: currentBook.chapters,
      clauses: currentBook.clauses,
      clauseById: currentBook.clauseById,
      selectBook,
    }
  }, [currentBookId, selectBook])

  return <BooksContext.Provider value={value}>{children}</BooksContext.Provider>
}

export function useBooks(): BooksContextValue {
  const context = useContext(BooksContext)
  if (!context) throw new Error('useBooks 必须在 BooksProvider 内使用')
  return context
}
