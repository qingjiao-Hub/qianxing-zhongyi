import type { TrainingCase } from './training'

export const RESEARCH_QUESTIONS = [
  '初诊时，医者抓住的关键症状是哪几个？',
  '复诊时症状变了什么？他为什么改方（或守方）？',
  '如果只给你初诊的信息，你会怎么辨？',
] as const

export const RESEARCH_NOTES_PREFIX = 'shanghan.research.notes.v1.'
export const RESEARCH_READ_KEY = 'shanghan.research.read.v1'

export interface ResearchSection {
  title: string
  text: string
}

const VISIT_MARKER =
  /(?=翌日|次日|越日|隔日|复诊|再诊|三日后|数日后|(?:[一二三四五六七八九十百]+|\d+)日后)/

/** 按常见复诊时间词切分；没有标记时保留一整段“一诊”。 */
export function splitVisitText(text: string): ResearchSection[] {
  const value = text.trim()
  if (!value) return []
  const chunks = value.split(VISIT_MARKER).map((chunk) => chunk.trim()).filter(Boolean)
  const labels = ['一诊', '二诊', '三诊', '四诊', '五诊', '六诊', '七诊', '八诊', '九诊']
  return chunks.map((chunk, index) => ({
    title: labels[index] ?? `第${index + 1}诊`,
    text: chunk,
  }))
}

export function researchNoteKey(caseId: string): string {
  return `${RESEARCH_NOTES_PREFIX}${caseId}`
}

export function loadResearchNotes(
  caseId: string,
  storage: Pick<Storage, 'getItem'> = window.localStorage,
): string[] {
  try {
    const raw = storage.getItem(researchNoteKey(caseId))
    if (!raw) return ['', '', '']
    const values = JSON.parse(raw)
    return RESEARCH_QUESTIONS.map((_, index) =>
      Array.isArray(values) && typeof values[index] === 'string' ? values[index] : '',
    )
  } catch {
    return ['', '', '']
  }
}

export function saveResearchNotes(
  caseId: string,
  notes: string[],
  storage: Pick<Storage, 'setItem'> = window.localStorage,
): void {
  try {
    storage.setItem(researchNoteKey(caseId), JSON.stringify(notes.slice(0, 3)))
  } catch {
    // 本地记录失败不阻塞阅读。
  }
}

export function markResearchRead(
  caseId: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> = window.localStorage,
): void {
  try {
    const raw = storage.getItem(RESEARCH_READ_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    const ids = new Set<string>(Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [])
    ids.add(caseId)
    storage.setItem(RESEARCH_READ_KEY, JSON.stringify([...ids]))
  } catch {
    // ignore
  }
}

export function loadResearchReadCount(
  storage: Pick<Storage, 'getItem'> = window.localStorage,
): number {
  try {
    const raw = storage.getItem(RESEARCH_READ_KEY)
    const parsed = JSON.parse(raw ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string').length : 0
  } catch {
    return 0
  }
}

export function buildResearchQuestionPrompt(item: TrainingCase): string {
  return [
    '请阅读下面这则多诊医案，为研读它的学习者生成 3 个具体问题。',
    '问题要覆盖：初诊抓什么、复诊如何变化并为何改方或守方、如果只见初诊会怎么辨。',
    '只输出 3 个问题，每行一个，不要答案、不要点评、不要打分。',
    `【医案】${item.source_book}·${item.source_chapter}`,
    item.original_text,
  ].join('\n')
}

export function researchContext(item: TrainingCase): string {
  return [
    `《${item.source_book}》${item.source_chapter}`,
    item.original_text,
    ...(item.later_visits ?? []),
  ].join('\n\n')
}
