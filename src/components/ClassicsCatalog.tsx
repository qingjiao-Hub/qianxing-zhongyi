import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  authorsFor,
  categoryForBook,
  dynastyForBook,
  dynastiesFor,
  fetchClassicsManifest,
  formatCharacters,
  mainCategoriesFor,
  sortBooksByDynasty,
  subCategoriesFor,
  type ClassicsManifest,
} from '../lib/classics'
import { ClassicsAttribution } from './ClassicsAttribution'
import { IconArrowRight, IconChevronRight, IconInfo, IconSearch } from './Icons'
import { ORIGINAL_BOOK_IDS, originalBookMeta } from '../lib/originalLinks'

type ViewMode = 'content' | 'author'

export function ClassicsCatalog() {
  const navigate = useNavigate()
  const [manifest, setManifest] = useState<ClassicsManifest | null>(null)
  const [query, setQuery] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('content')
  const [mainCategory, setMainCategory] = useState('全部')
  const [subCategory, setSubCategory] = useState('全部')
  const [author, setAuthor] = useState('全部')
  const [dynasty, setDynasty] = useState('全部')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    fetchClassicsManifest(controller.signal)
      .then((data) => setManifest(data))
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        setError(reason instanceof Error ? reason.message : '典籍目录加载失败')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  const books = manifest?.books ?? []
  const sortedBooks = sortBooksByDynasty(books)
  const mainCategories = mainCategoriesFor(books)
  const subCategories = mainCategory === '全部' ? [] : subCategoriesFor(books, mainCategory)
  const authors = authorsFor(books)
  const dynasties = dynastiesFor(books)

  const filteredBooks = sortedBooks.filter((book) => {
    if (dynasty !== '全部' && dynastyForBook(book) !== dynasty) return false
    if (viewMode === 'author') {
      return author === '全部' || book.author === author
    }
    return (
      (mainCategory === '全部' || categoryForBook(book) === mainCategory) &&
      (mainCategory === '全部' || subCategory === '全部' || book.sub_category === subCategory)
    )
  })

  const chooseMainCategory = (category: string) => {
    setMainCategory(category)
    setSubCategory('全部')
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <span className="h-7 w-7 animate-spin rounded-full border-2 border-paper-line border-t-cinnabar" />
        <p className="mt-4 text-[11px] text-ink-faint">正在加载医家典籍目录…</p>
        <ClassicsAttribution aboveNav />
      </div>
    )
  }

  if (error || !manifest) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <IconInfo className="h-8 w-8 text-cinnabar/60" />
        <p className="mt-3 font-serif text-lg text-ink">目录暂时无法加载</p>
        <p className="mt-1 max-w-[250px] text-[11px] leading-relaxed text-ink-faint">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 rounded-full border border-paper-line bg-paper-light px-4 py-2 text-[11px] text-ink-soft"
        >
          重新加载
        </button>
        <ClassicsAttribution aboveNav />
      </div>
    )
  }

  return (
    <div className="pb-16">
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="font-serif text-lg font-semibold text-ink">医家典籍</p>
          <p className="mt-0.5 text-[10px] text-ink-faint">
            {manifest.totals.books} 部 · {manifest.totals.paragraphs.toLocaleString('zh-CN')} 段 ·{' '}
            {formatCharacters(manifest.totals.characters)}
          </p>
        </div>
        <span className="rounded-full bg-jade-soft px-2 py-1 text-[9px] text-jade">公有领域</span>
      </div>
      <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">
        当前已收录 {authors.length} 位医家，共 {books.length} 部著作。支持按医家流派与朝代流派双重筛选。
      </p>

      <div className="mt-3 rounded-2xl border border-cinnabar/20 bg-cinnabar-soft/25 px-3 py-2.5">
        <p className="text-[9px] tracking-[0.22em] text-ink-faint">四部原典</p>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          {ORIGINAL_BOOK_IDS.map((id) => {
            const meta = originalBookMeta(id)
            if (!meta) return null
            return (
              <Link
                key={id}
                to={`/classics/${id}`}
                className="rounded-xl border border-paper-line/60 bg-paper px-2.5 py-2"
              >
                <span className="block truncate font-serif text-[12px] text-ink">{meta.name}</span>
                <span className="mt-0.5 block text-[9px] text-ink-faint">
                  {meta.author} · {meta.paragraphs} 段
                </span>
              </Link>
            )
          })}
        </div>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (!query.trim()) return
          navigate(`/classics/search?q=${encodeURIComponent(query.trim())}`)
        }}
        className="mt-3 flex items-center gap-2"
      >
        <label className="flex min-h-10 flex-1 items-center gap-2 rounded-xl border border-paper-line/80 bg-paper-light px-3">
          <IconSearch className="h-4 w-4 shrink-0 text-ink-faint" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="查找典籍正文，任意字词"
            aria-label="查找典籍正文"
            className="min-w-0 flex-1 bg-transparent py-2 text-[12px] text-ink outline-none"
          />
        </label>
        <button
          type="submit"
          className="min-h-10 rounded-xl bg-ink px-3 text-[10px] text-paper-light"
        >
          查找
        </button>
      </form>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setViewMode('content')}
          aria-pressed={viewMode === 'content'}
          className={
            viewMode === 'content'
              ? 'rounded-xl border border-cinnabar/30 bg-cinnabar-soft/55 px-3 py-2 text-xs font-medium text-cinnabar'
              : 'rounded-xl border border-paper-line/80 bg-paper-light px-3 py-2 text-xs text-ink-faint'
          }
        >
          按内容分类
        </button>
        <button
          type="button"
          onClick={() => setViewMode('author')}
          aria-pressed={viewMode === 'author'}
          className={
            viewMode === 'author'
              ? 'rounded-xl border border-cinnabar/30 bg-cinnabar-soft/55 px-3 py-2 text-xs font-medium text-cinnabar'
              : 'rounded-xl border border-paper-line/80 bg-paper-light px-3 py-2 text-xs text-ink-faint'
          }
        >
          按医家流派
        </button>
      </div>

      {viewMode === 'content' ? (
        <div className="mt-3 space-y-1.5">
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {['全部', ...mainCategories].map((item) => {
              const count =
                item === '全部'
                  ? books.length
                  : books.filter((book) => categoryForBook(book) === item).length
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => chooseMainCategory(item)}
                  aria-pressed={mainCategory === item}
                  className={
                    mainCategory === item
                      ? 'shrink-0 rounded-full border border-ink bg-ink px-3 py-1.5 text-[10px] font-medium text-paper-light'
                      : 'shrink-0 rounded-full border border-paper-line/80 bg-paper-light px-3 py-1.5 text-[10px] text-ink-soft'
                  }
                >
                  {item}
                  <span className={mainCategory === item ? 'ml-1 text-paper-light/55' : 'ml-1 text-ink-faint'}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          {mainCategory !== '全部' && subCategories.length > 0 ? (
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {['全部', ...subCategories].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSubCategory(item)}
                  aria-pressed={subCategory === item}
                  className={
                    subCategory === item
                      ? 'shrink-0 rounded-full border border-cinnabar/30 bg-cinnabar-soft/55 px-2.5 py-1 text-[9px] text-cinnabar'
                      : 'shrink-0 rounded-full border border-paper-line/70 bg-paper-light px-2.5 py-1 text-[9px] text-ink-faint'
                  }
                >
                  {item}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {['全部', ...authors].map((item) => {
            const count =
              item === '全部'
                ? books.length
                : books.filter((book) => book.author === item).length
            return (
              <button
                key={item}
                type="button"
                onClick={() => setAuthor(item)}
                aria-pressed={author === item}
                className={
                  author === item
                    ? 'shrink-0 rounded-full border border-ink bg-ink px-3 py-1.5 text-[10px] font-medium text-paper-light'
                    : 'shrink-0 rounded-full border border-paper-line/80 bg-paper-light px-3 py-1.5 text-[10px] text-ink-soft'
                }
              >
                {item}
                <span className={author === item ? 'ml-1 text-paper-light/55' : 'ml-1 text-ink-faint'}>
                  {count}
                </span>
              </button>
            )
          })}
        </div>
      )}

      <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="shrink-0 text-[9px] text-ink-faint">朝代</span>
        {['全部', ...dynasties].map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setDynasty(item)}
            aria-pressed={dynasty === item}
            className={
              dynasty === item
                ? 'shrink-0 rounded-full border border-cinnabar/30 bg-cinnabar-soft/55 px-2.5 py-1 text-[9px] text-cinnabar'
                : 'shrink-0 rounded-full border border-paper-line/70 bg-paper-light px-2.5 py-1 text-[9px] text-ink-faint'
            }
          >
            {item}
          </button>
        ))}
      </div>

      <div className="mt-2 flex items-center justify-between text-[9px] text-ink-faint">
        <span>
          {filteredBooks.length} 部
          {viewMode === 'content' && mainCategory !== '全部' ? ` · ${mainCategory}` : ''}
          {viewMode === 'author' && author !== '全部' ? ` · ${author}` : ''}
          {dynasty !== '全部' ? ` · ${dynasty}` : ''}
        </span>
        <span>按朝代排序</span>
      </div>

      <div className="mt-2 space-y-2.5">
        {filteredBooks.map((book, index) => (
          <Link
            key={book.source_id}
            to={`/classics/${book.source_id}`}
            className="group flex items-center gap-3 rounded-2xl border border-paper-line/80 bg-paper-light p-3.5 shadow-card transition active:scale-[0.995]"
          >
            <span className="flex h-12 w-10 shrink-0 flex-col items-center justify-center rounded-lg bg-gradient-to-br from-[#8e4032] to-[#4d211a] text-paper-light shadow-inner">
              <span className="text-[8px] tracking-[0.12em] text-paper-light/55">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="mt-0.5 font-serif text-base leading-none">
                {book.book_name.slice(0, 1)}
              </span>
            </span>

            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate font-serif text-[15px] font-semibold text-ink">
                  {book.book_name}
                </span>
                {book.no_punctuation ? (
                  <span className="shrink-0 rounded-full bg-amber-soft px-1.5 py-0.5 text-[8px] text-amber">
                    无标点
                  </span>
                ) : null}
              </span>
              <span className="mt-1 block text-[10px] text-ink-faint">
                {book.author} · {dynastyForBook(book)} · {book.volumes} 卷
              </span>
              <span className="mt-0.5 block text-[10px] text-ink-faint">
                {book.paragraphs.toLocaleString('zh-CN')} 段 · {formatCharacters(book.characters)}
              </span>
              <span className="mt-1 flex flex-wrap gap-1">
                <span className="rounded-full bg-ink/[0.04] px-1.5 py-0.5 text-[8px] text-ink-soft">
                  {categoryForBook(book)}
                </span>
                {book.sub_category ? (
                  <span className="rounded-full bg-cinnabar-soft/50 px-1.5 py-0.5 text-[8px] text-cinnabar">
                    {book.sub_category}
                  </span>
                ) : null}
              </span>
            </span>

            <IconChevronRight className="h-4 w-4 shrink-0 text-ink-faint" />
          </Link>
        ))}

        {filteredBooks.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-paper-line bg-paper-light/60 px-4 py-8 text-center text-[11px] text-ink-faint">
            这个筛选组合下暂时没有书。
          </p>
        ) : null}
      </div>

      <div className="mt-5 flex items-start gap-2 rounded-2xl border border-jade/15 bg-jade-soft/40 px-3.5 py-3 text-[10px] leading-relaxed text-ink-soft">
        <IconInfo className="mt-0.5 h-4 w-4 shrink-0 text-jade" />
        <p>
          点击书目后按需加载正文，不占用背诵主包体积。大体积书籍默认先显示卷目，选择卷后再渲染该卷内容。
        </p>
      </div>

      <div className="mt-4 flex items-center justify-center gap-1 text-[10px] text-ink-faint">
        共 {manifest.totals.books} 部医家原著
        <IconArrowRight className="h-3 w-3" />
      </div>

      <ClassicsAttribution aboveNav />
    </div>
  )
}
