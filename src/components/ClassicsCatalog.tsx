import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  categoryForBook,
  CLASSIC_CATEGORIES,
  dynastyForAuthor,
  fetchClassicsManifest,
  formatCharacters,
  type ClassicCategory,
  type ClassicsManifest,
} from '../lib/classics'
import { ClassicsAttribution } from './ClassicsAttribution'
import { IconArrowRight, IconChevronRight, IconInfo } from './Icons'

export function ClassicsCatalog() {
  const [manifest, setManifest] = useState<ClassicsManifest | null>(null)
  const [category, setCategory] = useState<'全部' | ClassicCategory>('全部')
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
  const filteredBooks =
    category === '全部' ? books : books.filter((book) => categoryForBook(book) === category)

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

      <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {(['全部', ...CLASSIC_CATEGORIES] as const).map((item) => {
          const count =
            item === '全部'
              ? books.length
              : books.filter((book) => categoryForBook(book) === item).length
          return (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
              className={
                category === item
                  ? 'shrink-0 rounded-full border border-ink bg-ink px-3 py-1.5 text-[10px] font-medium text-paper-light'
                  : 'shrink-0 rounded-full border border-paper-line/80 bg-paper-light px-3 py-1.5 text-[10px] text-ink-soft'
              }
            >
              {item}
              <span className={category === item ? 'ml-1 text-paper-light/55' : 'ml-1 text-ink-faint'}>
                {count}
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-3 space-y-2.5">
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
                {book.author} · {dynastyForAuthor(book.author)} · {book.volumes} 卷
              </span>
              <span className="mt-0.5 block text-[10px] text-ink-faint">
                {book.paragraphs.toLocaleString('zh-CN')} 段 · {formatCharacters(book.characters)}
              </span>
              <span className="mt-1 inline-flex rounded-full bg-ink/[0.04] px-1.5 py-0.5 text-[8px] text-ink-soft">
                {categoryForBook(book)}
              </span>
            </span>

            <IconChevronRight className="h-4 w-4 shrink-0 text-ink-faint" />
          </Link>
        ))}

        {filteredBooks.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-paper-line bg-paper-light/60 px-4 py-8 text-center text-[11px] text-ink-faint">
            这个分类暂时没有书。
          </p>
        ) : null}
      </div>

      <div className="mt-5 flex items-start gap-2 rounded-2xl border border-jade/15 bg-jade-soft/40 px-3.5 py-3 text-[10px] leading-relaxed text-ink-soft">
        <IconInfo className="mt-0.5 h-4 w-4 shrink-0 text-jade" />
        <p>
          点击书目后按需加载正文，不占用背诵主包体积。原文保持古籍原貌，现代标点、排版与提要由本应用独立整理。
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
