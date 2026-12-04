import type { DrillMode } from './drills'

export const DRILL_RECORDS_KEY = 'shanghan.drill.records.v1'

export interface DrillRecord {
  mode: DrillMode
  drillId: string
  question: string
  answer: string
  judgement: string
  viewedAnswer: boolean
  at: string
}

export function loadDrillRecords(
  storage: Pick<Storage, 'getItem'> = window.localStorage,
): DrillRecord[] {
  try {
    const raw = storage.getItem(DRILL_RECORDS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed)
      ? parsed.filter(
          (item): item is DrillRecord =>
            item &&
            (item.mode === 'one-symptom' || item.mode === 'one-pattern') &&
            typeof item.drillId === 'string' &&
            typeof item.answer === 'string' &&
            typeof item.judgement === 'string' &&
            typeof item.at === 'string',
        )
      : []
  } catch {
    return []
  }
}

export function saveDrillRecord(
  record: DrillRecord,
  storage: Pick<Storage, 'getItem' | 'setItem'> = window.localStorage,
): DrillRecord[] {
  const records = [...loadDrillRecords(storage), record].sort((a, b) =>
    b.at.localeCompare(a.at),
  )
  try {
    storage.setItem(DRILL_RECORDS_KEY, JSON.stringify(records))
  } catch {
    // ignore
  }
  return records
}
