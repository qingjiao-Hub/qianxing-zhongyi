import { useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import {
  IconBook,
  IconBooks,
  IconChevronRight,
  IconScroll,
  IconSearch,
  IconSparkle,
} from '../components/Icons'
import {
  IncludeBSwitch,
  IncludeLowInfoSwitch,
  TrainingDataFallbackNotice,
  TrainingEmpty,
  TrainingHeader,
  TrainingLoading,
  TrainingSkippedNotice,
} from '../components/TrainingUI'
import { useTrainingData } from '../hooks/useTrainingData'
import {
  TRAINING_CHANNELS,
  TRAIN_CATEGORIES,
  filterTrainingCases,
  firstSentence,
  isSixChannelVerified,
  randomCases,
  summarizeBooks,
  summarizeCategories,
  visibleCases,
  type TrainingCase,
} from '../lib/training'
import { cn } from '../lib/cn'

function queryWith(params: URLSearchParams, updates: Record<string, string | null>): URLSearchParams {
  const next = new URLSearchParams(params)
  for (const [key, value] of Object.entries(updates)) {
    if (value) next.set(key, value)
    else next.delete(key)
  }
  return next
}

type CaseMode = 'read' | 'train'
type OpenCase = (item: TrainingCase, queue?: TrainingCase[], index?: number, mode?: CaseMode) => void

function queueLink(cases: TrainingCase[], includeB: boolean, includeLowInfo = false, mode: CaseMode = 'read'): string {
  const pool = mode === 'train' ? cases.filter((item) => item.trainable !== false) : cases
  const selected = randomCases(pool, 3)
  const first = selected[0]
  if (!first) return '/train'
  const params = new URLSearchParams()
  params.set('queue', selected.map((item) => item.case_id).join(','))
  params.set('mode', mode)
  if (includeB) params.set('b', '1')
  if (includeLowInfo) params.set('low', '1')
  return `/train/case/${encodeURIComponent(first.case_id)}?${params.toString()}`
}

function caseHref(item: TrainingCase, mode: CaseMode, includeB: boolean, includeLowInfo: boolean): string {
  const params = new URLSearchParams()
  params.set('mode', mode)
  if (includeB) params.set('b', '1')
  if (includeLowInfo) params.set('low', '1')
  return `/train/case/${encodeURIComponent(item.case_id)}?${params.toString()}`
}

function ScopeNote({ count, includeB }: { count: number; includeB: boolean }) {
  return (
    <span className="rounded-full bg-paper-deep/60 px-2 py-1 text-[9px] text-ink-faint">
      {includeB ? `全部样本 · ${count} 案` : `A 级样本 · ${count} 案`}
    </span>
  )
}

export function TrainPage() {
  const { data, error, records, retry } = useTrainingData()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const includeB = params.get('b') !== '0'
  const includeLowInfo = params.get('low') !== '0'
  const view = params.get('view') ?? ''
  const book = params.get('book') ?? ''
  const category = params.get('category') ?? ''
  const chapter = params.get('chapter') ?? ''
  const channel = params.get('channel') ?? ''
  const mode: CaseMode = params.get('mode') === 'train' ? 'train' : 'read'

  const visible = useMemo(
    () => (data ? visibleCases(data.cases, includeB, includeLowInfo) : []),
    [data, includeB, includeLowInfo],
  )
  const invalidCount = useMemo(
    () => (data ? data.cases.filter((item) => item.data_invalid === true).length : 0),
    [data],
  )
  const sixChannelVerified = data ? isSixChannelVerified(data.cases) : false
  const hasCategories = Boolean(data?.categoryMap)
  const books = useMemo(() => {
    if (!data) return []
    const practiced = new Set(records.map((record) => record.caseId))
    return summarizeBooks(data.cases.filter((item) => item.data_invalid !== true), records).map((entry) => {
      const scoped = visible.filter((item) => item.source_book === entry.book)
      return {
        ...entry,
        count: scoped.length,
        practiced: scoped.filter((item) => practiced.has(item.case_id)).length,
      }
    })
  }, [data, records, visible])
  const categories = useMemo(
    () => (data ? summarizeCategories(visible, records) : []),
    [data, visible, records],
  )

  const go = (updates: Record<string, string | null>) => {
    setParams(queryWith(params, updates))
  }

  const toggleB = (next: boolean) => go({ b: next ? '1' : '0' })
  const toggleLowInfo = (next: boolean) => go({ low: next ? '1' : '0' })
  const setMode = (next: CaseMode) => go({ mode: next === 'train' ? 'train' : null })
  const openCase = (item: TrainingCase, queue?: TrainingCase[], index?: number, overrideMode?: CaseMode) => {
    const requested = overrideMode ?? mode
    const targetMode: CaseMode =
      requested === 'train' && item.trainable === false ? 'read' : requested
    const target = caseHref(item, targetMode, includeB, includeLowInfo)
    if (!queue || queue.length === 0) {
      navigate(target)
      return
    }
    navigate(target, {
      state: {
        queue: queue.map((entry) => entry.case_id),
        index: index ?? 0,
      },
    })
  }
  const backTo = book || category || view === 'list' ? '/train' : null

  if (!data && !error) {
    return (
      <AppShell>
        <TrainingHeader title="医案学习" eyebrow="CASE STUDY" />
        <TrainingLoading />
      </AppShell>
    )
  }

  if (error) {
    return (
      <AppShell>
        <TrainingHeader title="医案学习" eyebrow="CASE STUDY" />
        <main className="px-5">
          <div className="mt-4 rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/40 px-4 py-3">
            <p className="text-[11px] leading-relaxed text-ink-soft">
              数据加载失败，请下拉刷新或关闭本页重新打开
            </p>
            <button
              type="button"
              onClick={retry}
              className="mt-2 min-h-9 rounded-full bg-cinnabar px-4 text-[12px] font-medium text-paper-light"
            >
              重试
            </button>
          </div>
          <Link to="/study" className="mt-4 inline-block text-[11px] text-cinnabar">返回学习</Link>
        </main>
      </AppShell>
    )
  }

  const showingList = Boolean(book || category || view === 'list')
  const filtered = data
    ? filterTrainingCases(data.cases, {
        book,
        chapter,
        category,
        channel,
        includeB,
        includeLowInfo,
      })
    : { cases: [], relaxed: null }
  const isCaseList = showingList && Boolean(chapter || view === 'list')

  const title = book
    ? book
    : category
      ? category
      : view === 'list'
        ? '筛选结果'
        : '医案学习'

  return (
    <AppShell>
      <TrainingHeader
        title={title}
        eyebrow="CASE STUDY"
        subtitle={
          mode === 'train'
            ? '按书或按病，先练习再看原案答案'
            : isCaseList
              ? '按书或按病，逐条阅读原案原文'
              : '按书读或按病读，逐条看原案原文'
        }
        back={backTo}
        right={
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <IncludeBSwitch checked={includeB} onChange={toggleB} />
            <div className="flex gap-2 text-[10px] text-ink-faint">
              <Link to="/search" className="hover:text-cinnabar" aria-label="全局搜索">
                <IconSearch className="h-4 w-4" />
              </Link>
            </div>
          </div>
        }
      />

      <main className="flex-1 px-5 pb-8">
        <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-paper-line/70 bg-paper-light px-3 py-2">
          <div className="min-w-0">
            <p className="text-[10px] text-ink-soft">医案学习方式</p>
            <p className="mt-0.5 text-[9px] text-ink-faint">
              {mode === 'train'
                ? '练习：先看题面，写下自己的诊断与处方，提交后再对照原案答案'
                : '阅读：直接看完整原案原文'}
            </p>
          </div>
          <div className="flex shrink-0 rounded-full bg-paper-deep/60 p-0.5">
            {(['read', 'train'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setMode(value)}
                className={cn(
                  'rounded-full px-2.5 py-1 text-[9px]',
                  mode === value ? 'bg-cinnabar text-paper-light' : 'text-ink-faint',
                )}
              >
                {value === 'read' ? '阅读' : '练习'}
              </button>
            ))}
          </div>
        </div>
        <TrainingDataFallbackNotice data={data} />
        <TrainingSkippedNotice data={data} />
        {invalidCount > 0 ? (
          <p className="mt-2 rounded-xl border border-amber/30 bg-amber-soft/60 px-3 py-2 text-[10px] text-amber">
            有 {invalidCount} 条数据异常，已跳过
          </p>
        ) : null}
        <Link
          to="/cases/browse"
          className="mt-2 flex items-center gap-3 rounded-2xl border border-jade/25 bg-jade-soft/30 px-3.5 py-3 shadow-card"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-jade-soft text-jade">
            <IconBook className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-serif text-[14px] font-semibold text-ink">
              医案原文库 · {data?.cases.length ?? 0} 条
            </span>
            <span className="mt-0.5 block text-[9px] text-ink-faint">
              按书卷章节浏览，全文查找任意字词
            </span>
          </span>
          <span className="text-[10px] text-jade">进入</span>
        </Link>
        {!showingList ? (
          <>
            <div className="mt-3 flex items-center justify-between gap-3">
              <ScopeNote count={visible.length} includeB={includeB} />
              <button
                type="button"
                onClick={() => {
                  const item = randomCases(visible, 1)[0]
                  if (item) {
                    openCase(item)
                  }
                }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-cinnabar px-3.5 text-[11px] font-medium text-paper-light shadow-seal"
              >
                <IconSparkle className="h-3.5 w-3.5" />
                随机一案
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <IncludeLowInfoSwitch checked={includeLowInfo} onChange={toggleLowInfo} />
            </div>
            <Link
              to={`/train?view=list${includeB ? '&b=1' : '&b=0'}${includeLowInfo ? '&low=1' : '&low=0'}`}
              className="mt-2 flex items-center justify-between rounded-xl border border-cinnabar/20 bg-cinnabar-soft/30 px-3 py-2 text-[10px] text-cinnabar"
            >
              <span>{mode === 'train' ? '查看全部医案 · 练习' : '查看全部医案 · 阅读原文'}</span>
              <span>{visible.length} 案</span>
            </Link>

            <section className="mt-4 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-soft text-amber">
                  <IconBook className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-serif text-[16px] font-semibold text-ink">按书读</h2>
                  <p className="text-[10px] text-ink-faint">从一本书进入它的门类与医案</p>
                </div>
              </div>
              <div className="mt-3 grid gap-2">
                {books.map((entry) => (
                  <button
                    key={entry.book}
                    type="button"
                    onClick={() => go({ book: entry.book, chapter: null, category: null, view: null })}
                    className="flex items-center justify-between gap-3 rounded-xl border border-paper-line/70 bg-paper px-3 py-2.5 text-left transition active:scale-[0.995]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-serif text-[14px] text-ink">{entry.book}</span>
                      <span className="mt-0.5 block text-[10px] text-ink-faint">
                        {entry.count} 案
                      </span>
                    </span>
                    <IconChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-faint" />
                  </button>
                ))}
              </div>
            </section>

            {hasCategories ? (
              <section className="mt-3 rounded-2xl border border-jade/20 bg-jade-soft/35 px-4 py-4 shadow-card">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-jade text-paper-light">
                    <IconBooks className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-serif text-[16px] font-semibold text-ink">按病读</h2>
                    <p className="text-[10px] text-ink-faint">跨三本书，按 12 个门类横向读</p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {TRAIN_CATEGORIES.filter((item) => categories.some((entry) => entry.category === item)).map(
                    (item) => {
                      const entry = categories.find((candidate) => candidate.category === item)
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => go({ category: item, book: null, chapter: null, view: null })}
                          className="rounded-xl border border-paper-line/70 bg-paper px-3 py-2.5 text-left transition active:scale-[0.995]"
                        >
                          <span className="block font-serif text-[14px] text-ink">{item}</span>
                          <span className="mt-0.5 block text-[9px] text-ink-faint">
                            {entry?.count ?? 0} 案
                          </span>
                        </button>
                      )
                    },
                  )}
                </div>
              </section>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-paper-line px-3 py-2 text-[10px] text-ink-faint">
                门类归一表未载，按病读入口暂隐藏；按书读仍可使用。
              </p>
            )}

          </>
        ) : !isCaseList ? (
          <DoorList
            dataCases={visible}
            book={book}
            category={category}
            includeB={includeB}
            mode={mode}
            onOpen={(nextBook, nextCategory, nextChapter) =>
              go({
                book: nextBook || null,
                category: nextCategory || null,
                chapter: nextChapter || null,
                view: null,
              })
            }
            onStart={(item, queue) => openCase(item, queue, 0)}
            queueHref={(items, includeBValue) => queueLink(items, includeBValue, includeLowInfo, mode)}
          />
        ) : (
          <CaseList
            cases={filtered.cases}
            relaxed={filtered.relaxed}
            allCount={visible.length}
            includeB={includeB}
            includeLowInfo={includeLowInfo}
            sixChannelVerified={sixChannelVerified}
            book={book}
            category={category}
            chapter={chapter}
            channel={channel}
            hasCategories={hasCategories}
            mode={mode}
            onFilter={(key, value) => go({ [key]: value || null, view: null })}
            onToggleB={toggleB}
            onToggleLowInfo={toggleLowInfo}
            onOpen={openCase}
            queueHref={(items) => queueLink(items, includeB, includeLowInfo, mode)}
          />
        )}
      </main>
    </AppShell>
  )
}

function DoorList({
  dataCases,
  book,
  category,
  includeB,
  mode,
  onOpen,
  onStart,
  queueHref,
}: {
  dataCases: TrainingCase[]
  book: string
  category: string
  includeB: boolean
  mode: CaseMode
  onOpen: (book: string, category: string, chapter: string) => void
  onStart: (item: TrainingCase, queue: TrainingCase[]) => void
  queueHref: (cases: TrainingCase[], includeB: boolean) => string
}) {
  const groups = new Map<string, TrainingCase[]>()
  for (const item of dataCases) {
    const key = category ? `${item.source_book}|${item.source_chapter}` : item.source_chapter
    const list = groups.get(key) ?? []
    list.push(item)
    groups.set(key, list)
  }
  const entries = [...groups.entries()]

  return (
    <div className="mt-3 space-y-2">
      {entries.length === 0 ? (
        <TrainingEmpty title="这个门类还没有样本" detail="可以打开未校样本，或返回换一个入口。" />
      ) : null}
      {entries.map(([key, items]) => {
        const [entryBook, entryChapter] = key.includes('|') ? key.split('|') : [book, key]
        return (
          <div
            key={key}
            className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3.5 shadow-card"
          >
            <button
              type="button"
              onClick={() => onOpen(entryBook, category, entryChapter)}
              className="flex w-full items-start justify-between gap-3 text-left"
            >
              <span className="min-w-0">
                <span className="block truncate font-serif text-[15px] text-ink">
                  {category ? `${entryBook} · ${entryChapter}` : entryChapter}
                </span>
                <span className="mt-0.5 block text-[10px] text-ink-faint">
                  {items.length} 案
                </span>
              </span>
              <IconChevronRight className="h-4 w-4 shrink-0 text-ink-faint" />
            </button>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const first = items[0]
                  if (first) onStart(first, items)
                }}
                className="min-h-8 flex-1 rounded-full border border-paper-line bg-paper text-[10px] text-ink-soft"
              >
                {mode === 'train' ? '顺序练' : '顺序读'}
              </button>
              <Link
                to={queueHref(items, includeB)}
                className="inline-flex min-h-8 flex-1 items-center justify-center rounded-full bg-cinnabar-soft text-[10px] text-cinnabar-deep"
              >
                {mode === 'train' ? '随机练 3 案' : '随机读 3 案'}
              </Link>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function CaseList({
  cases,
  relaxed,
  allCount,
  includeB,
  includeLowInfo,
  sixChannelVerified,
  book,
  category,
  chapter,
  channel,
  hasCategories,
  mode,
  onFilter,
  onToggleB,
  onToggleLowInfo,
  onOpen,
  queueHref,
}: {
  cases: TrainingCase[]
  relaxed: string | null
  allCount: number
  includeB: boolean
  includeLowInfo: boolean
  sixChannelVerified: boolean
  book: string
  category: string
  chapter: string
  channel: string
  hasCategories: boolean
  mode: CaseMode
  onFilter: (key: string, value: string) => void
  onToggleB: (next: boolean) => void
  onToggleLowInfo: (next: boolean) => void
  onOpen: OpenCase
  queueHref: (cases: TrainingCase[]) => string
}) {
  return (
    <>
      <div className="mt-3 rounded-2xl border border-paper-line/80 bg-paper-light px-3.5 py-3 shadow-card">
        <p className="text-[10px] text-ink-soft">
          六经筛选 {sixChannelVerified ? null : <span className="text-[9px] text-ink-faint">待校验</span>}
        </p>
        {!sixChannelVerified ? (
          <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">
            六经标签正在重建，当前结果仅供参考
          </p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select
            aria-label="按六经筛选"
            value={channel}
            onChange={(event) => onFilter('channel', event.target.value)}
            className="min-h-8 rounded-full border border-paper-line bg-paper px-2.5 text-[10px] text-ink-soft"
          >
            <option value="">全部六经</option>
            {TRAINING_CHANNELS.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          {hasCategories ? (
            <select
              aria-label="按大类筛选"
              value={category}
              onChange={(event) => onFilter('category', event.target.value)}
              className="min-h-8 rounded-full border border-paper-line bg-paper px-2.5 text-[10px] text-ink-soft"
            >
              <option value="">全部大类</option>
              {TRAIN_CATEGORIES.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          ) : null}
          <IncludeBSwitch checked={includeB} onChange={onToggleB} />
          <IncludeLowInfoSwitch checked={includeLowInfo} onChange={onToggleLowInfo} />
        </div>
        {relaxed ? (
          <p className="mt-2 rounded-lg bg-amber-soft/50 px-2.5 py-1.5 text-[10px] text-amber">
            {relaxed}，找到 {cases.length} 案
          </p>
        ) : null}
        <p className="mt-2 text-[10px] text-ink-faint">
          {includeB ? '全部' : 'A 级'}口径 · {cases.length}/{allCount} 案
        </p>
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={cases.length === 0}
          onClick={() => {
            const first = cases[0]
            if (first) onOpen(first, cases, 0)
          }}
          className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-full bg-cinnabar px-3 text-[11px] font-medium text-paper-light disabled:opacity-40"
        >
          <IconScroll className="h-3.5 w-3.5" />
          {mode === 'train' ? '顺序练' : '顺序读'}
        </button>
        <Link
          to={queueHref(cases)}
          className={cn(
            'inline-flex min-h-9 flex-1 items-center justify-center rounded-full border border-cinnabar/25 bg-cinnabar-soft/45 px-3 text-[11px] text-cinnabar-deep',
            cases.length === 0 && 'pointer-events-none opacity-40',
          )}
        >
          {mode === 'train' ? '随机练 3 案' : '随机读 3 案'}
        </Link>
      </div>

      <div className="mt-3 space-y-2">
        {cases.length === 0 ? (
          <TrainingEmpty title="没有匹配的医案" detail="可以再放宽一个筛选条件。" />
        ) : null}
        {cases.map((item, index) => {
          const trainable = item.trainable !== false
          return (
            <div
              key={item.case_id}
              className="flex items-stretch gap-2 rounded-2xl border border-paper-line/80 bg-paper-light p-2 shadow-card"
            >
              <button
                type="button"
                onClick={() => onOpen(item, cases, index)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1.5 py-1 text-left"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper-deep/70 font-serif text-[11px] text-ink-soft">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 block font-serif text-[14px] leading-snug text-ink">
                    {firstSentence(item.chief_complaint)}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[9px] text-ink-faint">
                    <span>{item.source_book}</span>
                    {!trainable ? (
                      <span className="rounded-full bg-amber-soft px-1.5 py-0.5 text-amber">不可练习</span>
                    ) : null}
                    {item.case_type === 'virtual' ? (
                      <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5">虚拟</span>
                    ) : null}
                  </span>
                </span>
              </button>
              {trainable ? (
                <button
                  type="button"
                  onClick={() => onOpen(item, cases, index, mode === 'read' ? 'train' : 'read')}
                  className="shrink-0 self-center rounded-full bg-cinnabar-soft px-2.5 py-1.5 text-[9px] text-cinnabar-deep"
                >
                  {mode === 'read' ? '练习' : '阅读'}
                </button>
              ) : (
                <span className="shrink-0 self-center px-1 text-[8px] text-ink-faint">仅阅读</span>
              )}
            </div>
          )
        })}
      </div>
      {book || chapter ? (
        <p className="mt-3 text-center text-[9px] text-ink-faint">
          {book} {chapter ? `· ${chapter}` : ''}
        </p>
      ) : null}
    </>
  )
}
