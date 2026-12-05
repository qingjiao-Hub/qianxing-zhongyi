import { describe, expect, it } from 'vitest'
import {
  TRAIN_RECORDS_KEY,
  latestRecordFor,
  loadTrainingRecords,
  saveTrainingRecord,
  type TrainingRecord,
} from './trainingRecords'
import { parseFeedback } from './trainingFeedback'

class MemoryStorage {
  data = new Map<string, string>()
  getItem(key: string) {
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.data.set(key, value)
  }
}

const feedbackRaw = [
  '[KEEP|病机] 营卫不和 ||| 抓住了汗出恶风。',
  '[NEXT] 你会先用哪一个症状分表虚与表实？',
].join('\n')

const record: TrainingRecord = {
  caseId: 'case-1',
  at: '2026-12-04T10:00:00.000Z',
  feedback: parseFeedback(feedbackRaw),
  feedbackRaw,
  answers: { 位置: '太阳', 病性: '发热', 病机: '营卫不和', 方药: '桂枝 9', 思路: '解表' },
  reply: '半对，因为...',
  unsure: '为什么不是麻黄汤',
  openBook: false,
  hintUsed: true,
  completed: true,
  durationMs: 95_000,
}

describe('训练记录', () => {
  it('保存后按时间读取，保留客观事实与反馈', () => {
    const storage = new MemoryStorage()
    saveTrainingRecord(record, storage)
    const records = loadTrainingRecords(storage)
    expect(records).toHaveLength(1)
    expect(records[0].feedback.keep).toHaveLength(1)
    expect(records[0].feedbackRaw).toContain('[NEXT]')
    expect(records[0].hintUsed).toBe(true)
    expect(records[0].durationMs).toBe(95_000)
    expect(latestRecordFor(records, 'case-1')?.reply).toContain('半对')
    expect(storage.getItem(TRAIN_RECORDS_KEY)).not.toBeNull()
  })

  it('损坏记录安全返回空数组', () => {
    const storage = new MemoryStorage()
    storage.setItem(TRAIN_RECORDS_KEY, 'not-json')
    expect(loadTrainingRecords(storage)).toEqual([])
  })
})
