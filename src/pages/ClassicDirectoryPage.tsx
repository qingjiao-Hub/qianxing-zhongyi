import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { ClassicsAttribution } from '../components/ClassicsAttribution'
import { IconChevronLeft, IconChevronRight, IconSearch } from '../components/Icons'
import {
  dynastyForBook,
  formatCharacters,
  groupClassicVolumes,
  loadClassicBook,
  rememberClassicDirectory,
  takeClassicDirectory,
  type ClassicBookMeta,
  type ClassicParagraph,
} from '../lib/classics'

interface DirectoryState {
  from?: string
  expandedVolume?: string
  scrollY?: number
}

export function ClassicDirectoryPage() {
  const { sourceId = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [book, setBook] = useState<ClassicBookMeta | null>(null)
  const [paragraphs, setParagraphs] = useState<ClassicParagraph[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState('')
  const [sectionLimits, setSectionLimits] = useState<Record<string, number>>({})
  const [volumeLimit, setVolumeLimit] = useState(60)
  const SECTION_PAGE = 80
  const VOLUME_PAGE = 60

  const sourcePath = location.pathname + location.search
  const volumes = useMemo(() => groupClassicVolumes(paragraphs), [paragraphs])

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

  useEffect(() => {
    setSectionLimits({})
    setVolumeLimit(60)
  }, [sourceId])

  useEffect(() => {
    if (volumes.length === 0) return
    const state = (location.state ?? {}) as DirectoryState
    const saved = takeClassicDirectory(sourcePath)
    const target =
      state.expandedVolume ??
      saved?.expandedVolume ??
      ''
    const targetIndex = volumes.findIndex((volume) => volume.id === target)
    setExpanded(targetIndex >= 0 ? target : '')
    if (targetIndex >= 0) {
      setVolumeLimit((current) => Math.max(current, targetIndex + 1, VOLUME_PAGE))
    }
    const y = state.scrollY ?? saved?.scrollY
    if (typeof y === 'number') {
      requestAnimationFrame(() => window.scrollTo(0, y))
    }
  }, [volumes, sourcePath, location.state])

  const openSection = (volumeId: string, sectionId: string) => {
    rememberClassicDirectory(sourcePath, {
      expandedVolume: volumeId,
      scrollY: window.scrollY,
    })
    navigate(`/classics/${encodeURIComponent(sourceId)}/${sectionId}`, {
      state: {
        from: sourcePath,
        expandedVolume: volumeId,
        scrollY: window.scrollY,
      },
    })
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

  if (error || !book) {
    return (
      <AppShell showNav={false}>
        <header className="px-4 pt-4">
          <Link
            to="/classics"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回典籍列表"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
        </header>
        <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <p className="font-serif text-[17px] text-ink">这本典籍暂时打不开</p>
          <p className="mt-2 text-[10px] text-ink-faint">{error}</p>
          <Link to="/classics" className="mt-4 rounded-full bg-cinnabar px-4 py-2 text-[10px] text-paper-light">
            返回典籍列表
          </Link>
        </main>
      </AppShell>
    )
  }

  const sectionCount = volumes.reduce((sum, volume) => sum + volume.sections.length, 0)

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/classics')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回典籍列表"
          >
            <IconChevronLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-serif text-[18px] font-semibold text-ink">{book.book_name}</h1>
            <p className="mt-0.5 truncate text-[9px] text-ink-faint">
              {book.author} · {dynastyForBook(book)}
            </p>
          </div>
          <Link
            to="/classics/search"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="典籍全文查找"
          >
            <IconSearch className="h-4 w-4" />
          </Link>
        </div>
        <p className="mt-2 text-[9px] text-ink-faint">
          {volumes.length} 卷 · {sectionCount} 节 · {book.paragraphs.toLocaleString('zh-CN')} 段 · {formatCharacters(book.characters)}
        </p>
      </header>

      <main className="flex-1 px-4 pb-8 pt-3">
        <div className="space-y-2">
          {volumes.slice(0, volumeLimit).map((volume) => {
            const open = volume.id === expanded
            const limit = sectionLimits[volume.id] ?? SECTION_PAGE
            const shownSections = volume.sections.slice(0, limit)
            return (
              <section
                key={volume.id}
                className="overflow-hidden rounded-2xl border border-paper-line/80 bg-paper-light shadow-card"
              >
                <button
                  type="button"
                  onClick={() => setExpanded(open ? '' : volume.id)}
                  aria-expanded={open}
                  className="flex w-full items-center gap-2 px-4 py-3 text-left"
                >
                  <span className="min-w-0 flex-1 font-serif text-[14px] font-semibold text-ink">
                    {volume.title}
                  </span>
                  <span className="text-[9px] text-ink-faint">
                    {volume.sections.length} 节 · {volume.paragraphCount} 段
                  </span>
                  <IconChevronRight
                    className={`h-3.5 w-3.5 shrink-0 text-ink-faint transition-transform ${open ? 'rotate-90' : ''}`}
                  />
                </button>
                {open ? (
                  <div className="border-t border-paper-line/60 px-2 pb-2">
                    {shownSections.map((section) => (
                      <button
                        key={section.id}
                        type="button"
                        onClick={() => openSection(volume.id, section.id)}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-paper"
                      >
                        <span className="min-w-0 flex-1 truncate font-serif text-[12px] text-ink-soft">
                          {section.title}
                        </span>
                        <span className="shrink-0 text-[9px] text-ink-faint">
                          {section.paragraphs.length} 段
                        </span>
                      </button>
                    ))}
                    {volume.sections.length > limit ? (
                      <button
                        type="button"
                        onClick={() =>
                          setSectionLimits((current) => ({
                            ...current,
                            [volume.id]: limit + SECTION_PAGE,
                          }))
                        }
                        className="mt-1 w-full rounded-full border border-paper-line bg-paper px-3 py-2 text-[10px] text-ink-soft"
                      >
                        加载更多（已显示 {limit}/{volume.sections.length} 节）
                      </button>
                    ) : null}
                    {volume.sections.length > SECTION_PAGE ? (
                      <Link
                        to="/classics/search"
                        className="mt-1 block rounded-full px-3 py-1.5 text-center text-[9px] text-ink-faint"
                      >
                        篇幅较大？用全文查找直接定位
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </section>
            )
          })}
        </div>
        {volumes.length > volumeLimit ? (
          <button
            type="button"
            onClick={() => setVolumeLimit((current) => current + VOLUME_PAGE)}
            className="mt-2 w-full rounded-full border border-paper-line bg-paper px-3 py-2 text-[10px] text-ink-soft"
          >
            加载更多卷（已显示 {volumeLimit}/{volumes.length} 卷）
          </button>
        ) : null}
        <ClassicsAttribution />
      </main>
    </AppShell>
  )
}
