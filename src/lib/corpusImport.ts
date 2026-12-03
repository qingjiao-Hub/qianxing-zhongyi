import Papa from 'papaparse'
import type { Chapter, ShanghanData } from '../types'

export const REQUIRED_CSV_HEADERS = ['篇章名称', '条文序号', '条文内容'] as const
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024
export const MAX_IMPORT_ROWS = 2000

export type CorpusFileFormat = 'csv' | 'json'

export interface ImportRow {
  chapter: string
  number: string
  original: string
  keywords?: string[]
  note?: string
  translation?: string
  pinyin?: Record<string, string>
}

export class CorpusImportError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CorpusImportError'
  }
}

function asText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  return ''
}

function normalizeRow(raw: unknown, rowNumber: number): ImportRow {
  if (!raw || typeof raw !== 'object') {
    throw new CorpusImportError(`第 ${rowNumber} 行不是有效的数据对象`)
  }

  const record = raw as Record<string, unknown>
  const chapter = asText(record.chapter).trim()
  const number = asText(record.number).trim()
  const original = asText(record.original).trim()

  if (!chapter) throw new CorpusImportError(`第 ${rowNumber} 行缺少篇章名称`)
  if (!number) throw new CorpusImportError(`第 ${rowNumber} 行缺少条文序号`)
  if (!original) throw new CorpusImportError(`第 ${rowNumber} 行缺少条文内容`)
  if (original.length > 5000) {
    throw new CorpusImportError(`第 ${rowNumber} 行条文过长（最多 5000 字）`)
  }

  const keywords = Array.isArray(record.keywords)
    ? record.keywords.map((item) => asText(item).trim()).filter(Boolean)
    : undefined

  let pinyin: Record<string, string> | undefined
  if (record.pinyin && typeof record.pinyin === 'object' && !Array.isArray(record.pinyin)) {
    const entries = Object.entries(record.pinyin as Record<string, unknown>)
      .map(([term, readings]) => [term.trim(), asText(readings).trim()] as const)
      .filter(([term, readings]) => term && readings)
    if (entries.length > 0) pinyin = Object.fromEntries(entries)
  }

  return {
    chapter,
    number,
    original,
    keywords,
    note: asText(record.note).trim() || undefined,
    translation: asText(record.translation).trim() || undefined,
    pinyin,
  }
}

function assertUniqueRows(rows: ImportRow[]): void {
  const seen = new Set<string>()
  for (const row of rows) {
    const key = `${row.chapter}\u0000${row.number}`
    if (seen.has(key)) {
      throw new CorpusImportError(`同一篇章存在重复条文号：${row.chapter} · ${row.number}`)
    }
    seen.add(key)
  }
}

function validateRows(rows: ImportRow[]): ImportRow[] {
  if (rows.length === 0) throw new CorpusImportError('文件中没有可导入的条文')
  if (rows.length > MAX_IMPORT_ROWS) {
    throw new CorpusImportError(`单次最多导入 ${MAX_IMPORT_ROWS} 条`)
  }
  assertUniqueRows(rows)
  return rows
}

export function parseCsvText(text: string): ImportRow[] {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.replace(/^\uFEFF/, '').trim(),
  })

  if (result.errors.length > 0) {
    throw new CorpusImportError(result.errors[0]?.message || 'CSV 解析失败')
  }

  const fields = (result.meta.fields ?? []).map((field) => field.replace(/^\uFEFF/, '').trim())
  const missing = REQUIRED_CSV_HEADERS.filter((header) => !fields.includes(header))
  if (missing.length > 0) {
    throw new CorpusImportError(`CSV 表头缺少：${missing.join('、')}`)
  }

  const rows = result.data.map((row, index) =>
    normalizeRow(
      {
        chapter: row['篇章名称'],
        number: row['条文序号'],
        original: row['条文内容'],
      },
      index + 2,
    ),
  )

  return validateRows(rows)
}

export function parseJsonText(text: string): ImportRow[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new CorpusImportError('JSON 语法错误')
  }

  if (!Array.isArray(parsed)) {
    throw new CorpusImportError('JSON 顶层必须是数组')
  }

  const rows = parsed.map((row, index) => normalizeRow(row, index + 1))
  return validateRows(rows)
}

export function parseCorpusText(text: string, format: CorpusFileFormat): ImportRow[] {
  return format === 'csv' ? parseCsvText(text) : parseJsonText(text)
}

/**
 * Excel 在中文 Windows 上常把 CSV 存成 GBK/GB18030。
 * 先按 UTF-8 严格解码，失败后再尝试 GB18030 / GBK；若都没有，退回 UTF-8。
 */
export function decodeCorpusBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)

  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes).replace(/^\uFEFF/, '')
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes).replace(/^\uFEFF/, '')
  }
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '')
  }

  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    for (const encoding of ['gb18030', 'gbk']) {
      try {
        return new TextDecoder(encoding).decode(bytes)
      } catch {
        // 当前浏览器不认识这个编码，继续尝试下一个。
      }
    }
    return new TextDecoder('utf-8').decode(bytes)
  }
}

export async function parseCorpusFile(file: File): Promise<ImportRow[]> {
  if (file.size > MAX_IMPORT_BYTES) {
    throw new CorpusImportError('文件过大，最大支持 5 MB')
  }

  const name = file.name.toLowerCase()
  const format: CorpusFileFormat | null = name.endsWith('.csv')
    ? 'csv'
    : name.endsWith('.json')
      ? 'json'
      : null

  if (!format) throw new CorpusImportError('只支持 .csv 或 .json 文件')

  const text = decodeCorpusBuffer(await file.arrayBuffer())
  return parseCorpusText(text, format)
}

function hashString(input: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

function makeShortTitle(title: string): string {
  return title.length > 14 ? `${title.slice(0, 14)}…` : title
}

/**
 * 用户文件没有关键词时，自动从句读中挑短词作为挖空关键词。
 * 不是经文注释，只保证“关键词挖空”功能对自定义词库仍然可用。
 */
export function deriveKeywords(original: string): string[] {
  const candidates = original
    .split(/[，。；：！？、而\s]+/u)
    .map((part) => part.trim())
    .filter((part) => part.length >= 2 && part.length <= 6)

  const unique = [...new Set(candidates)]
  const selected: string[] = []

  for (const candidate of [...unique].sort((a, b) => a.length - b.length)) {
    if (selected.length >= 3) break
    if (selected.some((item) => item.includes(candidate) || candidate.includes(item))) continue
    selected.push(candidate)
  }

  if (selected.length === 0) {
    const clean = original.replace(/[，。；：！？、而\s]/gu, '')
    if (clean.length >= 2) selected.push(clean.slice(0, Math.min(4, clean.length)))
  }

  return selected.sort((a, b) => original.indexOf(a) - original.indexOf(b))
}

function normalizeKeywords(raw: string[] | undefined, original: string): string[] {
  if (raw && raw.length > 0) {
    const valid = [...new Set(raw.filter((keyword) => keyword && original.includes(keyword)))]
    if (valid.length > 0) return valid.slice(0, 8)
  }
  return deriveKeywords(original)
}

export function buildImportedCorpus(rows: ImportRow[]): ShanghanData {
  const validated = validateRows(rows)
  const chapters: Chapter[] = []
  const chapterByTitle = new Map<string, Chapter>()
  const usedIds = new Set<string>()

  for (const row of validated) {
    let chapter = chapterByTitle.get(row.chapter)
    if (!chapter) {
      chapter = {
        id: `chapter-${hashString(row.chapter)}`,
        title: row.chapter,
        shortTitle: makeShortTitle(row.chapter),
        items: [],
      }
      chapterByTitle.set(row.chapter, chapter)
      chapters.push(chapter)
    }

    const baseId = `imp-${hashString(`${row.chapter}\u0000${row.number}`)}`
    let id = baseId
    let suffix = 2
    while (usedIds.has(id)) {
      id = `${baseId}-${suffix}`
      suffix += 1
    }
    usedIds.add(id)

    chapter.items.push({
      id,
      number: row.number,
      original: row.original,
      keywords: normalizeKeywords(row.keywords, row.original),
      note: row.note ?? '',
      translation: row.translation ?? '',
      ...(row.pinyin ? { pinyin: row.pinyin } : {}),
    })
  }

  return {
    version: 'custom-import-v1',
    source: '用户导入词库',
    editionNote: '自定义导入词库，内容由用户提供，未经专业校对。',
    chapters,
  }
}

/**
 * 追加模式：同篇章、同条文号视为同一条，保留原有 id（因此保留学习进度），
 * 只更新原文与提示；新篇章或新条文追加到末尾。
 */
export function mergeCorpora(current: ShanghanData, imported: ShanghanData): ShanghanData {
  const chapters = current.chapters.map((chapter) => ({
    ...chapter,
    items: chapter.items.map((item) => ({ ...item })),
  }))
  const chapterByTitle = new Map(chapters.map((chapter) => [chapter.title, chapter]))

  for (const importedChapter of imported.chapters) {
    let target = chapterByTitle.get(importedChapter.title)
    if (!target) {
      target = { ...importedChapter, items: [] }
      chapterByTitle.set(importedChapter.title, target)
      chapters.push(target)
    }

    for (const importedItem of importedChapter.items) {
      const existingIndex = target.items.findIndex((item) => item.number === importedItem.number)
      if (existingIndex >= 0) {
        target.items[existingIndex] = {
          ...importedItem,
          id: target.items[existingIndex].id,
        }
      } else {
        target.items.push({ ...importedItem })
      }
    }
  }

  return {
    version: 'custom-import-v1',
    source: current.source.includes('宋本')
      ? '宋本《伤寒论》 + 用户导入'
      : '用户导入词库',
    editionNote: '词库包含用户导入内容，内容由用户提供，未经专业校对。',
    chapters,
  }
}
