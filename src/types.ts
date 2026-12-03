export type Rating = 'unfamiliar' | 'fuzzy' | 'familiar'

export type SessionMode = 'new' | 'review' | 'single' | 'practice' | 'custom' | 'yesterday'

export type SessionSize = number

export type ChapterPlanMode = 'whole' | 'split'

export type RecordingTag = 'missed' | 'typo' | 'unfamiliar'

export interface ItemProgress {
  itemId: string
  mastery: Rating
  /** 0 = 1 天后，1 = 3 天后，2 = 7 天后，3 = 15 天后 */
  stage: number
  nextReviewAt: string
  lastReviewedAt: string
  reviewCount: number
}

export interface DailyLog {
  reviewed: number
  newLearned: number
  /** 当天实际自评过的条文 id；旧版本数据可能没有这个字段。 */
  itemIds?: string[]
}

export interface StudySettings {
  sessionSize: SessionSize
  /** 黄帝内经/金匮要略按篇规划时使用 */
  chapterPlanMode?: ChapterPlanMode
  chapterSplitDays?: number
}

export interface ProgressState {
  version: 1
  /** 第一版不登录，仅预留字段。 */
  userId: string | null
  items: Record<string, ItemProgress>
  daily: Record<string, DailyLog>
  settings: StudySettings
}

export interface Clause {
  id: string
  number: string
  original: string
  keywords: string[]
  note: string
  translation: string
  /** 可选：历代名家注解，形如「【成无己《注解伤寒论》】……【柯琴《伤寒来苏集》】……」 */
  annotations?: string
  /** 可选：词条 -> 拼音，例如 { "几几": "shū shū / jǐ jǐ" } */
  pinyin?: Record<string, string>
}

/** 用户自建的「学习提示」覆盖表：条文 id -> 提示正文。 */
export type NoteOverrides = Record<string, string>

export interface Chapter {
  id: string
  title: string
  shortTitle: string
  items: Clause[]
}

export interface CorpusClause extends Clause {
  chapterId: string
  chapterTitle: string
  chapterShortTitle: string
}

export interface ShanghanData {
  version: string
  source: string
  editionNote: string
  chapters: Chapter[]
}

export type StatusKey = 'new' | 'fuzzy' | 'familiar' | 'review'

export interface StatusMeta {
  key: StatusKey
  label: string
}

export interface RecordingDoc {
  itemId: string
  blob?: Blob
  mimeType?: string
  duration: number
  tags: RecordingTag[]
  note: string
  updatedAt: string
}
