import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { ClassicsAttribution } from '../components/ClassicsAttribution'
import { IconChevronLeft } from '../components/Icons'
import { findHits, highlightParts } from '../lib/caseBrowse'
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
  const [params] = useSearchParams()
  const [book, setBook] = useState<ClassicBookMeta | null>(null)
  const [paragraphs, setParagraphs] = useState<ClassicParagraph[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [currentHit, setCurrentHit] = useState(0)
  const markRefs = useRef<Array<HTMLElement | null>>([])
  const state = (location.state ?? {}) as ReaderState
  const query = params.get('q') ?? ''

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
  const paragraphHits = useMemo(
    () => (current?.section.paragraphs ?? []).map((paragraph) => findHits(paragraph, query)),
    [current, query],
  )
  const totalHits = paragraphHits.reduce((sum, hits) => sum + hits.length, 0)

  useEffect(() => {
    setCurrentHit(0)
  }, [sectionId, query])

  useEffect(() => {
    if (totalHits === 0) return
    const node = markRefs.current[Math.min(currentHit, totalHits - 1)]
    node?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [currentHit, totalHits])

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
  let hitIndex = 0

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
        {totalHits > 0 ? (
          <div className="mt-2 flex items-center justify-between rounded-xl bg-amber-soft/55 px-3 py-1.5 text-[10px] text-amber">
            <span>
              第 {Math.min(currentHit + 1, totalHits)}/{totalHits} 处
            </span>
            {totalHits > 1 ? (
              <span className="flex gap-1">
                <button
                  type="button"
                  aria-label="上一处命中"
                  disabled={currentHit <= 0}
                  onClick={() => setCurrentHit((value) => Math.max(0, value - 1))}
                  className="rounded-full bg-paper-light px-2 py-0.5 disabled:opacity-35"
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label="下一处命中"
                  disabled={currentHit >= totalHits - 1}
                  onClick={() => setCurrentHit((value) => Math.min(totalHits - 1, value + 1))}
                  className="rounded-full bg-paper-light px-2 py-0.5 disabled:opacity-35"
                >
                  ↓
                </button>
              </span>
            ) : null}
          </div>
        ) : null}
      </header>

      <main className="flex-1 px-5 pb-10 pt-4">
        <article className="font-serif text-[14px] leading-[2.05] text-ink">
          {section.paragraphs.map((paragraph, index) => (
            <p
              key={`${section.id}-${index}`}
              className="whitespace-pre-wrap"
              style={{ textIndent: '2em' }}
            >
              {highlightParts(paragraph, query).map((part, partIndex) => {
                if (!part.mark) return <span key={`text-${partIndex}`}>{part.text}</span>
                const index = hitIndex
                hitIndex += 1
                return (
                  <mark
                    key={`mark-${index}`}
                    ref={(node) => {
                      markRefs.current[index] = node
                    }}
                    className={
                      index === currentHit
                        ? 'rounded-sm bg-amber px-0.5 text-ink'
                        : 'rounded-sm bg-amber-soft px-0.5 text-ink'
                    }
                  >
                    {part.text}
                  </mark>
                )
              })}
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
