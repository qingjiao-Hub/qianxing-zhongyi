import Dexie, { type Table } from 'dexie'
import type { RecordingDoc, RecordingTag } from '../types'

class ShanghanDatabase extends Dexie {
  recordings!: Table<RecordingDoc, string>

  constructor() {
    super('shanghan-recitation')
    this.version(1).stores({
      recordings: 'itemId, updatedAt',
    })
  }
}

export const db = new ShanghanDatabase()

export async function getRecording(itemId: string): Promise<RecordingDoc | undefined> {
  return db.recordings.get(itemId)
}

export async function saveRecording(doc: RecordingDoc): Promise<void> {
  await db.recordings.put(doc)
}

export async function saveRecordingMeta(
  itemId: string,
  tags: RecordingTag[],
  note: string,
): Promise<void> {
  const existing = await getRecording(itemId)
  const now = new Date().toISOString()
  await db.recordings.put({
    itemId,
    blob: existing?.blob,
    mimeType: existing?.mimeType,
    duration: existing?.duration ?? 0,
    tags,
    note,
    updatedAt: now,
  })
}

export async function deleteRecording(itemId: string): Promise<void> {
  await db.recordings.delete(itemId)
}

export async function hasRecording(itemId: string): Promise<boolean> {
  const recording = await getRecording(itemId)
  return Boolean(recording?.blob)
}
