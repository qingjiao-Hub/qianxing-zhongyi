import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  PRESCRIPTION_STORAGE_KEY,
  clearPrescriptionRecords,
  deletePrescriptionRecord,
  getPrescriptionRecord,
  loadPrescriptionRecords,
  savePrescriptionAiAnswer,
  savePrescriptionRecord,
} from './prescriptionStorage'

const memory = new Map<string, string>()

const storage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memory.set(key, value)
  },
  removeItem: (key: string) => {
    memory.delete(key)
  },
}

beforeEach(() => {
  memory.clear()
  vi.stubGlobal('window', { localStorage: storage })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('跟师方本机存储', () => {
  it('新建后能读回，只写 localStorage', () => {
    const record = savePrescriptionRecord({
      name: '桂枝汤加减',
      herbText: '桂枝 9g\n白芍 9g',
      symptomText: '恶风、汗出',
    })
    expect(record.id).toBeTruthy()
    const loaded = loadPrescriptionRecords()
    expect(loaded).toHaveLength(1)
    expect(loaded[0].name).toBe('桂枝汤加减')
    expect(loaded[0].symptomText).toBe('恶风、汗出')
    expect(memory.get(PRESCRIPTION_STORAGE_KEY)).toContain('桂枝 9g')
  })

  it('编辑后保留 AI 结果；方药变化则清空旧 AI 结论', () => {
    const record = savePrescriptionRecord({
      name: '一号',
      herbText: '桂枝 9g',
      symptomText: '恶风',
    })
    savePrescriptionAiAnswer(record.id, '旧的分析')
    expect(getPrescriptionRecord(record.id)?.aiAnswer).toBe('旧的分析')

    const renamed = savePrescriptionRecord(
      { name: '二号', herbText: '桂枝 9g', symptomText: '恶风' },
      record.id,
    )
    expect(renamed.aiAnswer).toBe('旧的分析')

    const changed = savePrescriptionRecord(
      { name: '二号', herbText: '桂枝 9g、白芍 9g', symptomText: '恶风' },
      record.id,
    )
    expect(changed.aiAnswer).toBe('')
    expect(changed.aiUpdatedAt).toBeNull()
  })

  it('AI 结果更新后可读回，并记录时间', () => {
    const record = savePrescriptionRecord({ herbText: '桂枝 9g' })
    const updated = savePrescriptionAiAnswer(record.id, '## 一、病机推断\n太阳中风')
    expect(updated?.aiAnswer).toContain('太阳中风')
    expect(updated?.aiUpdatedAt).toBeTypeOf('number')
    expect(getPrescriptionRecord(record.id)?.aiAnswer).toContain('太阳中风')
  })

  it('删除与清空', () => {
    const record = savePrescriptionRecord({ herbText: '桂枝 9g' })
    expect(deletePrescriptionRecord(record.id)).toBe(true)
    expect(loadPrescriptionRecords()).toEqual([])
    expect(deletePrescriptionRecord('不存在')).toBe(false)

    savePrescriptionRecord({ herbText: '桂枝 9g' })
    clearPrescriptionRecords()
    expect(loadPrescriptionRecords()).toEqual([])
  })

  it('坏数据不会让页面崩掉', () => {
    memory.set(PRESCRIPTION_STORAGE_KEY, 'not json')
    expect(loadPrescriptionRecords()).toEqual([])
    memory.set(PRESCRIPTION_STORAGE_KEY, JSON.stringify([{ id: '', herbText: 'x' }, null]))
    expect(loadPrescriptionRecords()).toEqual([])
  })
})
