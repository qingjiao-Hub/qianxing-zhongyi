import { emptyFeedback, type TrainingFeedback } from './trainingFeedback'

export const TRAIN_RECORDS_KEY = 'shanghan.train.records.v1'

export type TrainingAnswers = {
  位置: string
  病性: string
  病机: string
  方药: string
  思路: string
}

export interface TrainingRecord {
  caseId: string
  at: string
  feedback: TrainingFeedback
  feedbackRaw: string
  answers: TrainingAnswers
  reply: string
  unsure: string
  openBook: boolean
  hintUsed: boolean
  completed: boolean
  durationMs?: number
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

export function loadTrainingRecords(storage: StorageLike = window.localStorage): TrainingRecord[] {
  try {
    const raw = storage.getItem(TRAIN_RECORDS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (record): record is Record<string, unknown> =>
          Boolean(record) &&
          typeof record === 'object' &&
          typeof (record as Record<string, unknown>).caseId === 'string' &&
          typeof (record as Record<string, unknown>).at === 'string',
      )
      .map((record) => ({
        caseId: String(record.caseId),
        at: String(record.at),
        feedback:
          record.feedback && typeof record.feedback === 'object'
            ? (record.feedback as TrainingFeedback)
            : emptyFeedback(),
        feedbackRaw: typeof record.feedbackRaw === 'string' ? record.feedbackRaw : '',
        answers: (record.answers as TrainingAnswers) ?? { 位置: '', 病性: '', 病机: '', 方药: '', 思路: '' },
        reply: typeof record.reply === 'string' ? record.reply : '',
        unsure: typeof record.unsure === 'string' ? record.unsure : '',
        openBook: Boolean(record.openBook),
        hintUsed: Boolean(record.hintUsed),
        completed: Boolean(record.completed),
        durationMs: typeof record.durationMs === 'number' ? record.durationMs : undefined,
      }))
  } catch {
    return []
  }
}

export function saveTrainingRecord(
  record: TrainingRecord,
  storage: StorageLike = window.localStorage,
): TrainingRecord[] {
  const records = [...loadTrainingRecords(storage), record].sort((a, b) =>
    b.at.localeCompare(a.at),
  )
  try {
    storage.setItem(TRAIN_RECORDS_KEY, JSON.stringify(records))
  } catch {
    // 本地存储不可用时仍返回本次内存结果。
  }
  return records
}

export function latestRecordFor(
  records: TrainingRecord[],
  caseId: string,
): TrainingRecord | undefined {
  return records.find((record) => record.caseId === caseId)
}
