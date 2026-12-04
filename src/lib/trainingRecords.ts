export const TRAIN_RECORDS_KEY = 'shanghan.train.records.v1'

export interface TrainingScore {
  位置: number
  病性: number
  病机: number
  方药: number
  思路: number
  total: number
}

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
  score: TrainingScore
  reasons: Record<string, string>
  answers: TrainingAnswers
  reply: string
  unsure: string
  openBook: boolean
  hintUsed: boolean
  completed: boolean
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

export function loadTrainingRecords(storage: StorageLike = window.localStorage): TrainingRecord[] {
  try {
    const raw = storage.getItem(TRAIN_RECORDS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (record): record is TrainingRecord =>
        Boolean(record) &&
        typeof record.caseId === 'string' &&
        typeof record.at === 'string' &&
        record.score &&
        typeof record.score.total === 'number',
    )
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

export function emptyScore(): TrainingScore {
  return { 位置: 0, 病性: 0, 病机: 0, 方药: 0, 思路: 0, total: 0 }
}
