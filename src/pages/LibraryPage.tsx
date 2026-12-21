import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { StatusKey } from '../types'
import type { BookId } from '../data/books'
import { useStudy } from '../context/StudyContext'
import { useBooks } from '../context/BooksContext'
import { getLearnedCount, getStatusKey } from '../lib/scheduler'
import { relativeDueLabel } from '../lib/date'
import {
  loadStartPreference,
  normalizeStartNumber,
  saveStartPreference,
} from '../lib/sessionStart'
import { buildChapterPlan, findCurrentChapterIndex } from '../lib/chapterPlan'
import {
  clearCustomQueue,
  consumeCustomQueueExited,
  loadCustomQueue,
  type SavedCustomQueue,
} from '../lib/customQueueStorage'
import { cn } from '../lib/cn'
import { AppShell } from '../components/AppShell'
import { Disclaimer } from '../components/Disclaimer'
import { Seal } from '../components/Seal'
import { StatusPill } from '../components/StatusPill'
import { PinyinDictionaryDialog } from '../components/PinyinDictionaryDialog'
import { IconChevronRight, IconList, IconVolume } from '../components/Icons'

type FilterKey = 'all' | StatusKey

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'review', label: '待复习' },
  { key: 'familiar', label: '已背熟' },
  { key: 'fuzzy', label: '模糊' },
  { key: 'new', label: '未学' },
]

export function LibraryPage() {
  const { currentBook, chapters, clauses, books, selectBook } = useBooks()
  const [searchParams] = useSearchParams()
  const bookParam = searchParams.get('book')
  const clauseParam = searchParams.get('clause')
  const { data: shanghanData, isCustomCorpus, totalClauses: TOTAL_CLAUSES } = currentBook
  const { progress } = useStudy()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<FilterKey>('all')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [pinyinDictOpen, setPinyinDictOpen] = useState(false)
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null)
  const [highlightClause, setHighlightClause] = useState('')
  const [savedQueue, setSavedQueue] = useState<SavedCustomQueue | null>(() =>
    loadCustomQueue(currentBook.id),
  )
  const [exitNotice, setExitNotice] = useState(false)
  const now = new Date()
  const isChapterBook = currentBook.planUnit === 'chapter'
  const currentChapterIndex = findCurrentChapterIndex(chapters, progress) + 1
  const direction = loadStartPreference(currentBook.id).direction
  const orderParam = !isChapterBook && direction === 'desc' ? '&order=desc' : ''

  useEffect(() => {
    if (!consumeCustomQueueExited()) return
    setExitNotice(true)
    const timer = window.setTimeout(() => setExitNotice(false), 3500)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!bookParam || bookParam === currentBook.id) return
    if (books.some((book) => book.id === bookParam)) {
      selectBook(bookParam as BookId)
    }
  }, [bookParam, books, currentBook.id, selectBook])

  useEffect(() => {
    if (!clauseParam) return
    const timer = window.setTimeout(() => {
      const element = document.getElementById(`clause-${clauseParam}`)
      if (!element) return
      element.scrollIntoView({ block: 'center', behavior: 'smooth' })
      setHighlightClause(clauseParam)
      window.setTimeout(() => setHighlightClause(''), 2600)
    }, 280)
    return () => window.clearTimeout(timer)
  }, [clauseParam, currentBook.id])

  const itemIds = useMemo(() => clauses.map((item) => item.id), [])
  const learned = getLearnedCount(progress, itemIds)
  const validSavedQueue = useMemo(() => {
    if (!savedQueue) return null
    const available = new Set(itemIds)
    const ids = savedQueue.itemIds.filter((id) => available.has(id))
    if (ids.length === 0) return null
    return {
      ...savedQueue,
      itemIds: ids,
      index: Math.min(savedQueue.index, ids.length - 1),
    }
  }, [itemIds, savedQueue])

  const counts = useMemo(() => {
    const result: Record<FilterKey, number> = {
      all: clauses.length,
      new: 0,
      review: 0,
      fuzzy: 0,
      familiar: 0,
    }
    for (const clause of clauses) {
      result[getStatusKey(progress.items[clause.id], now)] += 1
    }
    return result
  }, [now, progress.items])

  const groups = useMemo(
    () =>
      chapters
        .map((chapter) => ({
          ...chapter,
          items: chapter.items.filter((item) =>
            filter === 'all' ? true : getStatusKey(progress.items[item.id], now) === filter,
          ),
        }))
        .filter((chapter) => chapter.items.length > 0),
    [filter, now, progress.items],
  )

  const selectedCount = selectedIds.size

  const toggleOne = (itemId: string, chapterId: string) => {
    setActiveChapterId(chapterId)
    setSelectedIds((previous) => {
      const next = new Set(previous)
      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)
      return next
    })
  }

  const selectCurrentChapter = () => {
    const chapterId =
      activeChapterId && groups.some((chapter) => chapter.id === activeChapterId)
        ? activeChapterId
        : groups[0]?.id
    const group = groups.find((chapter) => chapter.id === chapterId)
    if (!group) return
    setActiveChapterId(group.id)
    setSelectedIds((previous) => {
      const next = new Set(previous)
      group.items.forEach((item) => next.add(item.id))
      return next
    })
  }

  const clearSelection = () => {
    setSelectedIds(new Set())
    setActiveChapterId(null)
  }

  const changeFilter = (nextFilter: FilterKey) => {
    setFilter(nextFilter)
    setSelectedIds(new Set())
    setActiveChapterId(null)
  }

  const startCustom = () => {
    const ids = clauses.filter((item) => selectedIds.has(item.id)).map((item) => item.id)
    if (ids.length === 0) return
    if (!isChapterBook && direction === 'desc') ids.reverse()
    clearCustomQueue(currentBook.id)
    setSavedQueue(null)
    navigate(`/recite?mode=custom&ids=${ids.join(',')}`)
  }

  const continueSaved = () => {
    if (!validSavedQueue) return
    navigate(
      `/recite?mode=custom&ids=${validSavedQueue.itemIds.join(',')}&index=${validSavedQueue.index}`,
    )
  }

  const discardSaved = () => {
    clearCustomQueue(currentBook.id)
    setSavedQueue(null)
  }

  return (
    <AppShell>
      <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-6">
        <div>
          <p className="text-[9px] tracking-[0.3em] text-ink-faint">LIBRARY</p>
          <h1 className="mt-0.5 font-serif text-[24px] font-semibold tracking-wide text-ink">
            经文库
          </h1>
          <p className="mt-1 text-[11px] text-ink-faint">
            《{currentBook.title}》 · {chapters.length} 篇 · 共 {TOTAL_CLAUSES} 条 · 已背{' '}
            {learned} 条
          </p>
          {isChapterBook ? (
            <p className="mt-1 text-[10px] font-medium text-cinnabar">
              当前进度：正在背 第 {currentChapterIndex || 1} 篇
            </p>
          ) : null}
        </div>
        <div className="flex flex-col items-end gap-2">
          <Seal char="藏" size="md" />
          <button
            type="button"
            onClick={() => setPinyinDictOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border border-paper-line bg-paper-light px-2.5 py-1 text-[10px] text-ink-soft transition hover:border-cinnabar/30 hover:text-cinnabar"
          >
            <IconVolume className="h-3 w-3" />
            读音词典
          </button>
        </div>
      </header>

      {exitNotice ? (
        <div className="mx-5 mt-2 rounded-xl border border-jade/20 bg-jade-soft px-4 py-2.5 text-[11px] text-jade animate-fade-in">
          已退出自选背诵，进度已保存
        </div>
      ) : null}

      <main className="flex-1 pb-40">
        {validSavedQueue ? (
          <section className="mb-3 px-5">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-cinnabar/20 bg-cinnabar-soft/35 px-4 py-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-ink">上次自选背诵未完成</p>
                <p className="mt-0.5 text-[10px] text-ink-faint">
                  共 {validSavedQueue.itemIds.length} 条 · 背到第 {validSavedQueue.index + 1} 条
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={discardSaved}
                  className="rounded-full px-2 py-1 text-[10px] text-ink-faint"
                >
                  清除
                </button>
                <button
                  type="button"
                  onClick={continueSaved}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full bg-cinnabar px-3 text-[10px] font-medium text-paper-light"
                >
                  继续
                  <IconChevronRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </section>
        ) : null}
        <section className="px-5">
          <div className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3.5 shadow-card">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
                <IconList className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">
                  勾选多条，组成正式自选队列
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-faint">
                  自选背诵会完整走一遍现有卡片流程，三档自评真实写入进度和复习排期。
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-paper-line/60 pt-2.5">
              <p className="truncate text-[10px] text-ink-faint">
                {isCustomCorpus
                  ? '自定义词库'
                  : currentBook.isMock
                    ? '示例词库'
                    : '默认词库'}{' '}
                · {shanghanData.source}
              </p>
              {isCustomCorpus ? (
                <span className="shrink-0 rounded-full bg-jade-soft px-2 py-0.5 text-[9px] font-medium text-jade">
                  自定义
                </span>
              ) : currentBook.isMock ? (
                <span className="shrink-0 rounded-full bg-amber-soft px-2 py-0.5 text-[9px] font-medium text-amber">
                  示例
                </span>
              ) : null}
            </div>
          </div>
        </section>

        <section className="mt-4 px-5">
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((item) => {
              const active = filter === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => changeFilter(item.key)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border px-3 text-[11px] transition',
                    active
                      ? 'border-ink bg-ink text-paper-light'
                      : 'border-paper-line/80 bg-paper-light text-ink-soft hover:border-cinnabar/30',
                  )}
                >
                  {item.label}
                  <span className={cn('tabular-nums', active ? 'text-paper-light/55' : 'text-ink-faint')}>
                    {counts[item.key]}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <div className="mt-4 space-y-5 px-5">
          {groups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-paper-line bg-paper-light/50 px-5 py-12 text-center">
              <p className="font-serif text-lg text-ink-soft">没有符合条件的条文</p>
              <p className="mt-1.5 text-[11px] text-ink-faint">换一个状态筛选看看。</p>
            </div>
          ) : (
            groups.map((chapter) => (
              <section key={chapter.id}>
                <div className="mb-2 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-serif text-[17px] font-semibold text-ink">
                      {chapter.title}
                    </h2>
                    <p className="mt-0.5 text-[10px] text-ink-faint">
                      {chapter.items.length} 条
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] text-ink-faint">点按去背诵</span>
                </div>

                <div className="divide-y divide-paper-line/60 overflow-hidden rounded-2xl border border-paper-line/80 bg-paper-light shadow-card">
                  {chapter.items.map((item) => {
                    const itemProgress = progress.items[item.id]
                    const status = getStatusKey(itemProgress, now)
                    const selected = selectedIds.has(item.id)
                    const globalIndex = clauses.findIndex((clause) => clause.id === item.id)
                    const chapterNumber = chapters.findIndex((entry) => entry.id === chapter.id) + 1
                    const chapterPlan = isChapterBook
                      ? buildChapterPlan({
                          chapters,
                          clauses,
                          progress,
                          mode: progress.settings.chapterPlanMode ?? 'whole',
                          splitDays: progress.settings.chapterSplitDays ?? 3,
                          startChapter: chapterNumber,
                        })
                      : null
                    const target = isChapterBook
                      ? `/recite?mode=new&count=${chapterPlan?.count ?? 1}&start=${
                          (chapterPlan?.startClauseIndex ?? Math.max(0, globalIndex)) + 1
                        }`
                      : `/recite?mode=new&count=${progress.settings.sessionSize}&start=${encodeURIComponent(
                          item.number,
                        )}${orderParam}`
                    const preferenceNumber = isChapterBook
                      ? chapterNumber
                      : normalizeStartNumber(item.number, TOTAL_CLAUSES)
                    return (
                      <div
                        key={item.id}
                        id={`clause-${item.id}`}
                        className={cn(
                          'flex items-start gap-2 px-3 py-3.5 transition-colors',
                          selected && 'bg-cinnabar-soft/25',
                          highlightClause === item.id && 'bg-amber-soft/60 ring-1 ring-amber/35',
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleOne(item.id, chapter.id)}
                          aria-label={`选择第 ${item.number} 条：${item.original.slice(0, 20)}`}
                          className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-paper-line accent-cinnabar"
                        />
                        <Link
                          to={target}
                          onClick={() => {
                            saveStartPreference(currentBook.id, {
                              mode: 'custom',
                              number: preferenceNumber,
                              direction,
                            })
                          }}
                          className="group flex min-w-0 flex-1 items-start gap-3"
                        >
                          <span className="mt-0.5 w-6 shrink-0 text-right font-serif text-sm font-semibold tabular-nums text-cinnabar/70">
                            {item.number}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-[12px] leading-relaxed text-ink-soft">
                              {item.original}
                            </p>
                            <p className="mt-1 text-[10px] text-ink-faint">
                              {itemProgress
                                ? `自评 ${itemProgress.reviewCount} 次 · 下次 ${relativeDueLabel(itemProgress.nextReviewAt, now)}`
                                : '尚未开始 · 点按直接学习'}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <StatusPill status={status} />
                            <IconChevronRight className="h-3.5 w-3.5 text-ink-faint/50 transition group-hover:translate-x-0.5" />
                          </div>
                        </Link>
                      </div>
                    )
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        <div className="px-5">
          <Disclaimer />
        </div>
      </main>
      <div className="fixed inset-x-0 bottom-[calc(62px+env(safe-area-inset-bottom))] z-20">
        <div className="mx-auto w-full max-w-[560px] px-3 pb-2">
          <div className="rounded-2xl border border-paper-line/80 bg-paper-light/95 p-3 shadow-lift backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink" aria-live="polite">
                已选 <span className="font-serif text-base text-cinnabar">{selectedCount}</span> 条
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={selectCurrentChapter}
                  disabled={groups.length === 0}
                  className="rounded-full border border-paper-line bg-paper px-2.5 py-1 text-[10px] text-ink-soft transition disabled:cursor-not-allowed disabled:opacity-40"
                >
                  全选当前篇
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  disabled={selectedCount === 0}
                  className="rounded-full px-2 py-1 text-[10px] text-ink-faint transition disabled:opacity-40"
                >
                  清空选择
                </button>
              </div>
            </div>
            {selectedCount > 50 ? (
              <p className="mt-1 text-[10px] text-amber">一次背太多容易疲劳哦</p>
            ) : null}
            <button
              type="button"
              onClick={startCustom}
              disabled={selectedCount === 0}
              className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-cinnabar px-4 text-xs font-medium text-paper-light shadow-seal transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-35"
            >
              开始自选背诵
              <IconChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <PinyinDictionaryDialog
        open={pinyinDictOpen}
        onClose={() => setPinyinDictOpen(false)}
      />
    </AppShell>
  )
}
