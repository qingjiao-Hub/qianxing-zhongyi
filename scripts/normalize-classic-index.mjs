#!/usr/bin/env node
/**
 * 归一化典籍检索索引的空白：
 * - 全角空格 U+3000 → 普通空格
 * - 连续空白 → 单个空格
 * - text / volume / section / ref 首尾去空白
 *
 * 只重写真正有变化的片段文件，并同步 manifest 的 bytes / totals。
 * 用法：node scripts/normalize-classic-index.mjs [--dry]
 */

import { readFile, stat, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const INDEX_DIR = resolve(ROOT, 'public/data/index')
const MANIFEST_PATH = join(INDEX_DIR, 'manifest.json')
const dryRun = process.argv.includes('--dry')

const normalize = (value) => String(value ?? '').replace(/[\s\u3000]+/g, ' ').trim()

function normalizeSegment(segment) {
  const next = {
    ...segment,
    text: normalize(segment.text),
  }
  if (typeof segment.volume === 'string') next.volume = normalize(segment.volume)
  if (typeof segment.section === 'string') next.section = normalize(segment.section)
  if (typeof segment.ref === 'string') next.ref = normalize(segment.ref)
  return next
}

async function main() {
  const manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'))
  let changedFiles = 0
  let changedSegments = 0
  let totalBytes = 0
  let totalSegments = 0

  for (const book of manifest.books) {
    let bookBytes = 0
    let bookSegments = 0
    for (const file of book.files ?? [book.file]) {
      const filePath = join(INDEX_DIR, file)
      if (!existsSync(filePath)) {
        console.error(`缺文件：${file}`)
        process.exit(1)
      }
      const part = JSON.parse(await readFile(filePath, 'utf8'))
      let dirty = false
      const segments = part.segments.map((segment) => {
        const next = normalizeSegment(segment)
        if (
          next.text !== segment.text ||
          next.volume !== segment.volume ||
          next.section !== segment.section ||
          next.ref !== segment.ref
        ) {
          dirty = true
          changedSegments += 1
        }
        return next
      })
      if (dirty && !dryRun) {
        part.segments = segments
        await writeFile(filePath, JSON.stringify(part))
      }
      if (dirty) changedFiles += 1
      const actualBytes = (await stat(filePath)).size
      bookBytes += actualBytes
      bookSegments += segments.length
    }
    if (book.bytes !== bookBytes) {
      book.bytes = bookBytes
    }
    if (book.segments !== bookSegments) {
      book.segments = bookSegments
    }
    totalBytes += bookBytes
    totalSegments += bookSegments
  }

  manifest.totals = {
    ...manifest.totals,
    books: manifest.books.length,
    segments: totalSegments,
    bytes: totalBytes,
  }
  if (!dryRun) {
    await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`)
  }

  console.log(
    `${dryRun ? '[dry] ' : ''}改动 ${changedFiles} 个文件 / ${changedSegments} 段；` +
      `总计 ${manifest.books.length} 部 / ${totalSegments} 片段 / ${(totalBytes / 1024 / 1024).toFixed(2)} MB`,
  )
}

await main()
