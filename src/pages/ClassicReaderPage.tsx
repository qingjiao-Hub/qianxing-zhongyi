import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  dynastyForBook,
  fetchClassicBook,
  fetchClassicsManifest,
  formatCharacters,
  groupClassicVolumes,
  type ClassicBookMeta,
  type ClassicParagraph,
  type ClassicVolume,
} from '../lib/classics'
import {
  loadClassicBookIndex,
  locateClassicAnchor,
  parseClassicAnchor,
  type ClassicAnchorLocation,
  type ClassicSegment,
} from '../lib/classicSearch'
import { classicSourceIdsFor } from '../lib/citationTargets'
import { cn } from '../lib/cn'
import { AppShell } from '../components/AppShell'
import { ClassicsAttribution } from '../components/ClassicsAttribution'
import { IconAlert, IconChevronLeft, IconChevronRight, IconList, IconSparkle } from '../components/Icons'

const ANCHOR_TARGET_ID = 'classic-anchor-target'
const ANCHOR_TARGET_CLASS = 'rounded-lg bg-amber-soft/60 px-1.5 ring-1 ring-amber/30'

function VolumeOverview({
  volumes,
  onSelectVolume,
}: {
  volumes: ClassicVolume[]
  onSelectVolume: (volume: ClassicVolume) => void
}) {
  return (
    <div className="rounded-2xl border border-paper-line/70 bg-paper-light px-4 py-4 shadow-card">
      <div className="flex items-end justify-between gap-3 border-b border-paper-line/60 pb-2.5">
        <div>
          <h2 className="font-serif text-lg font-semibold text-ink">目录</h2>
          <p className="mt-0.5 text-[10px] text-ink-faint">选择一卷开始阅读，仅渲染所选卷内容</p>
        </div>
        <span className="shrink-0 text-[9px] text-ink-faint">{volumes.length} 卷</span>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {volumes.map((volume) => (
          <button
            key={volume.id}
            type="button"
            onClick={() => onSelectVolume(volume)}
            className="flex items-center justify-between gap-2 rounded-xl border border-paper-line/60 bg-paper px-3 py-2.5 text-left transition hover:border-cinnabar/30"
          >
            <span className="min-w-0">
              <span className="block truncate font-serif text-[13px] font-medium text-ink">
                {volume.title}
              </span>
              <span className="mt-0.5 block text-[9px] text-ink-faint">
                {volume.sections.length} 节 · {volume.paragraphCount} 段
              </span>
            </span>
            <IconChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-faint" />
          </button>
        ))}
      </div>
    </div>
  )
}

function VolumeDirectory({
  volumes,
  selectedId,
  expandedId,
  onSelectVolume,
  onSelectSection,
}: {
  volumes: ClassicVolume[]
  selectedId: string
  expandedId: string
  onSelectVolume: (volume: ClassicVolume) => void
  onSelectSection: (sectionId: string) => void
}) {
  return (
    <div className="space-y-1">
      {volumes.map((volume) => {
        const selected = volume.id === selectedId
        const expanded = volume.id === expandedId
        return (
          <div key={volume.id}>
            <button
              type="button"
              onClick={() => onSelectVolume(volume)}
              className={cn(
                'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[11px] transition',
                selected
                  ? 'bg-cinnabar-soft/60 font-medium text-cinnabar'
                  : 'text-ink-soft hover:bg-ink/[0.04]',
              )}
            >
              <span className="min-w-0 truncate">{volume.title}</span>
              <span className="flex shrink-0 items-center gap-1 text-[9px] text-ink-faint">
                {volume.paragraphCount}
                <IconChevronRight
                  className={cn('h-3 w-3 transition-transform', expanded && 'rotate-90')}
                />
              </span>
            </button>
            {expanded ? (
              <div className="mb-1 ml-2 space-y-0.5 border-l border-paper-line/70 pl-2">
                {volume.sections.map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => onSelectSection(section.id)}
                    className="block w-full truncate rounded px-2 py-1 text-left text-[10px] text-ink-faint transition hover:bg-ink/[0.04] hover:text-ink-soft"
                  >
                    {section.title}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

export function ClassicReaderPage() {
  const { sourceId } = useParams()
  const [searchParams] = useSearchParams()
  // 从 AI 导师的「参考原文」跳转时带 ?anchor=<bookId>#<ref>，用于定位到具体段落。
  const anchorParam = searchParams.get('anchor') ?? ''
  const [book, setBook] = useState<ClassicBookMeta | null>(null)
  const [paragraphs, setParagraphs] = useState<ClassicParagraph[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedVolumeId, setSelectedVolumeId] = useState('')
  const [expandedVolumeId, setExpandedVolumeId] = useState('')
  const [directoryOpen, setDirectoryOpen] = useState(false)
  const [anchorTarget, setAnchorTarget] = useState<ClassicAnchorLocation | null>(null)
  const appliedAnchor = useRef('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    setBook(null)
    setParagraphs([])
    setSelectedVolumeId('')
    setExpandedVolumeId('')
    setDirectoryOpen(false)
    setAnchorTarget(null)
    appliedAnchor.current = ''

    async function load() {
      const manifest = await fetchClassicsManifest(controller.signal)
      // 索引书 id（shanghan 等）与阅读器 source_id（SHSRC0055 等）不一致时按对照表回退。
      const candidates = classicSourceIdsFor(sourceId ?? '')
      let meta: ClassicBookMeta | undefined
      for (const candidate of candidates) {
        meta = manifest.books.find(
          (entry) => entry.source_id === candidate || entry.id === candidate,
        )
        if (meta) break
      }
      if (!meta) throw new Error('没有找到这本典籍')
      const files = meta.files && meta.files.length > 0 ? meta.files : [meta.file]
      const chunks = await Promise.all(files.map((file) => fetchClassicBook(file, controller.signal)))
      setBook(meta)
      setParagraphs(chunks.flat())
    }

    load()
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
  const volume = volumes.find((entry) => entry.id === selectedVolumeId)
  const expandedVolume = volumes.find((entry) => entry.id === expandedVolumeId) ?? volumes[0]
  const volumeIndex = volume ? volumes.findIndex((entry) => entry.id === volume.id) : -1

  useEffect(() => {
    if (volumes.length === 0) return
    setExpandedVolumeId((current) => current || volumes[0].id)
  }, [volumes])

  // 解析 ?anchor=：能从索引找回片段就展开对应卷并高亮段落，找不到就退化为第一卷顶部。
  useEffect(() => {
    if (!anchorParam || volumes.length === 0) return
    const key = `${sourceId ?? ''}|${anchorParam}`
    if (appliedAnchor.current === key) return
    appliedAnchor.current = key
    let cancelled = false

    const applyAnchor = async () => {
      const parsed = parseClassicAnchor(anchorParam)
      let segment: ClassicSegment | undefined
      if (parsed) {
        const bookIndex = await loadClassicBookIndex(parsed.bookId)
        segment =
          bookIndex?.segments.find((item) => item.anchor === anchorParam) ??
          (parsed.ref ? bookIndex?.segments.find((item) => item.ref === parsed.ref) : undefined)
      }
      if (cancelled) return

      const location = segment ? locateClassicAnchor(volumes, segment) : null
      if (location) {
        setAnchorTarget(location)
        setExpandedVolumeId(volumes[location.volumeIndex].id)
        setSelectedVolumeId(volumes[location.volumeIndex].id)
        setDirectoryOpen(false)
        return
      }
      setAnchorTarget(null)
      setExpandedVolumeId(volumes[0].id)
      setSelectedVolumeId(volumes[0].id)
      window.scrollTo({ top: 0, behavior: 'auto' })
    }

    void applyAnchor()
    return () => {
      cancelled = true
      // StrictMode 下 effect 会执行两次，清理时放开守卫让第二次重新定位。
      if (appliedAnchor.current === key) appliedAnchor.current = ''
    }
  }, [anchorParam, sourceId, volumes])

  // 目标段落渲染出来后再滚动，避免卷切换前的空转。
  useEffect(() => {
    if (!anchorTarget) return
    const timer = window.setTimeout(() => {
      const section = volumes[anchorTarget.volumeIndex]?.sections[anchorTarget.sectionIndex]
      const targetId =
        anchorTarget.paragraphIndex >= 0 ? ANCHOR_TARGET_ID : (section?.id ?? '')
      const element = targetId ? document.getElementById(targetId) : null
      if (element) element.scrollIntoView({ block: 'center', behavior: 'smooth' })
      else window.scrollTo({ top: 0, behavior: 'auto' })
    }, 180)
    return () => window.clearTimeout(timer)
  }, [anchorTarget, volumes, selectedVolumeId])

  const chooseVolume = (next: ClassicVolume) => {
    setSelectedVolumeId(next.id)
    setExpandedVolumeId(next.id)
    setDirectoryOpen(false)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  const scrollToSection = (sectionId: string) => {
    setDirectoryOpen(false)
    if (!volume && expandedVolume) {
      setSelectedVolumeId(expandedVolume.id)
    }
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }, 80)
  }

  if (loading) {
    return (
      <AppShell showNav={false}>
        <div className="flex flex-1 items-center justify-center">
          <span className="h-7 w-7 animate-spin rounded-full border-2 border-paper-line border-t-cinnabar" />
        </div>
        <ClassicsAttribution />
      </AppShell>
    )
  }

  if (error || !book || volumes.length === 0) {
    return (
      <AppShell showNav={false}>
        <header className="px-5 pt-5">
          <Link
            to="/books?tab=classics"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回医家典籍"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
        </header>
        <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <IconAlert className="h-8 w-8 text-cinnabar/60" />
          <h1 className="mt-4 font-serif text-xl font-semibold text-ink">典籍暂时无法打开</h1>
          <p className="mt-2 max-w-[260px] text-[11px] leading-relaxed text-ink-faint">{error}</p>
          <Link
            to="/books?tab=classics"
            className="mt-5 rounded-full bg-cinnabar px-5 py-2.5 text-xs text-paper-light"
          >
            返回医家典籍
          </Link>
        </main>
        <ClassicsAttribution />
      </AppShell>
    )
  }

  return (
    <AppShell showNav={false}>
      <header className="px-5 pb-3 pt-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/books?tab=classics"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回医家典籍"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 text-center">
            <p className="text-[9px] tracking-[0.24em] text-ink-faint">医家典籍</p>
            <h1 className="mt-0.5 truncate font-serif text-lg font-semibold text-ink">
              {book.book_name}
            </h1>
            <p className="mt-0.5 truncate text-[10px] text-ink-faint">
              {book.author} · {dynastyForBook(book)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const selection = window.getSelection()?.toString().trim()
              window.dispatchEvent(
                new CustomEvent('dsh-open-ai', {
                  detail: {
                    bookTitle: book.book_name,
                    author: book.author,
                    volume: volume?.title,
                    selection: selection || undefined,
                  },
                }),
              )
            }}
            aria-label="问 AI 关于这一页"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-cinnabar/25 bg-cinnabar-soft/45 text-cinnabar"
          >
            <IconSparkle className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 px-5 pb-16">
        {book.no_punctuation ? (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber/25 bg-amber-soft/60 px-3 py-2.5 text-[10px] leading-relaxed text-amber">
            <IconAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            古籍原貌无标点，建议配合诵读
          </div>
        ) : null}

        <div className="flex items-start gap-4">
          <aside className="sticky top-4 hidden max-h-[calc(100dvh-160px)] w-48 shrink-0 overflow-y-auto rounded-2xl border border-paper-line/70 bg-paper-light p-2.5 shadow-card lg:block">
            <p className="mb-1.5 flex items-center gap-1.5 px-1.5 text-[9px] tracking-[0.18em] text-ink-faint">
              <IconList className="h-3.5 w-3.5" />
              目录
            </p>
            <VolumeDirectory
              volumes={volumes}
              selectedId={volume?.id ?? ''}
              expandedId={expandedVolume?.id ?? ''}
              onSelectVolume={chooseVolume}
              onSelectSection={scrollToSection}
            />
          </aside>

          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setDirectoryOpen((open) => !open)}
              className="mb-3 flex w-full items-center justify-between gap-2 rounded-xl border border-paper-line/80 bg-paper-light px-3 py-2.5 text-left lg:hidden"
            >
              <span className="flex min-w-0 items-center gap-2 text-[11px] text-ink-soft">
                <IconList className="h-4 w-4 shrink-0 text-cinnabar" />
                <span className="truncate">目录 · {volume?.title ?? '选择卷目'}</span>
              </span>
              <IconChevronRight
                className={cn('h-4 w-4 shrink-0 text-ink-faint transition-transform', directoryOpen && 'rotate-90')}
              />
            </button>

            {directoryOpen ? (
              <div className="mb-3 max-h-[45dvh] overflow-y-auto rounded-2xl border border-paper-line/70 bg-paper-light p-2.5 shadow-card lg:hidden">
                <VolumeDirectory
                  volumes={volumes}
                  selectedId={volume?.id ?? ''}
                  expandedId={expandedVolume?.id ?? ''}
                  onSelectVolume={chooseVolume}
                  onSelectSection={scrollToSection}
                />
              </div>
            ) : null}

            {volume ? (
              <div className="rounded-2xl border border-paper-line/70 bg-paper-light px-4 py-4 shadow-card">
              <div className="flex items-end justify-between gap-3 border-b border-paper-line/60 pb-2.5">
                <h2 className="font-serif text-lg font-semibold text-ink">{volume.title}</h2>
                <span className="shrink-0 text-[9px] text-ink-faint">
                  {volume.paragraphCount} 段 · {formatCharacters(
                    paragraphs
                      .filter((item) => (item.volume?.trim() || '正文') === volume.title)
                      .reduce((sum, item) => sum + item.paragraph.length, 0),
                  )}
                </span>
              </div>

              <div className="mt-3 space-y-5">
                {volume.sections.map((section, sectionIndex) => (
                  <section key={section.id} id={section.id} className="scroll-mt-4">
                    {section.title !== '正文' || volume.sections.length > 1 ? (
                      <h3 className="mb-1.5 font-serif text-sm font-semibold text-cinnabar">
                        {section.title}
                      </h3>
                    ) : null}
                    <div className="space-y-2.5">
                      {section.paragraphs.map((paragraph, index) => {
                        const isAnchorTarget =
                          anchorTarget !== null &&
                          anchorTarget.volumeIndex === volumeIndex &&
                          anchorTarget.sectionIndex === sectionIndex &&
                          anchorTarget.paragraphIndex === index
                        return (
                          <p
                            key={`${section.id}-${index}`}
                            id={isAnchorTarget ? ANCHOR_TARGET_ID : undefined}
                            className={cn(
                              'whitespace-pre-wrap font-serif text-[15px] leading-[1.95] text-ink',
                              book.no_punctuation ? 'tracking-wide' : 'text-justify',
                              isAnchorTarget && ANCHOR_TARGET_CLASS,
                            )}
                          >
                            {paragraph}
                          </p>
                        )
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </div>
            ) : (
              <VolumeOverview volumes={volumes} onSelectVolume={chooseVolume} />
            )}
          </div>
        </div>
      </main>

      <ClassicsAttribution />
    </AppShell>
  )
}
