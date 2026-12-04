#!/usr/bin/env node
/**
 * 典籍检索索引校验：按 docs/planning/TASK-DATA.md 的契约检查 public/data/index/。
 *
 * 检查项
 *   1. 8 部书齐全（manifest 与磁盘文件一一对应，id / title / file 一致）
 *   2. 字段齐全且类型正确：manifest 与每书 5 个片段字段（anchor / ref / volume / section / text）
 *   3. anchor 同书内唯一、形如 <id>#…、非空；ref / text 非空；volume / section 为字符串且首尾无空白
 *   4. 正文干净：无 HTML 标签、无全角空格、无连续空白、无控制字符、长度 ≤ 1200
 *   5. 体积：单文件 ≤ 1.5 MB、8 个文件合计 ≤ 8 MB，且 manifest 里的 segments / bytes 与实际一致
 *   6. manifest 的 totals 与逐书数字自洽
 *   任一项失败打印 ✗ 并 exit 1。
 *
 * 用法：node scripts/validate-classic-index.mjs
 */

import { existsSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const INDEX_DIR = resolve(ROOT, 'public/data/index')
const MANIFEST_PATH = join(INDEX_DIR, 'manifest.json')

/** 与 build-classic-index.mjs 保持一致的契约常量。 */
const FILE_LIMIT_BYTES = 1.5 * 1024 * 1024
const TOTAL_LIMIT_BYTES = 8 * 1024 * 1024
const MAX_TEXT_CHARS = 1200
const EXPECTED_BOOKS = [
  'shanghan',
  'jingui',
  'shennong',
  'sishengxinyuan',
  'changshayaojie',
  'benjingshuzheng',
  'zhubingyuanhou',
  'suwenxuanjie',
]
const MANIFEST_TOP_KEYS = ['version', 'generated_at', 'totals', 'books']
const MANIFEST_BOOK_KEYS = ['id', 'title', 'author', 'dynasty', 'source', 'file', 'segments', 'bytes']
const SEGMENT_KEYS = ['anchor', 'ref', 'volume', 'section', 'text']

/** 正文里不该出现的东西。 */
const FORBIDDEN_TEXT = [
  [/<\/?[a-zA-Z][^<>]*>/, 'HTML 标签'],
  [/\u3000/, '全角空格'],
  [/\s{2,}/, '连续空白'],
  [/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/, '控制字符'],
  [/[\u200b-\u200f\u202a-\u202e\ufeff]/, '零宽字符'],
  [/^\s|\s$/, '首尾空白'],
]

const problems = []
const notes = []

function fail(message) {
  problems.push(message)
}

function checkKeys(object, keys, label) {
  const actual = Object.keys(object ?? {})
  const missing = keys.filter((key) => !actual.includes(key))
  const extra = actual.filter((key) => !keys.includes(key))
  if (missing.length > 0) fail(`${label}: 缺字段 ${missing.join('、')}`)
  if (extra.length > 0) fail(`${label}: 多出契约外字段 ${extra.join('、')}`)
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== ''
}

function displayWidth(text) {
  let width = 0
  for (const char of String(text)) {
    width += /[\u1100-\u115f\u2e80-\ua4cf\ua960-\ua97f\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6b\uff00-\uff60\uffe0-\uffe6]/.test(char) ? 2 : 1
  }
  return width
}

function padCell(text, width, alignRight = false) {
  const fill = ' '.repeat(Math.max(width - displayWidth(text), 0))
  return alignRight ? fill + text : text + fill
}

function todayPattern(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

async function main() {
  console.log(`校验目录：${INDEX_DIR}\n`)

  if (!existsSync(MANIFEST_PATH)) {
    console.error(`✗ 缺少 manifest.json：${MANIFEST_PATH}`)
    process.exit(1)
  }

  let manifest
  try {
    manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'))
  } catch (error) {
    console.error(`✗ manifest.json 不是合法 JSON：${error.message}`)
    process.exit(1)
  }

  // ------------------------------------------------------------ manifest 结构
  checkKeys(manifest, MANIFEST_TOP_KEYS, 'manifest.json')
  if (manifest.version !== 1) fail(`manifest.json: version 应为 1，实际 ${JSON.stringify(manifest.version)}`)
  if (!todayPattern(manifest.generated_at)) fail('manifest.json: generated_at 应为 YYYY-MM-DD')
  if (!Array.isArray(manifest.books)) {
    console.error('✗ manifest.json: books 不是数组')
    process.exit(1)
  }
  if (manifest.books.length !== EXPECTED_BOOKS.length) {
    fail(`manifest.json: books 应有 ${EXPECTED_BOOKS.length} 部，实际 ${manifest.books.length} 部`)
  }
  const ids = manifest.books.map((book) => book?.id)
  for (const [index, expectedId] of EXPECTED_BOOKS.entries()) {
    if (ids[index] !== expectedId) {
      fail(`manifest.json: 第 ${index + 1} 部应为 ${expectedId}，实际 ${JSON.stringify(ids[index])}`)
    }
  }
  const duplicated = ids.filter((id, index) => ids.indexOf(id) !== index)
  if (duplicated.length > 0) fail(`manifest.json: book id 重复 ${[...new Set(duplicated)].join('、')}`)
  checkKeys(manifest.totals, ['books', 'segments', 'bytes'], 'manifest.json totals')

  // ------------------------------------------------------------ 逐书校验
  const rows = []
  let totalSegments = 0
  let totalBytes = 0

  for (const entry of manifest.books) {
    const label = `manifest.json books[${entry?.id ?? '?'}]`
    checkKeys(entry, MANIFEST_BOOK_KEYS, label)
    for (const key of ['id', 'title', 'author', 'dynasty', 'source', 'file']) {
      if (!isNonEmptyString(entry[key])) fail(`${label}: ${key} 为空`)
    }
    if (!Number.isInteger(entry.segments) || entry.segments <= 0) fail(`${label}: segments 应为正整数`)
    if (!Number.isInteger(entry.bytes) || entry.bytes <= 0) fail(`${label}: bytes 应为正整数`)
    if (entry.file !== `${entry.id}.json`) fail(`${label}: file 应为 ${entry.id}.json`)

    const filePath = join(INDEX_DIR, entry.file ?? '')
    if (!existsSync(filePath)) {
      fail(`${entry.id}: 缺少片段文件 ${entry.file}`)
      continue
    }
    const actualBytes = (await stat(filePath)).size
    if (actualBytes !== entry.bytes) {
      fail(`${entry.id}: manifest 记 ${entry.bytes} 字节，实际 ${actualBytes} 字节（未重新构建？）`)
    }

    let book
    try {
      book = JSON.parse(await readFile(filePath, 'utf8'))
    } catch (error) {
      fail(`${entry.id}: ${entry.file} 不是合法 JSON：${error.message}`)
      continue
    }
    checkKeys(book, ['id', 'title', 'segments'], `public/data/index/${entry.file}`)
    if (book.id !== entry.id) fail(`${entry.id}: 文件内 id 为 ${JSON.stringify(book.id)}`)
    if (book.title !== entry.title) fail(`${entry.id}: 文件内 title 为 ${JSON.stringify(book.title)}`)
    if (!Array.isArray(book.segments) || book.segments.length === 0) {
      fail(`${entry.id}: segments 为空或不是数组`)
      continue
    }
    if (book.segments.length !== entry.segments) {
      fail(`${entry.id}: manifest 记 ${entry.segments} 片段，实际 ${book.segments.length} 片段`)
    }

    const anchors = new Set()
    let emptySection = 0
    let maxTextChars = 0
    let withVolume = 0
    for (const [index, segment] of book.segments.entries()) {
      const where = `${entry.id} 第 ${index + 1} 段`
      checkKeys(segment, SEGMENT_KEYS, where)
      if (!isNonEmptyString(segment.anchor)) fail(`${where}: anchor 为空`)
      if (!isNonEmptyString(segment.ref)) fail(`${where}: ref 为空`)
      if (!isNonEmptyString(segment.text)) fail(`${where}: text 为空`)
      if (typeof segment.volume !== 'string') fail(`${where}: volume 不是字符串`)
      if (typeof segment.section !== 'string') fail(`${where}: section 不是字符串`)
      if (segment.volume !== segment.volume?.trim()) fail(`${where}: volume 首尾有空白`)
      if (segment.section !== segment.section?.trim()) fail(`${where}: section 首尾有空白`)
      if (!isNonEmptyString(segment.volume)) fail(`${where}: volume 为空（8 部书都有卷/篇，不应留空）`)
      else withVolume += 1
      if (segment.section === '') emptySection += 1

      const anchor = segment.anchor ?? ''
      if (!anchor.startsWith(`${entry.id}#`)) fail(`${where}: anchor 应以 ${entry.id}# 开头，实际 ${anchor}`)
      if (anchors.has(anchor)) fail(`${where}: anchor 重复 ${anchor}`)
      anchors.add(anchor)

      if (typeof segment.text === 'string') {
        maxTextChars = Math.max(maxTextChars, segment.text.length)
        if (segment.text.length > MAX_TEXT_CHARS) {
          fail(`${where}: text ${segment.text.length} 字，超过 ${MAX_TEXT_CHARS} 字上限（未按句切分）`)
        }
        for (const [pattern, name] of FORBIDDEN_TEXT) {
          if (pattern.test(segment.text)) {
            fail(`${where}: text 含${name}：${segment.text.slice(0, 40)}…`)
            break
          }
        }
      }
    }

    if (actualBytes > FILE_LIMIT_BYTES) {
      fail(`${entry.id}: 单文件 ${actualBytes} 字节，超过 ${FILE_LIMIT_BYTES} 字节上限`)
    }
    if (emptySection > 0) notes.push(`${entry.id}: ${emptySection} 段 section 为空（源数据无节名）`)
    totalSegments += book.segments.length
    totalBytes += actualBytes
    rows.push({
      id: entry.id,
      title: entry.title,
      segments: book.segments.length,
      bytes: actualBytes,
      maxText: maxTextChars,
      emptySection,
    })
  }

  // ------------------------------------------------------------ 汇总自洽
  if (manifest.totals.books !== manifest.books.length) {
    fail(`manifest.json: totals.books=${manifest.totals.books}，books 实际 ${manifest.books.length} 部`)
  }
  if (manifest.totals.segments !== totalSegments) {
    fail(`manifest.json: totals.segments=${manifest.totals.segments}，实际 ${totalSegments}`)
  }
  if (manifest.totals.bytes !== totalBytes) {
    fail(`manifest.json: totals.bytes=${manifest.totals.bytes}，实际 ${totalBytes}`)
  }
  if (totalBytes > TOTAL_LIMIT_BYTES) {
    fail(`8 个文件合计 ${totalBytes} 字节，超过 ${TOTAL_LIMIT_BYTES} 字节上限`)
  }

  // ------------------------------------------------------------------ 输出
  const widths = [18, 12, 7, 10, 9, 9]
  const head = ['id', '书名', '片段', '字节', '最长正文', '空节']
  console.log(head.map((cell, i) => padCell(cell, widths[i], i >= 2)).join(' '))
  for (const row of rows) {
    console.log(
      [
        padCell(row.id, 18),
        padCell(row.title, 12),
        padCell(row.segments, 7, true),
        padCell(row.bytes, 10, true),
        padCell(row.maxText, 9, true),
        padCell(row.emptySection, 9, true),
      ].join(' '),
    )
  }
  console.log('')
  console.log(
    `合计：${rows.length} 部书 / ${totalSegments} 个片段 / ${totalBytes} 字节 ` +
      `（${(totalBytes / 1024 / 1024).toFixed(2)} MB，上限 8 MB）`,
  )
  if (rows.length > 0) {
    const largest = rows.reduce((max, row) => (row.bytes > max.bytes ? row : max), rows[0])
    console.log(
      `单文件最大：${largest.id} ${largest.bytes} 字节 ` +
        `（${(largest.bytes / 1024 / 1024).toFixed(2)} MB，上限 1.5 MB）`,
    )
  }
  for (const note of notes) console.log(`· ${note}`)

  if (problems.length > 0) {
    console.error(`\n✗ 校验失败，共 ${problems.length} 处问题：`)
    for (const problem of problems.slice(0, 50)) console.error(`  - ${problem}`)
    if (problems.length > 50) console.error(`  …… 其余 ${problems.length - 50} 处省略`)
    process.exit(1)
  }
  console.log('\n✓ 校验通过：8 部书齐全，字段非空，anchor 唯一，正文干净，体积未超红线。')
}

await main()
