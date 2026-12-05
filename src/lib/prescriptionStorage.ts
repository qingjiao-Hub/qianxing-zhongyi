export interface PrescriptionRecord {
  id: string
  /** 处方名（可空，列表里显示「未命名处方」） */
  name: string
  herbText: string
  symptomText: string
  createdAt: number
  updatedAt: number
  /** AI 层生成的复盘全文，空字符串表示还没生成 */
  aiAnswer: string
  aiUpdatedAt: number | null
}

export const PRESCRIPTION_STORAGE_KEY = 'shanghan.prescriptions.v1'
export const PRESCRIPTION_MAX_RECORDS = 100
export const PRESCRIPTION_HERB_MAX = 4000
export const PRESCRIPTION_SYMPTOM_MAX = 4000
export const PRESCRIPTION_AI_MAX = 24000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sanitizeText(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+$/g, '').slice(0, max)
}

function normalizeTimestamp(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback
}

function normalizeRecord(value: unknown): PrescriptionRecord | null {
  if (!isRecord(value)) return null
  const id = typeof value.id === 'string' ? value.id.trim() : ''
  if (!id) return null
  const createdAt = normalizeTimestamp(value.createdAt, Date.now())
  const updatedAt = normalizeTimestamp(value.updatedAt, createdAt)
  return {
    id,
    name: sanitizeText(value.name, 60),
    herbText: sanitizeText(value.herbText, PRESCRIPTION_HERB_MAX),
    symptomText: sanitizeText(value.symptomText, PRESCRIPTION_SYMPTOM_MAX),
    createdAt,
    updatedAt,
    aiAnswer: sanitizeText(value.aiAnswer, PRESCRIPTION_AI_MAX),
    aiUpdatedAt:
      typeof value.aiUpdatedAt === 'number' && Number.isFinite(value.aiUpdatedAt)
        ? value.aiUpdatedAt
        : null,
  }
}

function parseRecords(raw: string | null): PrescriptionRecord[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const seen = new Set<string>()
    const records: PrescriptionRecord[] = []
    for (const item of parsed) {
      const record = normalizeRecord(item)
      if (!record || seen.has(record.id)) continue
      seen.add(record.id)
      records.push(record)
    }
    records.sort((a, b) => b.updatedAt - a.updatedAt)
    return records.slice(0, PRESCRIPTION_MAX_RECORDS)
  } catch {
    return []
  }
}

/** 读取本机处方档案；localStorage 不可用时返回空数组。 */
export function loadPrescriptionRecords(): PrescriptionRecord[] {
  if (typeof window === 'undefined') return []
  try {
    return parseRecords(window.localStorage.getItem(PRESCRIPTION_STORAGE_KEY))
  } catch {
    return []
  }
}

export function getPrescriptionRecord(id: string): PrescriptionRecord | null {
  if (!id) return null
  return loadPrescriptionRecords().find((record) => record.id === id) ?? null
}

function persist(records: PrescriptionRecord[]): void {
  if (typeof window === 'undefined') return
  try {
    if (records.length === 0) {
      window.localStorage.removeItem(PRESCRIPTION_STORAGE_KEY)
    } else {
      window.localStorage.setItem(
        PRESCRIPTION_STORAGE_KEY,
        JSON.stringify(records.slice(0, PRESCRIPTION_MAX_RECORDS)),
      )
    }
  } catch {
    // 存储已满或被禁用时静默失败：页面仍可继续分析，只是不落盘。
  }
}

function newId(): string {
  const random = Math.random().toString(36).slice(2, 6)
  return `p-${Date.now().toString(36)}-${random}`
}

export interface PrescriptionDraft {
  name?: string
  herbText: string
  symptomText?: string
}

/**
 * 新建或更新一条处方。
 * 方药/症状有变化时，旧 AI 分析会被清掉，避免留下对不上的结论。
 */
export function savePrescriptionRecord(
  draft: PrescriptionDraft,
  id?: string,
): PrescriptionRecord {
  const records = loadPrescriptionRecords()
  const now = Date.now()
  const herbText = sanitizeText(draft.herbText, PRESCRIPTION_HERB_MAX)
  const symptomText = sanitizeText(draft.symptomText, PRESCRIPTION_SYMPTOM_MAX)
  const name = sanitizeText(draft.name, 60)

  if (id) {
    const index = records.findIndex((record) => record.id === id)
    if (index >= 0) {
      const existing = records[index]
      const contentChanged =
        existing.herbText !== herbText || existing.symptomText !== symptomText
      const updated: PrescriptionRecord = {
        ...existing,
        name,
        herbText,
        symptomText,
        updatedAt: now,
        aiAnswer: contentChanged ? '' : existing.aiAnswer,
        aiUpdatedAt: contentChanged ? null : existing.aiUpdatedAt,
      }
      records[index] = updated
      persist(records)
      return updated
    }
  }

  const record: PrescriptionRecord = {
    id: newId(),
    name,
    herbText,
    symptomText,
    createdAt: now,
    updatedAt: now,
    aiAnswer: '',
    aiUpdatedAt: null,
  }
  persist([record, ...records].slice(0, PRESCRIPTION_MAX_RECORDS))
  return record
}

/** 保存 AI 复盘结果；不改变 updatedAt，列表仍按最近编辑排序。 */
export function savePrescriptionAiAnswer(
  id: string,
  answer: string,
): PrescriptionRecord | null {
  const records = loadPrescriptionRecords()
  const index = records.findIndex((record) => record.id === id)
  if (index < 0) return null
  const record: PrescriptionRecord = {
    ...records[index],
    aiAnswer: sanitizeText(answer, PRESCRIPTION_AI_MAX),
    aiUpdatedAt: Date.now(),
  }
  records[index] = record
  persist(records)
  return record
}

export function deletePrescriptionRecord(id: string): boolean {
  const records = loadPrescriptionRecords()
  const next = records.filter((record) => record.id !== id)
  if (next.length === records.length) return false
  persist(next)
  return true
}

export function clearPrescriptionRecords(): void {
  persist([])
}
