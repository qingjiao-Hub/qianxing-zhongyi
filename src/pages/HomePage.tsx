import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStudy } from '../context/StudyContext'
import { useMotto } from '../context/MottoContext'
import { useBooks } from '../context/BooksContext'
import {
  getDueCount,
  getLearnedCount,
  getNewItemIds,
  getStreak,
  getTodayCompleted,
} from '../lib/scheduler'
import { getYesterdayItemIds } from '../lib/history'
import { SITE_NAME } from '../lib/compliance'
import { consumeImportSuccess } from '../lib/corpusStorage'
import { formatMonthDay } from '../lib/date'
import { AppShell } from '../components/AppShell'
import { CustomQueueDrawer } from '../components/CustomQueueDrawer'
import { Disclaimer } from '../components/Disclaimer'
import { ImportCorpusDialog } from '../components/ImportCorpusDialog'
import { Modal } from '../components/Modal'
import { RangeSelector } from '../components/RangeSelector'
import { StartSelector } from '../components/StartSelector'
import { ChapterPlanSelector } from '../components/ChapterPlanSelector'
import { ProgressBar } from '../components/ProgressBar'
import { Seal } from '../components/Seal'
import { SettingsButton } from '../components/SettingsButton'
import { SectionHeading, StatTile } from '../components/UI'
import {
  loadStartPreference,
  normalizeStartNumber,
  saveStartPreference,
  type ReciteDirection,
  type StartMode,
} from '../lib/sessionStart'
import { takeSessionWindow } from '../lib/sessionOrder'
import { buildChapterPlan, findCurrentChapterIndex } from '../lib/chapterPlan'
import { clearCustomQueue } from '../lib/customQueueStorage'
import { cn } from '../lib/cn'
import {
  IconArrowRight,
  IconCalendar,
  IconCheck,
  IconChevronRight,
  IconFlame,
  IconList,
  IconUpload,
} from '../components/Icons'

export function HomePage() {
  const navigate = useNavigate()
  const { currentBook, chapters, clauses, clauseById } = useBooks()
  const { totalClauses: TOTAL_CLAUSES, data: shanghanData, isCustomCorpus } = currentBook
  const { progress, setSessionSize, setChapterPlan } = useStudy()
  const { motto } = useMotto()
  const [importOpen, setImportOpen] = useState(false)
  const [importNotice, setImportNotice] = useState('')
  const [reviewPrompt, setReviewPrompt] = useState<string[] | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [methodOpen, setMethodOpen] = useState(false)
  const [startMode, setStartMode] = useState<StartMode>(
    () => loadStartPreference(currentBook.id).mode,
  )
  const [startNumber, setStartNumber] = useState(
    () => loadStartPreference(currentBook.id).number,
  )
  const [direction, setDirection] = useState<ReciteDirection>(
    () => loadStartPreference(currentBook.id).direction,
  )
  const now = new Date()

  const isChapterBook = currentBook.planUnit === 'chapter'
  const chapterPlanMode = progress.settings.chapterPlanMode ?? 'whole'
  const chapterSplitDays = progress.settings.chapterSplitDays ?? 3
  const itemIds = clauses.map((item) => item.id)
  const learned = getLearnedCount(progress, itemIds)
  const due = getDueCount(now, progress, itemIds)
  const newIds = getNewItemIds(progress, itemIds)
  const yesterdayIds = getYesterdayItemIds(progress, itemIds, now)
  const todayDone = getTodayCompleted(progress.daily, now)
  const streak = getStreak(progress.daily, now)
  const size = progress.settings.sessionSize
  const defaultChapterIndex = findCurrentChapterIndex(chapters, progress) + 1
  const newChapterCount = chapters.filter((chapter) =>
    chapter.items.some((item) => !progress.items[item.id]),
  ).length
  const selectedChapter =
    startMode === 'custom'
      ? normalizeStartNumber(startNumber, chapters.length)
      : undefined
  const chapterPlan = isChapterBook
    ? buildChapterPlan({
        chapters,
        clauses,
        progress,
        mode: chapterPlanMode,
        splitDays: chapterSplitDays,
        startChapter: selectedChapter,
      })
    : null
  const normalizedStart = normalizeStartNumber(startNumber, TOTAL_CLAUSES)
  const defaultStartIds = newIds.slice(0, size)
  const customStartIds =
    startMode === 'custom'
      ? takeSessionWindow(
          itemIds,
          normalizedStart,
          size,
          isChapterBook ? 'asc' : direction,
        )
      : []
  const startIds = isChapterBook
    ? chapterPlan?.clauseIds ?? []
    : startMode === 'custom'
      ? customStartIds
      : defaultStartIds
  const startNumberDisplay = startIds[0]
    ? clauseById.get(startIds[0])?.number
    : undefined
  const defaultStartNumber = defaultStartIds[0]
    ? clauseById.get(defaultStartIds[0])?.number
    : undefined
  const startAvailable = isChapterBook
    ? chapterPlan?.count ?? 0
    : startMode === 'custom'
      ? direction === 'desc'
        ? normalizedStart
        : Math.max(0, TOTAL_CLAUSES - normalizedStart + 1)
      : newIds.length
  const rangeTitle =
    chapters.length === 1 ? chapters[0].title : `全部篇章（${chapters.length} 篇）`
  const heroScope = chapters.length === 1 ? chapters[0].shortTitle : `${chapters.length} 篇`
  const directionParam = !isChapterBook && direction === 'desc' ? '&order=desc' : ''

  useEffect(() => {
    const info = consumeImportSuccess()
    if (!info) return
    setImportNotice(`词库导入成功：${info.chapters} 篇 · ${info.count} 条`)
    window.setTimeout(() => setImportNotice(''), 5000)
  }, [])

  const dateLabel = `${formatMonthDay(now)} · ${new Intl.DateTimeFormat('zh-CN', {
    weekday: 'long',
  }).format(now)}`

  const primaryLabel =
    startIds.length > 0 ? '开始背诵' : due > 0 ? '开始复习' : '查看统计'

  const startNew = () => {
    if (isChapterBook) {
      if (!chapterPlan) return
      navigate(
        `/recite?mode=new&count=${chapterPlan.count}&start=${chapterPlan.startClauseIndex + 1}`,
      )
      return
    }
    const startParam = startMode === 'custom' ? `&start=${normalizedStart}` : ''
    const orderParam = direction === 'desc' ? '&order=desc' : ''
    navigate(`/recite?mode=new&count=${size}${startParam}${orderParam}`)
  }

  const handleStartChange = (mode: StartMode, nextNumber: number) => {
    const total = isChapterBook ? chapters.length : TOTAL_CLAUSES
    const normalized = normalizeStartNumber(nextNumber, total)
    setStartMode(mode)
    setStartNumber(normalized)
    saveStartPreference(currentBook.id, { mode, number: normalized, direction })
  }

  const handleDirectionChange = (next: ReciteDirection) => {
    if (next === direction) return
    setDirection(next)
    let nextMode = startMode
    let nextNumber = normalizedStart
    if (next === 'desc' && startMode === 'default') {
      // 倒序需要起点：默认进度时自动切到「指定条号」，起点取当前默认起始条
      nextMode = 'custom'
      nextNumber = normalizeStartNumber(
        defaultStartNumber ? Number(defaultStartNumber) : normalizedStart,
        TOTAL_CLAUSES,
      )
      setStartMode(nextMode)
      setStartNumber(nextNumber)
    }
    saveStartPreference(currentBook.id, {
      mode: nextMode,
      number: nextNumber,
      direction: next,
    })
  }

  const handleChapterPlan = (
    mode: typeof chapterPlanMode,
    splitDays: number,
  ) => {
    setChapterPlan(mode, splitDays)
  }

  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  const startCustomFromDrawer = (itemIds: string[]) => {
    const selected = new Set(itemIds)
    const ordered = clauses
      .filter((item) => selected.has(item.id))
      .map((item) => item.id)
    if (!isChapterBook && direction === 'desc') ordered.reverse()
    if (ordered.length === 0) return
    clearCustomQueue(currentBook.id)
    setDrawerOpen(false)
    navigate(`/recite?mode=custom&ids=${ordered.join(',')}`)
  }

  const handlePrimary = () => {
    if (startIds.length === 0) {
      navigate(due > 0 ? `/recite?mode=review${directionParam}` : '/stats')
      return
    }
    if (yesterdayIds.length > 0) {
      setReviewPrompt(yesterdayIds)
      return
    }
    startNew()
  }

  return (
    <AppShell>
      <header className="flex items-center justify-between gap-3 px-5 pb-2 pt-6">
        <div className="flex min-w-0 items-center gap-3">
          <Seal char={currentBook.sealChar} size="md" />
          <div className="min-w-0">
            <p className="truncate text-[9px] tracking-[0.3em] text-ink-faint">
              {SITE_NAME}
            </p>
            <h1 className="mt-0.5 truncate font-serif text-[22px] font-semibold tracking-wide text-ink">
              {currentBook.title}背诵
            </h1>
            <p className="mt-0.5 truncate text-[9px] tracking-wide text-cinnabar/70">
              {currentBook.version}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-paper-line/80 bg-paper-light px-2.5 py-1.5 text-[11px] text-ink-soft">
            <IconFlame className="h-3.5 w-3.5 text-cinnabar" />
            <span className="font-semibold tabular-nums text-ink">{streak}</span>
            <span className="text-ink-faint">天</span>
          </div>
          <SettingsButton />
        </div>
      </header>

      <main className="flex-1">
        {importNotice ? (
          <div className="mx-5 mt-3 rounded-xl border border-jade/20 bg-jade-soft px-4 py-2.5 text-xs text-jade animate-fade-in">
            {importNotice}
          </div>
        ) : null}

        {isChapterBook && chapterPlan ? (
          <div className="mx-5 mt-3 flex items-center justify-between gap-2 rounded-xl border border-cinnabar/15 bg-cinnabar-soft/40 px-3.5 py-2.5">
            <p className="min-w-0 truncate text-[11px] text-ink-soft">
              当前进度：正在背{' '}
              <span className="font-semibold text-cinnabar">
                第 {chapterPlan.chapterIndex} 篇
              </span>
              <span className="ml-1 text-ink-faint">《{chapterPlan.chapter.title}》</span>
            </p>
            <span className="shrink-0 text-[10px] text-ink-faint">
              {chapterPlanMode === 'whole'
                ? '整篇'
                : `第 ${chapterPlan.partIndex}/${chapterPlan.partCount} 天`}
            </span>
          </div>
        ) : null}

        <section className="relative mx-5 mt-3 overflow-hidden rounded-[2rem] bg-ink px-5 pb-5 pt-6 text-paper-light shadow-lift">
          <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full border border-paper-light/10" />
          <div className="pointer-events-none absolute -right-4 -top-8 h-36 w-36 rounded-full border border-cinnabar/35" />
          <span
            className="pointer-events-none absolute -bottom-7 right-3 select-none font-serif text-[92px] leading-none text-paper-light/[0.055]"
            aria-hidden="true"
          >
            {currentBook.sealChar}
          </span>

          <div className="relative">
            <p className="text-[10px] tracking-[0.28em] text-paper-light/55">
              {heroScope} · 今日
            </p>
            <h2 className="mt-2.5 font-serif text-[28px] font-semibold leading-[1.35] tracking-wide">
              先默背，
              <br />
              再与原文对照。
            </h2>
            <p className="mt-2 text-[11px] text-paper-light/55">
              {formatMonthDay(now)} · 今日已完成 {todayDone} 条
            </p>

            <div className="mt-5">
              <div className="flex items-end justify-between text-[11px] text-paper-light/60">
                <span>总进度</span>
                <span className="tabular-nums">
                  <span className="text-sm font-semibold text-paper-light">{learned}</span>
                  <span className="text-paper-light/45"> / {TOTAL_CLAUSES} 条</span>
                </span>
              </div>
              <ProgressBar
                value={learned}
                total={TOTAL_CLAUSES}
                className="mt-2 bg-paper-light/15"
              />
            </div>

            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={handlePrimary}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium tracking-wide text-paper-light shadow-seal transition active:scale-[0.99]"
              >
                {primaryLabel}
                {startIds.length > 0 ? (
                  <span className="rounded-full bg-paper-light/15 px-2 py-0.5 text-[10px] tabular-nums">
                    {isChapterBook
                      ? chapterPlanMode === 'whole'
                        ? '整篇'
                        : `第 ${chapterPlan?.partIndex}/${chapterPlan?.partCount} 天`
                      : `${startIds.length} 条`}
                  </span>
                ) : null}
                <IconArrowRight className="h-4 w-4 opacity-80" />
              </button>
              {due > 0 && startIds.length > 0 ? (
                <Link
                  to={`/recite?mode=review${directionParam}`}
                  className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full border border-paper-light/20 px-4 text-xs text-paper-light/80 transition hover:bg-paper-light/10"
                >
                  复习 {due}
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        <section className="mt-3 px-5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-cinnabar/20 bg-paper-light px-4 py-3.5 text-left shadow-card transition active:scale-[0.995]"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
                <IconList className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">自由勾选背诵</span>
                <span className="mt-0.5 block truncate text-[10px] text-ink-faint">
                  按篇展开，勾选任意条文组成正式自选队列
                </span>
              </span>
            </span>
            <IconChevronRight className="h-4 w-4 shrink-0 text-cinnabar" />
          </button>
        </section>

        <section className="mt-5 px-5">
          <div className="mb-2.5 flex items-end justify-between">
            <div>
              <h2 className="text-[15px] font-semibold tracking-wide text-ink">今日任务</h2>
              <p className="mt-0.5 text-xs text-ink-faint">{dateLabel}</p>
            </div>
            <span className="text-[10px] tracking-wide text-ink-faint">新背 · 复习 · 已完成</span>
          </div>
          <div className="grid grid-cols-3 divide-x divide-paper-line/70 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
            <StatTile
              label={isChapterBook ? '待新篇' : '待新背'}
              value={isChapterBook ? newChapterCount : newIds.length}
              unit={isChapterBook ? '篇' : '条'}
              hint={isChapterBook ? '按篇规划' : `每次 ${size} 条`}
              tone="ink"
              className="pr-3"
            />
            <StatTile
              label="待复习"
              value={due}
              unit="条"
              hint="到期条文"
              tone="cinnabar"
              className="px-3"
            />
            <StatTile
              label="已完成"
              value={todayDone}
              unit="条"
              hint="今天"
              tone="jade"
              className="pl-3"
            />
          </div>
        </section>

        <section className="mt-3 px-5">
          {due > 0 ? (
            <Link
              to={`/recite?mode=review${directionParam}`}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-cinnabar/20 bg-[#f8ece8] px-4 py-3.5 transition active:scale-[0.995]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cinnabar text-paper-light">
                  <IconCalendar className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    今天有 {due} 条待复习
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-ink-faint">
                    按 1 / 3 / 7 / 15 天的间隔安排
                  </p>
                </div>
              </div>
              <IconChevronRight className="h-4 w-4 shrink-0 text-cinnabar/50 transition group-hover:translate-x-0.5" />
            </Link>
          ) : (
            <div className="flex items-center gap-2.5 rounded-2xl border border-dashed border-paper-line bg-paper-light/40 px-4 py-3 text-[11px] text-ink-faint">
              <IconCheck className="h-4 w-4 text-jade/70" />
              {learned >= TOTAL_CLAUSES
                ? `这 ${TOTAL_CLAUSES} 条已全部背过，明天再来复习。`
                : learned > 0
                  ? '今天的复习已经清空，可以继续新背。'
                  : '完成首次自评后，这里会出现复习任务。'}
            </div>
          )}
        </section>

        <section className="mt-5 px-5">
          <div className="mb-2.5">
            <h2 className="text-[15px] font-semibold tracking-wide text-ink">本次范围</h2>
            <p className="mt-0.5 text-xs text-ink-faint">
              {rangeTitle} · 共 {TOTAL_CLAUSES} 条
            </p>
          </div>
          <div className="rounded-2xl border border-paper-line/80 bg-paper-light p-4 shadow-card">
            {isChapterBook ? (
              chapterPlan ? (
                <ChapterPlanSelector
                  mode={chapterPlanMode}
                  splitDays={chapterSplitDays}
                  clauseCount={chapterPlan.chapter.items.length}
                  planCount={chapterPlan.count}
                  partIndex={chapterPlan.partIndex}
                  partCount={chapterPlan.partCount}
                  chapterTitle={chapterPlan.chapter.title}
                  onChange={handleChapterPlan}
                />
              ) : (
                <p className="text-sm text-ink-faint">本书已经全部背完，可以去复习或查看统计。</p>
              )
            ) : (
              <RangeSelector
                value={size}
                onChange={setSessionSize}
                startNumber={startNumberDisplay}
                available={startAvailable}
              />
            )}
            <StartSelector
              mode={startMode}
              number={
                isChapterBook
                  ? startMode === 'custom'
                    ? selectedChapter ?? 1
                    : chapterPlan?.chapterIndex ?? 1
                  : normalizedStart
              }
              total={isChapterBook ? chapters.length : TOTAL_CLAUSES}
              defaultNumber={
                isChapterBook
                  ? defaultChapterIndex > 0
                    ? String(defaultChapterIndex)
                    : undefined
                  : defaultStartNumber
              }
              unit={isChapterBook ? '篇' : '条'}
              onChange={handleStartChange}
            />
            {!isChapterBook ? (
              <div className="mt-3 flex items-center justify-between gap-3 border-t border-paper-line/60 pt-3">
                <div className="min-w-0">
                  <p className="text-[11px] tracking-wide text-ink-faint">背诵方向</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
                    {direction === 'desc'
                      ? startMode === 'custom'
                        ? `倒序：从第 ${normalizedStart} 条往第 1 条背`
                        : '倒序：按倒序背本次新条'
                      : '正序：按条文顺序往后背'}
                  </p>
                </div>
                <div className="flex shrink-0 rounded-full border border-paper-line/80 bg-paper-light p-1">
                  {(['asc', 'desc'] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => handleDirectionChange(value)}
                      aria-pressed={direction === value}
                      className={cn(
                        'rounded-full px-2.5 py-1 text-[10px] transition',
                        direction === value ? 'bg-ink text-paper-light' : 'text-ink-faint',
                      )}
                    >
                      {value === 'asc' ? '正序' : '倒序'}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="mt-3 flex items-center justify-between border-t border-paper-line/60 pt-3 text-[10px] text-ink-faint">
              <span>
                {isChapterBook
                  ? startMode === 'custom'
                    ? '从指定篇目开始，按篇规划'
                    : '从第一篇未学篇目开始，按篇推进'
                  : startMode === 'custom'
                    ? direction === 'desc'
                      ? '从指定条号开始，按倒序推进'
                      : '从指定条号开始，按顺序推进'
                    : direction === 'desc'
                      ? '从第一条未学条文开始，按倒序推进'
                      : '从第一条未学条文开始，按顺序推进'}
              </span>
              <span className="tabular-nums">
                {learned} / {TOTAL_CLAUSES}
              </span>
            </div>
          </div>
        </section>

        <section className="mt-5 px-5">
          <SectionHeading
            title="词库"
            hint={`${chapters.length} 篇 · ${TOTAL_CLAUSES} 条`}
            action={
              isCustomCorpus ? (
                <span className="rounded-full bg-jade-soft px-2 py-1 text-[9px] font-medium text-jade">
                  自定义
                </span>
              ) : (
                <span className="rounded-full bg-ink/[0.05] px-2 py-1 text-[9px] text-ink-faint">
                  {currentBook.isMock ? '示例' : '默认'}
                </span>
              )
            }
          />
          <div className="rounded-2xl border border-paper-line/80 bg-paper-light p-4 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Seal char={currentBook.sealChar} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {isCustomCorpus
                      ? '自定义词库'
                      : currentBook.isMock
                        ? '示例词库'
                        : '默认词库'}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-ink-faint">
                    {shanghanData.source}
                  </p>
                </div>
              </div>
              {currentBook.id === 'shanghan' ? (
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-cinnabar/25 bg-cinnabar-soft/60 px-3.5 text-[11px] font-medium text-cinnabar transition active:scale-[0.98]"
                >
                  <IconUpload className="h-3.5 w-3.5" />
                  导入自定义词库
                </button>
              ) : (
                <span className="shrink-0 text-[10px] text-ink-faint">示例数据</span>
              )}
            </div>
            <p className="mt-2.5 border-t border-paper-line/60 pt-2.5 text-[10px] leading-relaxed text-ink-faint">
              支持 .csv / .json；导入后刷新页面也不会丢失。原学习进度按篇章和条文号保留。
            </p>
          </div>
        </section>

        <section className="mt-5 px-5">
          <div className="rounded-2xl border border-paper-line/70 bg-gradient-to-br from-paper-light to-[#f0e8d9]">
            <button
              type="button"
              onClick={() => setMethodOpen((open) => !open)}
              aria-expanded={methodOpen}
              className="flex w-full items-start gap-3 px-4 py-4 text-left"
            >
              <Seal char="诵" size="sm" className="mt-0.5 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2 font-serif text-[15px] font-semibold text-ink">
                  背书法
                  <span className="text-[10px] font-normal text-ink-faint">
                    {methodOpen ? '收起' : '点击查看'}
                  </span>
                </span>
                {!methodOpen ? (
                  <span className="mt-1 block text-[11px] leading-relaxed text-ink-faint">
                    滚雪球背法 · 复习提示顺序
                  </span>
                ) : null}
              </span>
            </button>
            {methodOpen ? (
              <div className="space-y-3 border-t border-paper-line/60 px-4 pb-4 pt-3 text-[11px] leading-relaxed text-ink-faint">
                <div>
                  <p className="font-medium text-ink-soft">背诵</p>
                  <ol className="mt-1 list-decimal space-y-1 pl-4">
                    <li>先完整默背一遍，卡住时只用首字或关键词提示，对照原文后再如实自评。</li>
                    <li>
                      滚雪球：先背当天要背的。背完第 1 条 → 背第 2 条 → 把第 1、2 条连起来背 → 背第 3 条 → 把第 1、2、3 条连起来背 → …… 直到把当天的背完。
                    </li>
                    <li>背完当天的，晚上把今天的和昨天的连在一起复习。</li>
                  </ol>
                </div>
                <div>
                  <p className="font-medium text-ink-soft">复习</p>
                  <ol className="mt-1 list-decimal space-y-1 pl-4">
                    <li>先看条文序号（比如第 2 条），看能不能想起来；</li>
                    <li>想不起来 → 看「学习提示」，再想；</li>
                    <li>还不行 → 点「首字提示」；</li>
                    <li>还不行 → 看「关键词挖空」；</li>
                    <li>还不行 → 看原文。</li>
                  </ol>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <div className="px-5">
          <Disclaimer />
        </div>
      </main>

      <CustomQueueDrawer
        open={drawerOpen}
        onClose={closeDrawer}
        bookTitle={currentBook.title}
        chapters={chapters}
        onStart={startCustomFromDrawer}
      />

      <ImportCorpusDialog open={importOpen} onClose={() => setImportOpen(false)} />

      <Modal
        open={reviewPrompt !== null}
        onClose={() => setReviewPrompt(null)}
        title="温故知新"
        subtitle="先回顾，再开始今天的新内容"
        widthClass="sm:max-w-md"
      >
        <div className="px-5 py-5 sm:px-6">
          {motto ? (
            <div className="rounded-2xl border border-cinnabar/15 bg-cinnabar-soft/45 px-4 py-3">
              <p className="text-[9px] tracking-[0.22em] text-cinnabar/65">我的座右铭</p>
              <p className="mt-1 font-serif text-[16px] leading-relaxed text-ink">
                {motto.text}
              </p>
            </div>
          ) : null}

          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            要背今天的新内容，先回顾一下昨天的{' '}
            <span className="font-semibold text-cinnabar">{reviewPrompt?.length ?? 0}</span>{' '}
            条吧！
          </p>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                setReviewPrompt(null)
                navigate(`/recite?mode=yesterday${directionParam}`)
              }}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal transition active:scale-[0.99]"
            >
              去复习昨天的内容
              <IconArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setReviewPrompt(null)
                startNew()
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-paper-line bg-paper-light px-5 text-sm text-ink-soft transition active:scale-[0.99]"
            >
              直接开始今天的新背
            </button>
          </div>
        </div>
      </Modal>
    </AppShell>
  )
}
