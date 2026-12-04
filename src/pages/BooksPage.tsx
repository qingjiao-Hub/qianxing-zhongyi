import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { BookRuntime } from '../data/books'
import { useBooks } from '../context/BooksContext'
import { useStudy } from '../context/StudyContext'
import { getLearnedCount } from '../lib/scheduler'
import { loadProgress } from '../lib/storage'
import { cn } from '../lib/cn'
import { AppShell } from '../components/AppShell'
import { ClassicsCatalog } from '../components/ClassicsCatalog'
import { ProgressBar } from '../components/ProgressBar'
import { Seal } from '../components/Seal'
import { SettingsButton } from '../components/SettingsButton'
import { IconArrowRight, IconChevronRight, IconSearch } from '../components/Icons'

const COVER_CLASS: Record<BookRuntime['accent'], string> = {
  cinnabar: 'from-[#9a3a2c] via-[#7d2a22] to-[#4f1713]',
  jade: 'from-[#3f7561] via-[#2d5b4b] to-[#183b31]',
  amber: 'from-[#9b6a35] via-[#7a4d24] to-[#4b2d14]',
  bronze: 'from-[#736248] via-[#574832] to-[#352a1b]',
}

const ACCENT_TEXT: Record<BookRuntime['accent'], string> = {
  cinnabar: 'text-cinnabar',
  jade: 'text-jade',
  amber: 'text-amber',
  bronze: 'text-[#7a5c35]',
}

export function BooksPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { books, currentBook, selectBook } = useBooks()
  const { progress } = useStudy()
  const tab = searchParams.get('tab') === 'classics' ? 'classics' : 'books'

  const switchTab = (next: 'books' | 'classics') => {
    setSearchParams(next === 'classics' ? { tab: 'classics' } : {}, { replace: true })
    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  const openBook = (book: BookRuntime) => {
    selectBook(book.id)
    navigate('/')
  }

  return (
    <AppShell>
      <header className="flex items-start justify-between gap-3 px-5 pb-2 pt-6">
        <div>
          <p className="text-[9px] tracking-[0.3em] text-ink-faint">LIBRARY</p>
          <h1 className="mt-0.5 font-serif text-[24px] font-semibold tracking-wide text-ink">
            书库
          </h1>
          <p className="mt-1 text-[11px] text-ink-faint">
            {tab === 'classics' ? '医家原著，按需加载阅读' : '选一本书，开始今天的默背'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            to="/search"
            aria-label="全局搜索"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
          >
            <IconSearch className="h-4 w-4" />
          </Link>
          <SettingsButton />
        </div>
      </header>

      <div className="mt-3 grid grid-cols-2 gap-2 px-5">
        <button
          type="button"
          onClick={() => switchTab('books')}
          aria-pressed={tab === 'books'}
          className={cn(
            'min-h-10 rounded-xl border text-xs font-medium transition',
            tab === 'books'
              ? 'border-cinnabar/30 bg-cinnabar-soft/55 text-cinnabar'
              : 'border-paper-line/80 bg-paper-light text-ink-faint',
          )}
        >
          背诵书目
        </button>
        <button
          type="button"
          onClick={() => switchTab('classics')}
          aria-pressed={tab === 'classics'}
          className={cn(
            'min-h-10 rounded-xl border text-xs font-medium transition',
            tab === 'classics'
              ? 'border-cinnabar/30 bg-cinnabar-soft/55 text-cinnabar'
              : 'border-paper-line/80 bg-paper-light text-ink-faint',
          )}
        >
          医家典籍
        </button>
      </div>

      <main className="flex-1 px-5 pb-6">
        {tab === 'classics' ? (
          <ClassicsCatalog />
        ) : (
          <>
        <div className="mt-3 flex items-center gap-2 rounded-2xl border border-cinnabar/15 bg-cinnabar-soft/35 px-3.5 py-2.5">
          <span className="h-1.5 w-1.5 rounded-full bg-cinnabar" />
          <p className="text-[11px] text-ink-soft">
            当前在背：
            <span className="ml-1 font-serif text-sm font-semibold text-ink">
              《{currentBook.title}》
            </span>
          </p>
        </div>

        <div className="mt-4 space-y-3">
          {books.map((book) => {
            const bookProgress = book.id === currentBook.id ? progress : loadProgress(book.id)
            const learned = getLearnedCount(
              bookProgress,
              book.clauses.map((item) => item.id),
            )
            const active = book.id === currentBook.id
            const ratio = book.totalClauses === 0 ? 0 : learned / book.totalClauses

            return (
              <div
                key={book.id}
                role="button"
                tabIndex={0}
                onClick={() => openBook(book)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    openBook(book)
                  }
                }}
                className={cn(
                  'group relative w-full cursor-pointer rounded-[1.5rem] border bg-paper-light p-3 text-left shadow-card transition active:scale-[0.995]',
                  active
                    ? 'border-cinnabar/30 ring-1 ring-cinnabar/10'
                    : 'border-paper-line/80 hover:border-cinnabar/20',
                )}
              >
                {active ? (
                  <span className="absolute right-3 top-3 rounded-full bg-cinnabar-soft px-2 py-0.5 text-[9px] font-medium text-cinnabar">
                    正在背诵
                  </span>
                ) : null}

                <div className="flex gap-3.5">
                  <div
                    className={cn(
                      'relative flex h-[118px] w-[94px] shrink-0 flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br p-2.5 text-paper-light shadow-[inset_0_0_0_1px_rgba(255,255,255,0.10)]',
                      COVER_CLASS[book.accent],
                    )}
                  >
                    <span className="text-[8px] tracking-[0.16em] text-paper-light/60">
                      {book.latinTitle}
                    </span>
                    <span className="absolute -right-1 bottom-1 font-serif text-[52px] leading-none text-paper-light/10">
                      {book.sealChar}
                    </span>
                    <div>
                      <p className="whitespace-nowrap font-serif text-[16px] font-semibold leading-tight tracking-wide">
                        {book.title}
                      </p>
                      <p className="mt-1 text-[9px] text-paper-light/60">{book.author}</p>
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col pt-0.5">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-serif text-[17px] font-semibold text-ink">
                          {book.title}
                        </p>
                        <p
                          className={cn(
                            'mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-ink/[0.045] px-2 py-0.5 text-[10px] font-medium',
                            ACCENT_TEXT[book.accent],
                          )}
                        >
                          <span className="text-ink-faint">版本</span>
                          <span className="truncate">{book.version}</span>
                        </p>
                        <p className="mt-1 text-[10px] text-ink-faint">
                          {book.author} · 共 {book.totalClauses} 条
                          {book.isMock ? ' · 示例' : ''}
                        </p>
                      </div>
                      <IconChevronRight className="mt-1 h-4 w-4 shrink-0 text-ink-faint" />
                    </div>

                    <p className="mt-2 line-clamp-2 text-[10px] leading-relaxed text-ink-faint">
                      {book.description}
                    </p>

                    <div className="mt-auto pt-3">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className={cn('font-medium', ACCENT_TEXT[book.accent])}>
                          已背 {learned} / {book.totalClauses}
                        </span>
                        <span className="tabular-nums text-ink-faint">
                          {Math.round(ratio * 100)}%
                        </span>
                      </div>
                      <ProgressBar
                        value={learned}
                        total={book.totalClauses}
                        className="mt-1.5"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-paper-line/60 pt-2">
                  <span className="flex items-center gap-1.5 text-[10px] text-ink-faint">
                    <Seal char={book.sealChar} size="sm" className="h-4 w-4 text-[8px]" />
                    {book.data.source}
                  </span>
                  <span className={cn('inline-flex items-center gap-0.5 text-[10px]', ACCENT_TEXT[book.accent])}>
                    开始背诵
                    <IconArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </div>
            )
          })}
        </div>

        <p className="mt-4 text-center text-[10px] leading-relaxed text-ink-faint">
          四部经典均为完整正文：伤寒论 398 条、金匮要略 520 条、黄帝内经 290 段、神农本草经 355 条。
          切换书籍后，背诵进度会分别保存在本机，互不覆盖。
        </p>
        <p className="mt-2 text-center text-[9px] leading-relaxed text-ink-faint/70">
          古籍原文属于公有领域，现代注解与翻译版权归原作者所有。
        </p>
          </>
        )}
      </main>
    </AppShell>
  )
}
