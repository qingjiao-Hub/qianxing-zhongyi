import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { ClassicsAttribution } from '../components/ClassicsAttribution'
import { IconChevronLeft } from '../components/Icons'
import {
  dynastyForBook,
  findClassicSection,
  flattenClassicSections,
  groupClassicVolumes,
  loadClassicBook,
  type ClassicBookMeta,
  type ClassicParagraph,
} from '../lib/classics'

interface ReaderState {
  from?: string
  expandedVolume?: string
  scrollY?: number
}

export function ClassicSectionPage() {
  const { sourceId = '', sectionId = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [book, setBook] = useState<ClassicBookMeta | null>(null)
  const [paragraphs, setParagraphs] = useState<ClassicParagraph[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const state = (location.state ?? {}) as ReaderState

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    setBook(null)
    setParagraphs([])
    loadClassicBook(sourceId, controller.signal)
      .then(({ book: nextBook, paragraphs: nextParagraphs }) => {
        setBook(nextBook)
        setParagraphs(nextParagraphs)
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        setError(reason instanceof Error ? reason.message : '典籍加载失败')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [sourceId])

  const volumes = useMemo(() => groupClassicVolumes(paragraphs), [paragraphs])
  const flat = useMemo(() => flattenClassicSections(volumes), [volumes])
  const current = useMemo(
    () => findClassicSection(volumes, sectionId),
    [volumes, sectionId],
  )
  const currentIndex = current?.index ?? -1
  const previous = currentIndex > 0 ? flat[currentIndex - 1] : null
  const next = currentIndex >= 0 && currentIndex < flat.length - 1 ? flat[currentIndex + 1] : null

  const back = () => {
    if (state.from) {
      navigate(state.from, {
        state: {
          expandedVolume: state.expandedVolume,
          scrollY: state.scrollY,
        },
      })
      return
    }
    navigate(`/classics/${encodeURIComponent(sourceId)}`)
  }

  if (loading) {
    return (
      <AppShell showNav={false}>
        <div className="flex flex-1 items-center justify-center">
          <span className="h-7 w-7 animate-spin rounded-full border-2 border-paper-line border-t-cinnabar" />
        </div>
      </AppShell>
    )
  }

  if (error || !book || !current) {
    return (
      <AppShell showNav={false}>
        <header className="px-4 pt-4">
          <button
            type="button"
            onClick={back}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回目录"
          >
            <IconChevronLeft className="h-4 w-4" />
          </button>
        </header>
        <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <p className="font-serif text-[17px] text-ink">这一节暂时打不开</p>
          <p className="mt-2 text-[10px] text-ink-faint">{error || '没有找到这一节'}</p>
          <button
            type="button"
            onClick={back}
            className="mt-4 rounded-full bg-cinnabar px-4 py-2 text-[10px] text-paper-light"
          >
            回目录
          </button>
        </main>
      </AppShell>
    )
  }

  const section = current.section
  const characters = section.paragraphs.reduce((sum, paragraph) => sum + paragraph.length, 0)

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-start gap-2">
          <button
            type="button"
            onClick={back}
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回目录"
          >
            <IconChevronLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] text-ink-faint">{current.volume.title}</p>
            <h1 className="mt-0.5 font-serif text-[18px] font-semibold leading-snug text-ink">
              {section.title}
            </h1>
            <p className="mt-0.5 truncate text-[9px] text-ink-faint">
              {book.book_name} · {book.author} · {dynastyForBook(book)}
            </p>
          </div>
        </div>
        <p className="mt-2 text-[9px] text-ink-faint">
          {section.paragraphs.length} 段 · 约 {characters.toLocaleString('zh-CN')} 字
        </p>
      </header>

      <main className="flex-1 px-5 pb-10 pt-4">
        <article className="font-serif text-[14px] leading-[2.05] text-ink">
          {section.paragraphs.map((paragraph, index) => (
            <p
              key={`${section.id}-${index}`}
              className="whitespace-pre-wrap"
              style={{ textIndent: '2em' }}
            >
              {paragraph}
            </p>
          ))}
        </article>

        <div className="mt-6 flex items-center justify-between gap-2 border-t border-paper-line/60 pt-3">
          {previous ? (
            <Link
              to={`/classics/${encodeURIComponent(sourceId)}/${previous.section.id}`}
              state={location.state}
              className="min-w-0 flex-1 rounded-xl border border-paper-line bg-paper-light px-3 py-2 text-[10px] text-ink-soft"
            >
              ← 上一节
              <span className="mt-0.5 block truncate text-[9px] text-ink-faint">
                {previous.section.title}
              </span>
            </Link>
          ) : (
            <span className="flex-1" />
          )}
          {next ? (
            <Link
              to={`/classics/${encodeURIComponent(sourceId)}/${next.section.id}`}
              state={location.state}
              className="min-w-0 flex-1 rounded-xl border border-paper-line bg-paper-light px-3 py-2 text-right text-[10px] text-ink-soft"
            >
              下一节 →
              <span className="mt-0.5 block truncate text-[9px] text-ink-faint">
                {next.section.title}
              </span>
            </Link>
          ) : (
            <span className="flex-1" />
          )}
        </div>

        <div className="sticky bottom-3 mt-5 flex justify-end">
          <button
            type="button"
            onClick={back}
            className="rounded-full border border-paper-line bg-paper-light px-3 py-1.5 text-[10px] text-ink-soft shadow-card"
          >
            回目录
          </button>
        </div>

        <ClassicsAttribution />
      </main>
    </AppShell>
  )
}
