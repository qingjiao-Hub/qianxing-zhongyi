import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { Rating, SessionMode, SessionSize } from '../types'
import type { NoteOverrides } from '../types'
import { useStudy } from '../context/StudyContext'
import { useMotto } from '../context/MottoContext'
import { usePinyin } from '../context/PinyinContext'
import { useBooks } from '../context/BooksContext'
import { clozeSetsFor } from '../data/cloze'
import { formulasForClause } from '../data/formulaOriginal'
import { getClausePinyin } from '../lib/pinyin'
import {
  buildNewSession,
  buildReviewSession,
  getDueCount,
  getNewItemIds,
} from '../lib/scheduler'
import { relativeDueLabel } from '../lib/date'
import { normalizeSessionSize } from '../lib/storage'
import { normalizeStartNumber, saveStartPreference } from '../lib/sessionStart'
import {
  orderForDirection,
  parseReciteDirection,
  takeSessionWindow,
} from '../lib/sessionOrder'
import { getYesterdayItemIds } from '../lib/history'
import {
  clearCustomQueue,
  markCustomQueueExited,
  saveCustomQueue,
} from '../lib/customQueueStorage'
import {
  clearNoteOverride,
  getNoteOverride,
  loadNoteOverrides,
  saveNoteOverride,
} from '../lib/noteStorage'
import { cn } from '../lib/cn'
import { AppShell } from '../components/AppShell'
import { ClauseText } from '../components/ClauseText'
import { Disclaimer } from '../components/Disclaimer'
import { MottoDialog } from '../components/MottoDialog'
import { NoteEditorDialog } from '../components/NoteEditorDialog'
import { PinyinDictionaryDialog } from '../components/PinyinDictionaryDialog'
import { RecordingSheet } from '../components/RecordingSheet'
import { RatingButtons } from '../components/RatingButtons'
import { TypingPractice } from '../components/TypingPractice'
import { ProgressBar } from '../components/ProgressBar'
import { Seal } from '../components/Seal'
import {
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconEye,
  IconEyeOff,
  IconInfo,
  IconKeyboard,
  IconMic,
  IconPencil,
  IconSparkle,
  IconVolume,
} from '../components/Icons'

type TextMode = 'hidden' | 'full' | 'first' | 'cloze'
type HintKey = 'original' | 'first' | 'cloze' | 'note' | 'pinyin'
type HintState = Record<HintKey, boolean>

const EMPTY_HINTS: HintState = {
  original: false,
  first: false,
  cloze: false,
  note: false,
  pinyin: false,
}

const TEXT_TOOLS: Array<{
  key: HintKey
  label: string
  activeLabel: string
  icon: typeof IconEye
}> = [
  { key: 'original', label: '显示原文', activeLabel: '原文对照', icon: IconEye },
  { key: 'first', label: '首字提示', activeLabel: '首字提示', icon: IconSparkle },
  { key: 'cloze', label: '关键词挖空', activeLabel: '关键词挖空', icon: IconEyeOff },
  { key: 'pinyin', label: '读音提示', activeLabel: '读音提示', icon: IconVolume },
]

function parseSessionSize(value: string | null, fallback: SessionSize): SessionSize {
  return normalizeSessionSize(value, fallback)
}

export function RecitePage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const books = useBooks()
  const { chapters, clauses, clauseById } = books
  const { totalClauses: TOTAL_CLAUSES, data: shanghanData } = books.currentBook
  const { progress, rate } = useStudy()
  const { motto, canEdit, daysSinceFirstUse } = useMotto()
  const { entries: userPinyinEntries } = usePinyin()
  const [mottoEditOpen, setMottoEditOpen] = useState(false)
  const [mottoError, setMottoError] = useState('')
  const [pinyinDictOpen, setPinyinDictOpen] = useState(false)
  const rawMode = searchParams.get('mode')
  const mode: SessionMode =
    rawMode === 'review'
      ? 'review'
      : rawMode === 'single'
        ? 'single'
        : rawMode === 'practice'
          ? 'practice'
          : rawMode === 'custom'
            ? 'custom'
            : rawMode === 'yesterday'
              ? 'yesterday'
              : 'new'
  const singleId = searchParams.get('id')
  const startParam = searchParams.get('start')
  const order = parseReciteDirection(searchParams.get('order'))
  const count = parseSessionSize(searchParams.get('count'), progress.settings.sessionSize)
  const itemIds = useMemo(() => clauses.map((item) => item.id), [])

  const [queue] = useState<string[]>(() => {
    if (mode === 'practice' || mode === 'custom') {
      const requested = (searchParams.get('ids') ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter((id) => clauseById.has(id))
      return [...new Set(requested)]
    }
    if (mode === 'single') {
      return singleId && clauseById.has(singleId) ? [singleId] : []
    }
    if (mode === 'yesterday') {
      return orderForDirection(getYesterdayItemIds(progress, itemIds), order)
    }
    if (mode === 'new' && startParam !== null) {
      return takeSessionWindow(
        itemIds,
        normalizeStartNumber(startParam, TOTAL_CLAUSES),
        count,
        order,
      )
    }
    return mode === 'review'
      ? orderForDirection(buildReviewSession(new Date(), progress, itemIds), order)
      : orderForDirection(buildNewSession(progress, itemIds, count), order)
  })

  const [index, setIndex] = useState(() => {
    if (mode !== 'custom') return 0
    const requested = Number(searchParams.get('index'))
    if (!Number.isInteger(requested) || requested < 0) return 0
    return Math.min(requested, queue.length)
  })
  const [hints, setHints] = useState<HintState>(EMPTY_HINTS)
  const [revealed, setRevealed] = useState<Set<number>>(new Set())
  const [clozeSetIndex, setClozeSetIndex] = useState(0)
  const [formulaOpen, setFormulaOpen] = useState(false)
  const [ratings, setRatings] = useState<Record<Rating, number>>({
    unfamiliar: 0,
    fuzzy: 0,
    familiar: 0,
  })
  const [recordingOpen, setRecordingOpen] = useState(false)
  const [hasAudio, setHasAudio] = useState(false)
  const [noteOverrides, setNoteOverrides] = useState<NoteOverrides>(() => loadNoteOverrides())
  const [noteEditorOpen, setNoteEditorOpen] = useState(false)
  const [typingOpen, setTypingOpen] = useState(false)
  const [typedText, setTypedText] = useState('')
  const [typingSubmitted, setTypingSubmitted] = useState(false)

  const currentId = queue[index]
  const clause = currentId ? clauseById.get(currentId) : undefined
  const isChapterBook = books.currentBook.planUnit === 'chapter'
  const currentChapterIndex = clause
    ? chapters.findIndex((chapter) => chapter.id === clause.chapterId) + 1
    : 0
  const clausePinyin = useMemo(
    () => (clause ? getClausePinyin(clause, userPinyinEntries) : []),
    [clause, userPinyinEntries],
  )
  const hasPinyin = clausePinyin.length > 0
  /**
   * 挖空关键词：内置伤寒论用 cloze-keywords.json 的两套（可切换）；
   * 其他书或自定义词库回退到条文自带的 keywords（没有则按钮不可用）。
   */
  const clozeSets = useMemo(() => {
    if (!clause) return []
    if (!books.currentBook.isCustomCorpus) {
      const sets = clozeSetsFor(clause.id)
      if (sets && sets.length > 0) return sets
    }
    return (clause.keywords?.length ?? 0) > 0 ? [clause.keywords] : []
  }, [books.currentBook.isCustomCorpus, clause])
  const hasKeywords = clozeSets.length > 0
  const activeClozeSet = clozeSets[Math.min(clozeSetIndex, Math.max(0, clozeSets.length - 1))] ?? []
  const hasMultipleClozeSets = clozeSets.length > 1
  const clauseFormulas = useMemo(
    () => (clause ? formulasForClause(clause.number, clause.original) : []),
    [clause],
  )
  /** 用户自建提示优先于词库内建提要。 */
  const customNote = clause ? getNoteOverride(noteOverrides, clause.id) : undefined
  const effectiveNote = customNote ?? clause?.note ?? ''
  const hasLearningHint = Boolean(effectiveNote || clause?.translation)
  const previous = currentId ? progress.items[currentId] : undefined
  const finished = queue.length > 0 && index >= queue.length
  const isPractice = mode === 'practice'
  const backTo =
    mode === 'single' || mode === 'practice' || mode === 'custom' ? '/library' : '/'
  const backLabel =
    mode === 'single' || mode === 'practice' || mode === 'custom' ? '返回经文库' : '返回首页'
  const modeLabel =
    mode === 'review'
      ? 'REVIEW'
      : mode === 'single'
        ? 'RECHECK'
        : mode === 'practice'
          ? 'PRACTICE'
          : mode === 'custom'
            ? 'CUSTOM'
            : mode === 'yesterday'
              ? '温故'
              : 'RECITE'
  const scopeLabel = isPractice
    ? '自由练习'
    : mode === 'custom'
      ? '自选条文'
      : mode === 'yesterday'
        ? '昨日回顾'
        : clause?.chapterShortTitle ?? (chapters.length === 1 ? chapters[0].shortTitle : '全部篇章')
  const orderSuffix = order === 'desc' ? '&order=desc' : ''

  const displayMode: TextMode = typingOpen
    ? 'hidden'
    : hints.original
      ? hints.cloze
        ? 'cloze'
        : 'full'
      : hints.cloze
        ? 'cloze'
        : hints.first
          ? 'first'
          : 'hidden'
  const activeHintCount = Object.values(hints).filter(Boolean).length
  const textHintCount = [hints.original, hints.first, hints.cloze].filter(Boolean).length

  useEffect(() => {
    setTypingOpen(false)
    setTypedText('')
    setTypingSubmitted(false)
    setHasAudio(false)
    setFormulaOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [index])

  useEffect(() => {
    if (!isPractice || !finished) return
    const timer = window.setTimeout(() => navigate('/library', { replace: true }), 700)
    return () => window.clearTimeout(timer)
  }, [finished, isPractice, navigate])

  useEffect(() => {
    if (mode === 'custom' && finished) {
      clearCustomQueue(books.currentBook.id)
    }
  }, [books.currentBook.id, finished, mode])

  /**
   * 倒序新背完一组后，把首页的起始条号自动往下一条推进，
   * 这样「99→1」可以按组连续背下去；背到第 1 条后恢复正序默认进度。
   */
  useEffect(() => {
    if (!finished) return
    if (mode !== 'new' || order !== 'desc' || startParam === null) return
    if (books.currentBook.planUnit === 'chapter') return
    const start = normalizeStartNumber(startParam, TOTAL_CLAUSES)
    const nextStart = start - queue.length
    if (nextStart >= 1) {
      saveStartPreference(books.currentBook.id, {
        mode: 'custom',
        number: nextStart,
        direction: 'desc',
      })
    } else {
      saveStartPreference(books.currentBook.id, {
        mode: 'default',
        number: 1,
        direction: 'asc',
      })
    }
  }, [
    books.currentBook.id,
    books.currentBook.planUnit,
    finished,
    mode,
    order,
    queue.length,
    startParam,
    TOTAL_CLAUSES,
  ])

  const handleCustomBack = (event: MouseEvent<HTMLAnchorElement>) => {
    if (mode !== 'custom' || finished || queue.length === 0) return
    event.preventDefault()
    const shouldSave = window.confirm('保存当前自选进度，下次继续吗？')
    if (shouldSave) {
      saveCustomQueue({
        bookId: books.currentBook.id,
        itemIds: queue,
        index,
      })
      markCustomQueueExited()
    } else {
      clearCustomQueue(books.currentBook.id)
    }
    navigate('/library')
  }

  const toggleHint = (key: HintKey) => {
    setHints((previousHints) => ({ ...previousHints, [key]: !previousHints[key] }))
    if (key === 'cloze') {
      setRevealed(new Set())
      setClozeSetIndex(0)
    }
  }

  const resetHints = () => {
    setHints(EMPTY_HINTS)
    setRevealed(new Set())
    setClozeSetIndex(0)
  }

  /** 换一组挖空：长条文配了两套，切换后清空已点开的关键词。 */
  const switchClozeSet = () => {
    if (clozeSets.length < 2) return
    setClozeSetIndex((current) => (current + 1) % clozeSets.length)
    setRevealed(new Set())
  }

  const revealBlank = (blankIndex: number) => {
    setRevealed((previousSet) => {
      const next = new Set(previousSet)
      next.add(blankIndex)
      return next
    })
  }

  const handleRate = (rating: Rating) => {
    if (!currentId) return
    if (!isPractice) rate(currentId, rating)
    setRatings((previousRatings) => ({
      ...previousRatings,
      [rating]: previousRatings[rating] + 1,
    }))
    setTypingOpen(false)
    setTypedText('')
    setTypingSubmitted(false)
    resetHints()
    setIndex((previousIndex) => previousIndex + 1)
  }

  const goToIndex = (nextIndex: number) => {
    if (nextIndex < 0 || nextIndex >= queue.length) return
    setTypingOpen(false)
    setTypedText('')
    setTypingSubmitted(false)
    resetHints()
    setIndex(nextIndex)
  }

  const toggleTyping = () => {
    if (typingSubmitted) {
      setTypedText('')
      setTypingSubmitted(false)
      return
    }
    if (typingOpen) {
      setTypingOpen(false)
      setTypedText('')
      return
    }
    resetHints()
    setTypingOpen(true)
    setTypedText('')
    setTypingSubmitted(false)
  }

  const submitTyping = () => {
    if (!typedText.trim()) return
    setTypingSubmitted(true)
  }

  const restartTyping = () => {
    setTypedText('')
    setTypingSubmitted(false)
  }

  const handleMottoEdit = () => {
    if (!canEdit) {
      setMottoError('坚持 3 天才能更换座右铭哦，继续加油！')
      return
    }
    setMottoError('')
    setMottoEditOpen(true)
  }

  const remainingNew = useMemo(
    () => getNewItemIds(progress, itemIds).length,
    [itemIds, progress],
  )
  const dueNow = getDueCount(new Date(), progress, itemIds)

  if (queue.length === 0) {
    return (
      <AppShell showNav={false}>
        <div className="flex flex-1 flex-col px-5">
          <div className="pt-5">
            <Link
              to={backTo}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
              aria-label={backLabel}
            >
              <IconChevronLeft className="h-4 w-4" />
            </Link>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center pb-16 text-center">
            <Seal
              char={
                mode === 'practice' || mode === 'custom'
                  ? '选'
                  : mode === 'single'
                    ? '失'
                    : mode === 'review'
                      ? '复'
                      : mode === 'yesterday'
                        ? '温'
                        : '诵'
              }
              size="lg"
            />
            <h1 className="mt-5 font-serif text-2xl font-semibold text-ink">
              {mode === 'practice' || mode === 'custom'
                ? '没有选中条文'
                : mode === 'single'
                  ? '没有找到这条条文'
                  : mode === 'review'
                    ? '今天没有待复习'
                    : mode === 'yesterday'
                      ? '昨天没有可复习的记录'
                      : '范围内已无新条文'}
            </h1>
            <p className="mt-2 max-w-[260px] text-sm leading-relaxed text-ink-faint">
              {mode === 'practice' || mode === 'custom'
                ? '请回经文库重新勾选要背诵的条文。'
                : mode === 'single'
                  ? '这条条文可能不在当前词库中，请回经文库重新选择。'
                  : mode === 'review'
                    ? '按计划复习已完成。可以去背新条文，或明天再来。'
                    : mode === 'yesterday'
                      ? '昨天还没有正式自评记录，今天可以直接开始新内容。'
                      : `当前词库的 ${TOTAL_CLAUSES} 条都已经背过。可以查看统计，或复习到期的条文。`}
            </p>
            <div className="mt-6 flex w-full max-w-[300px] flex-col gap-2.5">
              {mode === 'yesterday' ? (
                <Link
                  to={`/recite?mode=new&count=${progress.settings.sessionSize}${orderSuffix}`}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal"
                >
                  去背今天的新内容
                  <IconArrowRight className="h-4 w-4" />
                </Link>
              ) : null}
              {mode === 'single' || mode === 'practice' || mode === 'custom' ? (
                <Link
                  to="/library"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal"
                >
                  返回经文库
                  <IconArrowRight className="h-4 w-4" />
                </Link>
              ) : null}
              {mode === 'review' && remainingNew > 0 ? (
                <Link
                  to={`/recite?mode=new&count=${progress.settings.sessionSize}${orderSuffix}`}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal"
                >
                  去背 {Math.min(progress.settings.sessionSize, remainingNew)} 条新条文
                  <IconArrowRight className="h-4 w-4" />
                </Link>
              ) : null}
              {mode === 'new' && dueNow > 0 ? (
                <Link
                  to={`/recite?mode=review${orderSuffix}`}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal"
                >
                  去复习 {dueNow} 条
                  <IconArrowRight className="h-4 w-4" />
                </Link>
              ) : null}
              <Link
                to="/stats"
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-paper-line bg-paper-light px-5 text-sm text-ink-soft"
              >
                查看统计
              </Link>
            </div>
            <p className="mt-6 text-[10px] text-ink-faint">
              {shanghanData.source} · 共 {TOTAL_CLAUSES} 条
            </p>
            <div className="mt-6 w-full text-left">
              <Disclaimer compact />
            </div>
          </div>
        </div>
      </AppShell>
    )
  }

  if (mode === 'practice' && finished) {
    return (
      <AppShell showNav={false}>
        <div className="flex flex-1 flex-col px-5">
          <div className="pt-5">
            <Link
              to="/library"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
              aria-label="返回经文库"
            >
              <IconChevronLeft className="h-4 w-4" />
            </Link>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center pb-16 text-center animate-fade-up">
            <Seal char="成" size="xl" />
            <h1 className="mt-6 font-serif text-[30px] font-semibold tracking-wide text-ink">
              自由练习完成
            </h1>
            <p className="mt-2 text-sm text-ink-faint">
              共 {queue.length} 条 · 正在返回经文库…
            </p>
            <span className="mt-6 h-6 w-6 animate-spin rounded-full border-2 border-paper-line border-t-cinnabar" />
            <p className="mt-4 text-[11px] text-ink-faint">本次练习不计入首页任务与复习排期</p>
          </div>
        </div>
      </AppShell>
    )
  }

  if (finished) {
    const nextDueItem = queue
      .map((itemId) => progress.items[itemId])
      .filter(Boolean)
      .sort((a, b) => a.nextReviewAt.localeCompare(b.nextReviewAt))[0]

    return (
      <AppShell showNav={false}>
        <div className="flex flex-1 flex-col px-5">
          <div className="flex items-center justify-between pt-5">
            <Link
              to={backTo}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
              aria-label={backLabel}
            >
              <IconChevronLeft className="h-4 w-4" />
            </Link>
            <span className="text-[10px] tracking-[0.2em] text-ink-faint">SESSION COMPLETE</span>
            <span className="h-10 w-10" />
          </div>

          <div className="flex flex-1 flex-col items-center justify-center pb-10 text-center animate-fade-up">
            <Seal char="成" size="xl" />
            <h1 className="mt-6 font-serif text-[30px] font-semibold tracking-wide text-ink">
              {mode === 'review'
                ? '复习完成'
                : mode === 'yesterday'
                  ? '温故完成'
                  : mode === 'single'
                    ? '重背完成'
                    : mode === 'custom'
                      ? '自选完成'
                      : '本组完成'}
            </h1>
            <p className="mt-2 text-sm text-ink-faint">
              {mode === 'single'
                ? '这条已重新自评，复习计划已更新。'
                : mode === 'custom'
                  ? `共 ${queue.length} 条自选条文 · 自评已写入复习计划`
                  : `共 ${queue.length} 条 · 如实自评，比一次背很多更重要`}
            </p>

            <div className="mt-7 grid w-full max-w-[360px] grid-cols-3 divide-x divide-paper-line/70 rounded-2xl border border-paper-line/80 bg-paper-light py-4 shadow-card">
              <div>
                <p className="font-serif text-2xl font-semibold text-cinnabar">{ratings.unfamiliar}</p>
                <p className="mt-1 text-[10px] text-ink-faint">不熟</p>
              </div>
              <div>
                <p className="font-serif text-2xl font-semibold text-amber">{ratings.fuzzy}</p>
                <p className="mt-1 text-[10px] text-ink-faint">模糊</p>
              </div>
              <div>
                <p className="font-serif text-2xl font-semibold text-jade">{ratings.familiar}</p>
                <p className="mt-1 text-[10px] text-ink-faint">已背熟</p>
              </div>
            </div>

            {nextDueItem ? (
              <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-jade-soft px-3 py-1.5 text-[11px] text-jade">
                <IconSparkle className="h-3.5 w-3.5" />
                最近一次复习：{relativeDueLabel(nextDueItem.nextReviewAt)}
              </p>
            ) : null}

            <div className="mt-8 flex w-full max-w-[320px] flex-col gap-2.5">
              <Link
                to={mode === 'single' || mode === 'custom' ? '/library' : '/'}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal"
              >
                {mode === 'single' || mode === 'custom' ? '返回经文库' : '返回首页'}
                <IconArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/stats"
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-paper-line bg-paper-light px-5 text-sm text-ink-soft"
              >
                查看统计
              </Link>
            </div>

            {mode === 'new' && remainingNew > 0 ? (
              <p className="mt-4 text-[11px] text-ink-faint">
                还有 {remainingNew} 条新条文，可回首页继续。
              </p>
            ) : null}
          </div>

          <div className="pb-6">
            <Disclaimer compact />
          </div>
        </div>
      </AppShell>
    )
  }

  if (!clause) {
    return null
  }

  return (
    <AppShell showNav={false}>
      <header className="px-5 pb-3 pt-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            to={backTo}
            onClick={handleCustomBack}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft transition active:scale-95"
            aria-label={backLabel}
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 text-center">
            <p className="truncate text-[10px] font-medium tracking-wide text-ink-soft">
              {books.currentBook.title} · {books.currentBook.version}
            </p>
            <p className="mt-0.5 truncate text-[9px] tracking-[0.18em] text-ink-faint">
              {isChapterBook && currentChapterIndex
                ? `当前进度：正在背 第 ${currentChapterIndex} 篇`
                : `${modeLabel} · ${scopeLabel}`}
            </p>
            <p className="mt-0.5 truncate text-[10px] text-ink-faint tabular-nums">
              {isChapterBook
                ? `${modeLabel} · ${scopeLabel} · 第 ${index + 1} / 共 ${queue.length} 条`
                : `第 ${index + 1} / 共 ${queue.length} 条`}
              {order === 'desc' ? ' · 倒序' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRecordingOpen(true)}
            className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft transition active:scale-95"
            aria-label="打开录音对照"
          >
            <IconMic className="h-4 w-4" />
            {hasAudio ? (
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-cinnabar ring-2 ring-paper-light" />
            ) : null}
          </button>
        </div>
        <ProgressBar value={index} total={queue.length} className="mt-4" />
        {isPractice ? (
          <div className="mt-3 rounded-xl border border-amber/20 bg-amber-soft/60 px-3 py-2 text-[10px] leading-relaxed text-amber">
            自由练习 · 不计入首页任务与复习排期
          </div>
        ) : null}
      </header>

      <main className="flex-1 px-5 pb-8">
        {motto ? (
          <div className="mb-3 rounded-2xl border border-cinnabar/15 bg-cinnabar-soft/45 px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[9px] tracking-[0.22em] text-cinnabar/65">今日座右铭</p>
                <p className="mt-1 font-serif text-[15px] leading-relaxed text-ink">
                  {motto.text}
                </p>
              </div>
              <button
                type="button"
                onClick={handleMottoEdit}
                className="shrink-0 rounded-full border border-cinnabar/20 bg-paper-light/70 px-2.5 py-1 text-[10px] text-cinnabar transition hover:bg-paper-light"
              >
                修改
              </button>
            </div>
            {mottoError ? (
              <p className="mt-2 text-[10px] leading-relaxed text-cinnabar">
                {mottoError}
              </p>
            ) : !canEdit ? (
              <p className="mt-2 text-[10px] text-ink-faint">
                还差 {Math.max(0, 3 - daysSinceFirstUse)} 天可修改 · 连续打卡满 3 天也可解锁
              </p>
            ) : null}
          </div>
        ) : null}

        <div key={clause.id} className="animate-fade-up">
          <section
            className={cn(
              'relative overflow-hidden rounded-[1.75rem] border bg-paper-light px-5 py-5 shadow-card transition-colors',
              displayMode === 'hidden' ? 'border-paper-line/80' : 'border-cinnabar/15',
            )}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-baseline gap-1.5">
                <span className="text-[10px] tracking-[0.2em] text-ink-faint">第</span>
                <span className="font-serif text-[22px] font-semibold leading-none text-cinnabar">
                  {clause.number}
                </span>
                <span className="text-[10px] tracking-[0.2em] text-ink-faint">条</span>
              </span>
              <span className="max-w-[45%] truncate rounded-full bg-ink/[0.045] px-2.5 py-1 text-[10px] text-ink-faint">
                {clause.chapterShortTitle}
              </span>
            </div>

            {hints.pinyin && hasPinyin ? (
              <div className="mt-3 rounded-xl border border-cinnabar/15 bg-cinnabar-soft/35 px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[9px] tracking-[0.2em] text-cinnabar/65">读音提示</p>
                  <button
                    type="button"
                    onClick={() => setPinyinDictOpen(true)}
                    className="text-[10px] text-cinnabar/80 underline decoration-cinnabar/25 underline-offset-4"
                  >
                    管理词典
                  </button>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                  {clausePinyin.map((item) => (
                    <span key={item.term} className="font-serif text-[13px] text-ink-soft">
                      {item.term}
                      <span className="font-sans text-[11px] text-cinnabar/80">
                        （{item.readings}）
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {displayMode === 'hidden' ? (
              <div className="flex min-h-[242px] flex-col items-center justify-center py-8 text-center">
                <span className="pointer-events-none absolute bottom-3 right-3 select-none font-serif text-[88px] leading-none text-ink/[0.035]" aria-hidden="true">
                  {clause.number}
                </span>
                <Seal char="默" size="lg" className="opacity-90" />
                <p className="mt-4 font-serif text-lg font-semibold tracking-wide text-ink">
                  原文已隐藏
                </p>
                <p className="mt-1.5 max-w-[240px] text-[11px] leading-relaxed text-ink-faint">
                  {typingOpen
                    ? '请在下方输入框里打出你记得的原文，提交后逐字核对。'
                    : '先在心里默背一遍。卡住时，再打开下方的提示开关；首字和挖空也可以单独使用。'}
                </p>
                {!typingOpen ? (
                  <button
                    type="button"
                    onClick={() => setHints((previousHints) => ({ ...previousHints, original: true }))}
                    className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-paper-line bg-paper px-4 text-xs text-ink-soft transition hover:border-cinnabar/35 hover:text-cinnabar"
                  >
                    <IconEye className="h-3.5 w-3.5" />
                    显示原文
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="min-h-[242px] pt-4">
                <ClauseText
                  original={clause.original}
                  keywords={activeClozeSet}
                  mode={displayMode}
                  revealed={revealed}
                  onReveal={revealBlank}
                />
                {displayMode === 'cloze' ? (
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <p className="text-[10px] text-ink-faint">
                      点击虚线下划线显示关键词 · 已显示 {revealed.size} 处
                    </p>
                    {hasMultipleClozeSets ? (
                      <button
                        type="button"
                        onClick={switchClozeSet}
                        className="shrink-0 rounded-full border border-paper-line bg-paper px-2.5 py-1 text-[10px] text-ink-soft"
                      >
                        换一组（
                        {Math.min(clozeSetIndex, clozeSets.length - 1) + 1}/{clozeSets.length}）
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}

            {clauseFormulas.length > 0 ? (
              <div className="mt-4 border-t border-paper-line/60 pt-3">
                <button
                  type="button"
                  onClick={() => setFormulaOpen((open) => !open)}
                  aria-expanded={formulaOpen}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-paper-line/70 bg-paper px-3 py-2 text-left transition hover:border-cinnabar/30"
                >
                  <span className="min-w-0">
                    <span className="block text-[9px] tracking-[0.2em] text-ink-faint">
                      方剂组成与用法
                    </span>
                    <span className="mt-0.5 block truncate font-serif text-[12px] text-ink-soft">
                      {clauseFormulas.map((formula) => formula.name).join('、')}
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] text-cinnabar">
                    {formulaOpen ? '收起' : '查看'}
                  </span>
                </button>
                {formulaOpen ? (
                  <div className="mt-2 space-y-2">
                    {clauseFormulas.map((formula) => (
                      <div
                        key={formula.name}
                        className="rounded-xl border border-paper-line/70 bg-paper px-3 py-2.5"
                      >
                        <p className="font-serif text-[13px] font-semibold text-ink">
                          {formula.name}
                        </p>
                        <p className="mt-1.5 text-[9px] tracking-[0.18em] text-ink-faint">组成</p>
                        <p className="mt-0.5 font-serif text-[12px] leading-relaxed text-ink-soft">
                          {formula.composition || '原方阙'}
                        </p>
                        <p className="mt-2 text-[9px] tracking-[0.18em] text-ink-faint">用法</p>
                        <p className="mt-0.5 font-serif text-[12px] leading-relaxed text-ink-soft">
                          {formula.usage}
                        </p>
                        <p className="mt-1.5 text-[9px] text-ink-faint">
                          来源：《伤寒论》原文（{formula.source}）
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>

          {!typingOpen ? (
            <>
          <div className="mt-3 flex items-center justify-between px-1">
            <span className="text-[10px] tracking-wide text-ink-faint">
              提示开关 · 可独立开启
            </span>
            {activeHintCount > 0 ? (
              <button
                type="button"
                onClick={resetHints}
                className="rounded-full px-2 py-0.5 text-[10px] text-ink-faint transition hover:bg-ink/[0.05] hover:text-cinnabar"
              >
                全部关闭
              </button>
            ) : (
              <span className="text-[10px] text-ink-faint/70">点按切换</span>
            )}
          </div>

          <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-2xl border border-paper-line/80 bg-paper-light p-1.5">
            {TEXT_TOOLS.map((tool) => {
              const Icon = tool.icon
              const active = hints[tool.key]
              const unavailableReason =
                tool.key === 'pinyin' && !hasPinyin
                  ? '暂无读音'
                  : tool.key === 'cloze' && !hasKeywords
                    ? '暂无关键词'
                    : ''
              const unavailable = unavailableReason !== ''
              return (
                <button
                  key={tool.key}
                  type="button"
                  onClick={() => toggleHint(tool.key)}
                  disabled={unavailable}
                  aria-pressed={active}
                  aria-label={
                    unavailable
                      ? `本条文${unavailableReason}`
                      : active
                        ? `${tool.label}，已开启，点击关闭`
                        : `${tool.label}，点击开启`
                  }
                  className={cn(
                    'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-1.5 text-[11px] font-medium transition-colors',
                    active
                      ? 'bg-ink text-paper-light shadow-sm'
                      : 'text-ink-soft hover:bg-ink/[0.045]',
                    unavailable && 'cursor-not-allowed opacity-40',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    {unavailable ? unavailableReason : active ? tool.activeLabel : tool.label}
                  </span>
                </button>
              )
            })}
          </div>

          {textHintCount > 1 ? (
            <p className="mt-2 px-1 text-[10px] leading-relaxed text-ink-faint">
              {hints.original && hints.cloze
                ? '原文 + 挖空：保留全文语境，只隐藏关键词。'
                : hints.first && hints.cloze
                  ? '首字 + 挖空：当前优先显示关键词挖空。'
                  : '原文 + 首字：原文已显示，首字提示不再额外遮挡。'}
            </p>
          ) : null}

          <button
            type="button"
            onClick={() => toggleHint('note')}
            aria-pressed={hints.note}
            className={cn(
              'mt-2 flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition',
              hints.note
                ? 'border-cinnabar/25 bg-cinnabar-soft/50 text-cinnabar'
                : 'border-paper-line/80 bg-paper-light text-ink-soft hover:border-cinnabar/25',
            )}
          >
            <span className="flex items-center gap-2 text-xs font-medium">
              <IconInfo className="h-4 w-4" />
              {hasLearningHint
                ? hints.note
                  ? '收起学习提示'
                  : '查看学习提示'
                : '本条文暂无学习提示'}
            </span>
            <span className="text-[10px] opacity-65">
              {hints.note ? '已展开' : hasLearningHint ? '独立于原文' : '可自行添加'}
            </span>
          </button>

          {hints.note ? (
            <div className="mt-2 rounded-2xl border border-paper-line/80 bg-[#f7f0e1] px-4 py-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-[10px] font-medium tracking-wide text-ink-faint">
                    学习提示
                    {customNote ? (
                      <span className="rounded-full bg-amber-soft/80 px-1.5 py-0.5 text-[9px] font-normal text-amber">
                        自定义
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                    {effectiveNote || '暂无内建提要，点右侧铅笔可以自己写一条。'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNoteEditorOpen(true)}
                  aria-label={customNote ? '编辑我的学习提示' : '添加我的学习提示'}
                  title={customNote ? '编辑我的学习提示' : '添加我的学习提示'}
                  className="-mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-faint transition hover:bg-ink/[0.06] hover:text-cinnabar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinnabar/35"
                >
                  <IconPencil className="h-3.5 w-3.5" />
                </button>
              </div>
              {clause.translation ? (
                <div className={effectiveNote ? 'mt-3 border-t border-paper-line/60 pt-3' : ''}>
                  <p className="text-[10px] font-medium tracking-wide text-ink-faint">
                    参考译文
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                    {clause.translation}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
            </>
          ) : null}

          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={toggleTyping}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-cinnabar/25 bg-cinnabar-soft/50 px-3.5 text-xs font-medium text-cinnabar transition active:scale-[0.99]"
            >
              <IconKeyboard className="h-3.5 w-3.5" />
              {!typingOpen ? '打字默写' : typingSubmitted ? '重新默写' : '退出默写'}
            </button>
            <span className="text-[10px] text-ink-faint">
              {typingOpen && !typingSubmitted ? '提交后逐字核对' : '默写后核对原文'}
            </span>
          </div>

          {typingOpen ? (
            <TypingPractice
              original={clause.original}
              value={typedText}
              submitted={typingSubmitted}
              onChange={setTypedText}
              onSubmit={submitTyping}
              onRestart={restartTyping}
            />
          ) : null}

          {!typingOpen || typingSubmitted ? (
            <div className="mt-4">
              <RatingButtons previous={previous} onRate={handleRate} practice={isPractice} />
            </div>
          ) : (
            <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-center text-[10px] text-ink-faint">
              先提交默写核对，再进行三档评分
            </p>
          )}

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => goToIndex(index - 1)}
              disabled={index === 0}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-paper-line bg-paper-light px-4 text-xs text-ink-soft transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="上一条"
            >
              <IconChevronLeft className="h-3.5 w-3.5" />
              上一条
            </button>
            <button
              type="button"
              onClick={() => goToIndex(index + 1)}
              disabled={index >= queue.length - 1}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-paper-line bg-paper-light px-4 text-xs text-ink-soft transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="下一条"
            >
              下一条
              <IconChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setRecordingOpen(true)}
            className="mt-4 flex w-full items-center justify-between gap-3 rounded-2xl border border-paper-line/80 bg-paper-light p-4 text-left shadow-card transition active:scale-[0.995]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
                <IconMic className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">录音对照</p>
                <p className="mt-0.5 truncate text-[11px] text-ink-faint">
                  {hasAudio ? '本次录音，可回放对照' : '录下背诵，回放时对照原文'}
                </p>
              </div>
            </div>
            <span className="flex shrink-0 items-center gap-0.5 text-[11px] text-cinnabar/75">
              {hasAudio ? '已录音' : '去录音'}
              <IconChevronRight className="h-3.5 w-3.5" />
            </span>
          </button>

          <div className="mt-1">
            <Disclaimer compact />
          </div>
        </div>
      </main>

      <RecordingSheet
        open={recordingOpen}
        onClose={() => {
          setRecordingOpen(false)
          setHasAudio(false)
        }}
        clause={clause}
        onSaved={(hasRecording) => setHasAudio(hasRecording)}
      />

      <MottoDialog
        open={mottoEditOpen}
        mode="edit"
        onClose={() => {
          setMottoEditOpen(false)
          setMottoError('')
        }}
      />

      <PinyinDictionaryDialog
        open={pinyinDictOpen}
        onClose={() => setPinyinDictOpen(false)}
      />

      {clause ? (
        <NoteEditorDialog
          open={noteEditorOpen}
          onClose={() => setNoteEditorOpen(false)}
          clauseNumber={clause.number}
          original={clause.original}
          defaultNote={clause.note}
          overrideNote={customNote}
          onSave={(text) =>
            setNoteOverrides((previous) => saveNoteOverride(previous, clause.id, text))
          }
          onReset={() =>
            setNoteOverrides((previous) => clearNoteOverride(previous, clause.id))
          }
        />
      ) : null}
    </AppShell>
  )
}
