import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import {
  IconBook,
  IconBooks,
  IconChart,
  IconChevronRight,
  IconList,
  IconScroll,
  IconSearch,
  IconSparkle,
} from '../components/Icons'
import {
  IncludeBSwitch,
  IncludeLowInfoSwitch,
  IncludeMultiSwitch,
  TrainingDataFallbackNotice,
  TrainingEmpty,
  TrainingHeader,
  TrainingLoading,
  TrainingSkippedNotice,
  UnverifiedBadge,
} from '../components/TrainingUI'
import { useTrainingData } from '../hooks/useTrainingData'
import {
  TRAINING_CHANNELS,
  TRAIN_CATEGORIES,
  caseTypeLabel,
  filterTrainingCases,
  firstSentence,
  isSixChannelVerified,
  randomCases,
  summarizeBooks,
  summarizeCategories,
  visibleCases,
  type TrainingCase,
} from '../lib/training'
import { buildFormulaPairs } from '../lib/pairTraining'
import { buildPatternDrills, buildSymptomDrills } from '../lib/drills'
import { loadFormulas } from '../utils/ragMatcher'
import { cn } from '../lib/cn'

function queryWith(params: URLSearchParams, updates: Record<string, string | null>): URLSearchParams {
  const next = new URLSearchParams(params)
  for (const [key, value] of Object.entries(updates)) {
    if (value) next.set(key, value)
    else next.delete(key)
  }
  return next
}

function queueLink(cases: TrainingCase[], includeB: boolean, includeLowInfo = false): string {
  const selected = randomCases(
    cases.filter((item) => item.multi_visit !== true),
    3,
  )
  const first = selected[0]
  if (!first) return '/train'
  const params = new URLSearchParams()
  params.set('queue', selected.map((item) => item.case_id).join(','))
  params.set('mode', 'train')
  if (includeB) params.set('b', '1')
  if (includeLowInfo) params.set('low', '1')
  return `/train/case/${encodeURIComponent(first.case_id)}?${params.toString()}`
}

function caseHref(item: TrainingCase, mode: 'read' | 'train', includeB: boolean, includeLowInfo: boolean): string {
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
  const [pairCount, setPairCount] = useState(0)
  const [symptomCount, setSymptomCount] = useState(0)
  const [patternCount, setPatternCount] = useState(0)
  const includeB = params.get('b') !== '0'
  const includeLowInfo = params.get('low') !== '0'
  const includeMulti = params.get('multi') === '1'
  const view = params.get('view') ?? ''
  const book = params.get('book') ?? ''
  const category = params.get('category') ?? ''
  const chapter = params.get('chapter') ?? ''
  const channel = params.get('channel') ?? ''

  useEffect(() => {
    loadFormulas()
      .then((items) => {
        setPairCount(buildFormulaPairs(items).length)
        setSymptomCount(buildSymptomDrills(items).length)
        if (data) setPatternCount(buildPatternDrills(data.cases, items).length)
      })
      .catch(() => {
        setPairCount(0)
        setSymptomCount(0)
        setPatternCount(0)
      })
  }, [data])

  const visible = useMemo(
    () => (data ? visibleCases(data.cases, includeB, includeLowInfo, includeMulti) : []),
    [data, includeB, includeLowInfo, includeMulti],
  )
  const sixChannelVerified = data ? isSixChannelVerified(data.cases) : false
  const hasCategories = Boolean(data?.categoryMap)
  const books = useMemo(() => {
    if (!data) return []
    const practiced = new Set(records.map((record) => record.caseId))
    return summarizeBooks(data.cases, records).map((entry) => {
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
  const toggleMulti = (next: boolean) => go({ multi: next ? '1' : '0' })
  const openCase = (item: TrainingCase, mode: 'read' | 'train') => {
    if (item.multi_visit === true) {
      navigate(`/train/research/${encodeURIComponent(item.case_id)}`)
      return
    }
    navigate(caseHref(item, mode, includeB, includeLowInfo))
  }
  const backTo = book || category || view === 'list' ? '/train' : null

  if (!data && !error) {
    return (
      <AppShell>
        <TrainingHeader title="医案学习" eyebrow="CASE STUDY" right={<Link to="/train/stats" className="text-[10px] text-ink-faint">交叉表</Link>} />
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
        includeMulti,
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
          isCaseList
            ? '先自己辨证，再看原案与 AI 点评'
            : '按书读或按病练，把医案走成自己的辨证手感'
        }
        back={backTo}
        right={
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <IncludeBSwitch checked={includeB} onChange={toggleB} />
            <div className="flex gap-2 text-[10px] text-ink-faint">
              <Link to="/search" className="hover:text-cinnabar" aria-label="全局搜索">
                <IconSearch className="h-4 w-4" />
              </Link>
              <Link to="/train/stats" className="hover:text-cinnabar">交叉表</Link>
              <Link to="/train/records" className="hover:text-cinnabar">记录</Link>
            </div>
          </div>
        }
      />

      <main className="flex-1 px-5 pb-8">
        <TrainingDataFallbackNotice data={data} />
        <TrainingSkippedNotice data={data} />
        {!showingList ? (
          <>
            <div className="mt-3 flex items-center justify-between gap-3">
              <ScopeNote count={visible.length} includeB={includeB} />
              <button
                type="button"
                onClick={() => {
                  const item = randomCases(visible, 1)[0]
                  if (item) {
                    openCase(item, 'train')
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
              <IncludeMultiSwitch checked={includeMulti} onChange={toggleMulti} />
            </div>
            <Link
              to={`/train?view=list${includeB ? '&b=1' : '&b=0'}${includeLowInfo ? '&low=1' : '&low=0'}${includeMulti ? '&multi=1' : ''}`}
              className="mt-2 flex items-center justify-between rounded-xl border border-cinnabar/20 bg-cinnabar-soft/30 px-3 py-2 text-[10px] text-cinnabar"
            >
              <span>查看全部医案 · 阅读或训练</span>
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
                        {entry.count} 案 · 已练 {entry.practiced}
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
                    <h2 className="font-serif text-[16px] font-semibold text-ink">按病练</h2>
                    <p className="text-[10px] text-ink-faint">跨三本书，按 12 个门类横向练</p>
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
                            {entry?.count ?? 0} 案 · 已练 {entry?.practiced ?? 0}
                          </span>
                        </button>
                      )
                    },
                  )}
                </div>
              </section>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-paper-line px-3 py-2 text-[10px] text-ink-faint">
                门类归一表未载，按病练入口暂隐藏；按书读仍可使用。
              </p>
            )}

            <Link
              to="/train/pair"
              className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-cinnabar/20 bg-cinnabar-soft/35 px-4 py-3.5 shadow-card"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-cinnabar text-paper-light">
                  <IconSparkle className="h-4 w-4" />
                </span>
                <span>
                  <span className="block font-serif text-[15px] font-semibold text-ink">
                    辨一对
                  </span>
                  <span className="mt-0.5 block text-[10px] text-ink-faint">
                    {pairCount > 0 ? `${pairCount} 组` : '正在载入…'} · 只给症状，辨两方分水岭
                  </span>
                </span>
              </span>
              <IconChevronRight className="h-4 w-4 text-cinnabar" />
            </Link>

            <Link
              to="/train/one-symptom"
              className="mt-2 flex items-center justify-between gap-3 rounded-2xl border border-jade/20 bg-jade-soft/35 px-4 py-3.5 shadow-card"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-jade text-paper-light">
                  <IconSparkle className="h-4 w-4" />
                </span>
                <span>
                  <span className="block font-serif text-[15px] font-semibold text-ink">一症多机</span>
                  <span className="mt-0.5 block text-[10px] text-ink-faint">
                    {symptomCount || '…'} 个症状 · 同一症状能牵出哪些病机
                  </span>
                </span>
              </span>
              <IconChevronRight className="h-4 w-4 text-jade" />
            </Link>

            <Link
              to="/train/one-pattern"
              className="mt-2 flex items-center justify-between gap-3 rounded-2xl border border-amber/20 bg-amber-soft/40 px-4 py-3.5 shadow-card"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber text-paper-light">
                  <IconSparkle className="h-4 w-4" />
                </span>
                <span>
                  <span className="block font-serif text-[15px] font-semibold text-ink">一机多症</span>
                  <span className="mt-0.5 block text-[10px] text-ink-faint">
                    {patternCount || '…'} 首方可用 · 四个人病名不同，抓共同病机
                  </span>
                </span>
              </span>
              <IconChevronRight className="h-4 w-4 text-amber" />
            </Link>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Link
                to={`/train/stats${includeB ? '?b=1' : ''}`}
                className="flex items-center gap-2 rounded-2xl border border-paper-line/80 bg-paper-light px-3 py-3 text-[11px] text-ink-soft shadow-card"
              >
                <IconChart className="h-4 w-4 text-cinnabar" />
                交叉表
              </Link>
              <Link
                to="/train/records"
                className="flex items-center gap-2 rounded-2xl border border-paper-line/80 bg-paper-light px-3 py-3 text-[11px] text-ink-soft shadow-card"
              >
                <IconList className="h-4 w-4 text-jade" />
                医案学习记录
              </Link>
            </div>
          </>
        ) : !isCaseList ? (
          <DoorList
            dataCases={visible}
            records={records}
            book={book}
            category={category}
            includeB={includeB}
            onOpen={(nextBook, nextCategory, nextChapter) =>
              go({
                book: nextBook || null,
                category: nextCategory || null,
                chapter: nextChapter || null,
                view: null,
              })
            }
            onStart={(item) => openCase(item, 'train')}
            queueHref={(items, includeBValue) => queueLink(items, includeBValue, includeLowInfo)}
          />
        ) : (
          <CaseList
            cases={filtered.cases}
            relaxed={filtered.relaxed}
            allCount={visible.length}
            includeB={includeB}
            includeLowInfo={includeLowInfo}
            includeMulti={includeMulti}
            sixChannelVerified={sixChannelVerified}
            book={book}
            category={category}
            chapter={chapter}
            channel={channel}
            hasCategories={hasCategories}
            onFilter={(key, value) => go({ [key]: value || null, view: null })}
            onToggleB={toggleB}
            onToggleLowInfo={toggleLowInfo}
            onToggleMulti={toggleMulti}
            onOpen={(item, mode) => openCase(item, mode)}
            queueHref={(items) => queueLink(items, includeB, includeLowInfo)}
          />
        )}
      </main>
    </AppShell>
  )
}

function DoorList({
  dataCases,
  records,
  book,
  category,
  includeB,
  onOpen,
  onStart,
  queueHref,
}: {
  dataCases: TrainingCase[]
  records: Array<{ caseId: string }>
  book: string
  category: string
  includeB: boolean
  onOpen: (book: string, category: string, chapter: string) => void
  onStart: (item: TrainingCase) => void
  queueHref: (cases: TrainingCase[], includeB: boolean) => string
}) {
  const practiced = new Set(records.map((record) => record.caseId))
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
        const count = items.filter((item) => practiced.has(item.case_id)).length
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
                  {items.length} 案 · 已练 {count}
                </span>
              </span>
              <IconChevronRight className="h-4 w-4 shrink-0 text-ink-faint" />
            </button>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => onStart(items[0])}
                className="min-h-8 flex-1 rounded-full border border-paper-line bg-paper text-[10px] text-ink-soft"
              >
                顺序练
              </button>
              <Link
                to={queueHref(items, includeB)}
                className="inline-flex min-h-8 flex-1 items-center justify-center rounded-full bg-cinnabar-soft text-[10px] text-cinnabar-deep"
              >
                随机抽 3 案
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
  includeMulti,
  sixChannelVerified,
  book,
  category,
  chapter,
  channel,
  hasCategories,
  onFilter,
  onToggleB,
  onToggleLowInfo,
  onToggleMulti,
  onOpen,
  queueHref,
}: {
  cases: TrainingCase[]
  relaxed: string | null
  allCount: number
  includeB: boolean
  includeLowInfo: boolean
  includeMulti: boolean
  sixChannelVerified: boolean
  book: string
  category: string
  chapter: string
  channel: string
  hasCategories: boolean
  onFilter: (key: string, value: string) => void
  onToggleB: (next: boolean) => void
  onToggleLowInfo: (next: boolean) => void
  onToggleMulti: (next: boolean) => void
  onOpen: (item: TrainingCase, mode: 'read' | 'train') => void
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
          <IncludeMultiSwitch checked={includeMulti} onChange={onToggleMulti} />
        </div>
        {relaxed ? (
          <p className="mt-2 rounded-lg bg-amber-soft/50 px-2.5 py-1.5 text-[10px] text-amber">
            {relaxed}，找到 {cases.length} 案
          </p>
        ) : null}
        <p className="mt-2 text-[10px] text-ink-faint">
          {includeB ? '全部' : 'A 级'}口径 · {cases.length}/{allCount} 案
          {includeMulti ? ' · 含多诊研读' : ''}
        </p>
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={cases.filter((item) => item.multi_visit !== true).length === 0}
          onClick={() => {
            const first = cases.find((item) => item.multi_visit !== true)
            if (first) onOpen(first, 'train')
          }}
          className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-full bg-cinnabar px-3 text-[11px] font-medium text-paper-light disabled:opacity-40"
        >
          <IconScroll className="h-3.5 w-3.5" />
          顺序练
        </button>
        <Link
          to={queueHref(cases)}
          className={cn(
            'inline-flex min-h-9 flex-1 items-center justify-center rounded-full border border-cinnabar/25 bg-cinnabar-soft/45 px-3 text-[11px] text-cinnabar-deep',
            cases.length === 0 && 'pointer-events-none opacity-40',
          )}
        >
          随机抽 3 案
        </Link>
      </div>

      <div className="mt-3 space-y-2">
        {cases.length === 0 ? (
          <TrainingEmpty title="没有匹配的医案" detail="可以再放宽一个筛选条件。" />
        ) : null}
        {cases.map((item, index) => {
          const typeLabel = caseTypeLabel(item)
          const isMulti = item.multi_visit === true
          if (isMulti) {
            return (
              <button
                key={item.case_id}
                type="button"
                onClick={() => onOpen(item, 'read')}
                className="flex w-full items-start gap-3 rounded-2xl border border-jade/25 bg-jade-soft/25 px-3.5 py-3 text-left shadow-card"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-jade/15 font-serif text-[11px] text-jade">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 block font-serif text-[14px] leading-snug text-ink">
                    {firstSentence(item.chief_complaint)}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[9px] text-ink-faint">
                    <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5 text-ink-soft">
                      {item.six_channel}
                    </span>
                    <span>{item.source_book} · {item.source_chapter}</span>
                    {typeLabel ? (
                      <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5">{typeLabel}</span>
                    ) : null}
                    <span className="rounded-full bg-jade-soft px-1.5 py-0.5 text-jade">多诊</span>
                  </span>
                </span>
                <span className="shrink-0 rounded-full border border-jade/30 bg-paper-light px-2 py-1 text-[9px] text-jade">
                  研读
                </span>
              </button>
            )
          }
          return (
            <div
              key={item.case_id}
              className="flex items-stretch gap-2 rounded-2xl border border-paper-line/80 bg-paper-light p-2 shadow-card"
            >
              <button
                type="button"
                onClick={() => onOpen(item, 'read')}
                className="flex min-w-0 flex-1 items-start gap-3 rounded-xl px-1.5 py-1 text-left transition active:scale-[0.995]"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper-deep/70 font-serif text-[11px] text-ink-soft">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 block font-serif text-[14px] leading-snug text-ink">
                    {firstSentence(item.chief_complaint)}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[9px] text-ink-faint">
                    <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5 text-ink-soft">
                      {item.six_channel}
                    </span>
                    <span>{item.source_book} · {item.source_chapter}</span>
                    {typeLabel ? (
                      <span className="rounded-full bg-paper-deep/60 px-1.5 py-0.5">{typeLabel}</span>
                    ) : null}
                    {item.confidence === 'B' ? <UnverifiedBadge /> : null}
                  </span>
                </span>
              </button>
              <div className="flex shrink-0 flex-col justify-center gap-1">
                <button
                  type="button"
                  onClick={() => onOpen(item, 'train')}
                  className="min-h-7 rounded-full bg-cinnabar px-2.5 text-[9px] text-paper-light"
                >
                  训练
                </button>
                <span className="text-center text-[8px] text-ink-faint">点左侧阅读</span>
              </div>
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
