import { describe, expect, it } from 'vitest'
import {
  TRAIN_RECORDS_KEY,
  latestRecordFor,
  loadTrainingRecords,
  saveTrainingRecord,
  type TrainingRecord,
} from './trainingRecords'

class MemoryStorage {
  data = new Map<string, string>()
  getItem(key: string) {
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.data.set(key, value)
  }
}

const record: TrainingRecord = {
  caseId: 'case-1',
  at: '2026-12-04T10:00:00.000Z',
  score: { 位置: 2, 病性: 1, 病机: 1, 方药: 2, 思路: 1, total: 7 },
  reasons: { 位置: 'a', 病性: 'b', 病机: 'c', 方药: 'd', 思路: 'e' },
  answers: { 位置: '太阳', 病性: '发热', 病机: '营卫不和', 方药: '桂枝 9', 思路: '解表' },
  reply: '半对，因为...',
  unsure: '为什么不是麻黄汤',
  openBook: false,
  hintUsed: true,
  completed: true,
}

describe('训练记录', () => {
  it('保存后按时间读取，字段完整', () => {
    const storage = new MemoryStorage()
    saveTrainingRecord(record, storage)
    const records = loadTrainingRecords(storage)
    expect(records).toHaveLength(1)
    expect(records[0].score.total).toBe(7)
    expect(records[0].hintUsed).toBe(true)
    expect(latestRecordFor(records, 'case-1')?.reply).toContain('半对')
    expect(storage.getItem(TRAIN_RECORDS_KEY)).not.toBeNull()
  })

  it('损坏记录安全返回空数组', () => {
    const storage = new MemoryStorage()
    storage.setItem(TRAIN_RECORDS_KEY, 'not-json')
    expect(loadTrainingRecords(storage)).toEqual([])
  })
})
