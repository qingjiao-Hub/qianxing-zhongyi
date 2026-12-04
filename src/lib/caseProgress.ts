export const CASE_PROGRESS_KEY = 'shanghan.cases.v1'

export interface CaseRecord {
  bestScore: number
  attempts: number
  lastAt: string
}

export interface CaseProgress {
  version: 1
  records: Record<string, CaseRecord>
}

export const CASE_STEP_COUNT = 3

export function createDefaultCaseProgress(): CaseProgress {
  return { version: 1, records: {} }
}

function clampScore(value: unknown): number {
  const score = Number(value)
  if (!Number.isFinite(score)) return 0
  return Math.min(CASE_STEP_COUNT, Math.max(0, Math.round(score)))
}

function sanitizeRecords(value: unknown): Record<string, CaseRecord> {
  if (!value || typeof value !== 'object') return {}
  const records: Record<string, CaseRecord> = {}
  for (const [caseId, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!caseId || !raw || typeof raw !== 'object') continue
    const item = raw as Partial<CaseRecord>
    const attempts = Number(item.attempts)
    records[caseId] = {
      bestScore: clampScore(item.bestScore),
      attempts: Number.isFinite(attempts) ? Math.max(0, Math.round(attempts)) : 0,
      lastAt: typeof item.lastAt === 'string' ? item.lastAt : '',
    }
  }
  return records
}

export function parseCaseProgress(raw: string | null): CaseProgress | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<CaseProgress>
    if (!parsed || parsed.version !== 1) return null
    return { version: 1, records: sanitizeRecords(parsed.records) }
  } catch {
    return null
  }
}

/** 只保留最好成绩，重做不会把已有记录刷低。 */
export function recordCaseResult(
  progress: CaseProgress,
  caseId: string,
  score: number,
  now: Date = new Date(),
): CaseProgress {
  if (!caseId) return progress
  const safeScore = clampScore(score)
  const previous = progress.records[caseId]
  return {
    version: 1,
    records: {
      ...progress.records,
      [caseId]: {
        bestScore: Math.max(previous?.bestScore ?? 0, safeScore),
        attempts: (previous?.attempts ?? 0) + 1,
        lastAt: now.toISOString(),
      },
    },
  }
}

export function countPracticed(progress: CaseProgress): number {
  return Object.keys(progress.records).length
}

export function averageScore(progress: CaseProgress): number {
  const values = Object.values(progress.records)
  if (values.length === 0) return 0
  const total = values.reduce((sum, record) => sum + record.bestScore, 0)
  return total / values.length
}

export function loadCaseProgress(): CaseProgress {
  if (typeof window === 'undefined') return createDefaultCaseProgress()
  try {
    return parseCaseProgress(window.localStorage.getItem(CASE_PROGRESS_KEY)) ?? createDefaultCaseProgress()
  } catch {
    return createDefaultCaseProgress()
  }
}

export function saveCaseProgress(progress: CaseProgress): boolean {
  if (typeof window === 'undefined') return false
  try {
    window.localStorage.setItem(CASE_PROGRESS_KEY, JSON.stringify(progress))
    return true
  } catch {
    return false
  }
}

export function clearCaseProgress(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(CASE_PROGRESS_KEY)
  } catch {
    // ignore
  }
}
