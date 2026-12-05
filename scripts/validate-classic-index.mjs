#!/usr/bin/env node
/**
 * 典籍检索索引校验（动态书目契约）。
 *
 * 现状：93 部古籍 + 3 部自有经典 = 96 个索引；部分大书拆成多个 part 文件。
 * 检查项
 *   1. manifest 顶层字段齐全：version / generated_at / totals / books / authors
 *   2. 每本书：id / title / author / dynasty / source / file / files / segments / bytes
 *   3. 每个 part 存在、id/title 一致、片段字段齐全、anchor 全局唯一、正文干净
 *   4. manifest 的 segments / bytes / totals 与实际文件一致
 *   5. 单文件 ≤ 1.5 MB，总量 ≤ 100 MB；片段正文 ≤ 1200 字
 *
 * 用法：node scripts/validate-classic-index.mjs
 */

import { existsSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const INDEX_DIR = resolve(ROOT, 'public/data/index')
const MANIFEST_PATH = join(INDEX_DIR, 'manifest.json')

const FILE_LIMIT_BYTES = 1.5 * 1024 * 1024
const TOTAL_LIMIT_BYTES = 100 * 1024 * 1024
const MAX_TEXT_CHARS = 1200

const MANIFEST_TOP_KEYS = ['version', 'generated_at', 'totals', 'books', 'authors']
const MANIFEST_BOOK_REQUIRED = [
  'id',
  'title',
  'author',
  'dynasty',
  'source',
  'file',
  'files',
  'segments',
  'bytes',
]
const SEGMENT_KEYS = ['anchor', 'ref', 'volume', 'section', 'text']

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
const fail = (message) => problems.push(message)

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== ''
}

function checkKeys(object, keys, label) {
  const actual = Object.keys(object ?? {})
  const missing = keys.filter((key) => !actual.includes(key))
  if (missing.length > 0) fail(`${label}: 缺字段 ${missing.join('、')}`)
}

function checkSegment(segment, where, anchors) {
  checkKeys(segment, SEGMENT_KEYS, where)
  if (!isNonEmptyString(segment.anchor)) fail(`${where}: anchor 为空`)
  if (!isNonEmptyString(segment.ref)) fail(`${where}: ref 为空`)
  if (!isNonEmptyString(segment.text)) fail(`${where}: text 为空`)
  if (typeof segment.volume !== 'string') fail(`${where}: volume 不是字符串`)
  if (typeof segment.section !== 'string') fail(`${where}: section 不是字符串`)
  if (segment.volume !== segment.volume?.trim()) fail(`${where}: volume 首尾有空白`)
  if (segment.section !== segment.section?.trim()) fail(`${where}: section 首尾有空白`)

  const anchor = segment.anchor ?? ''
  if (anchors.has(anchor)) fail(`${where}: anchor 重复 ${anchor}`)
  anchors.add(anchor)

  if (typeof segment.text === 'string') {
    if (segment.text.length > MAX_TEXT_CHARS) {
      fail(`${where}: text ${segment.text.length} 字，超过 ${MAX_TEXT_CHARS} 字上限`)
    }
    for (const [pattern, name] of FORBIDDEN_TEXT) {
      if (pattern.test(segment.text)) {
        fail(`${where}: text 含${name}：${segment.text.slice(0, 40)}…`)
        break
      }
    }
  }
}

async function readJson(path, label) {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch (error) {
    fail(`${label}: 不是合法 JSON：${error.message}`)
    return null
  }
}

async function main() {
  if (!existsSync(MANIFEST_PATH)) {
    console.error(`✗ 缺少 manifest.json：${MANIFEST_PATH}`)
    process.exit(1)
  }
  const manifest = await readJson(MANIFEST_PATH, 'manifest.json')
  if (!manifest) {
    process.exit(1)
  }

  checkKeys(manifest, MANIFEST_TOP_KEYS, 'manifest.json')
  if (manifest.version !== 1) fail(`manifest.json: version 应为 1`)
  if (typeof manifest.generated_at !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(manifest.generated_at)) {
    fail('manifest.json: generated_at 应为 YYYY-MM-DD')
  }
  if (!Array.isArray(manifest.books) || manifest.books.length === 0) {
    console.error('✗ manifest.json: books 不是非空数组')
    process.exit(1)
  }

  let totalSegments = 0
  let totalBytes = 0
  const anchors = new Set()

  for (const entry of manifest.books) {
    const label = `books[${entry?.id ?? '?'}]`
    checkKeys(entry, MANIFEST_BOOK_REQUIRED, label)
    for (const key of ['id', 'title', 'author', 'dynasty', 'source', 'file']) {
      if (!isNonEmptyString(entry[key])) fail(`${label}: ${key} 为空`)
    }
    if (!Number.isInteger(entry.segments) || entry.segments <= 0) {
      fail(`${label}: segments 应为正整数`)
    }
    if (!Number.isInteger(entry.bytes) || entry.bytes <= 0) {
      fail(`${label}: bytes 应为正整数`)
    }
    if (!Array.isArray(entry.files) || entry.files.length === 0) {
      fail(`${label}: files 应为非空数组`)
      continue
    }
    if (entry.files[0] !== entry.file) {
      fail(`${label}: files[0] 应等于 file`)
    }

    let bookSegments = 0
    let bookBytes = 0
    for (const file of entry.files) {
      const filePath = join(INDEX_DIR, file)
      if (!existsSync(filePath)) {
        fail(`${label}: 缺文件 ${file}`)
        continue
      }
      const actualBytes = (await stat(filePath)).size
      bookBytes += actualBytes
      if (actualBytes > FILE_LIMIT_BYTES) {
        fail(`${label}: ${file} ${actualBytes} 字节，超过单文件 1.5 MB`)
      }

      const part = await readJson(filePath, `${file}`)
      if (!part) continue
      checkKeys(part, ['id', 'title', 'segments'], file)
      if (part.id !== entry.id) fail(`${file}: id 为 ${JSON.stringify(part.id)}`)
      if (part.title !== entry.title) fail(`${file}: title 为 ${JSON.stringify(part.title)}`)
      if (!Array.isArray(part.segments) || part.segments.length === 0) {
        fail(`${file}: segments 为空或不是数组`)
        continue
      }
      bookSegments += part.segments.length
      for (const [index, segment] of part.segments.entries()) {
        checkSegment(segment, `${file} 第 ${index + 1} 段`, anchors)
      }
    }

    if (bookSegments !== entry.segments) {
      fail(`${label}: manifest 记 ${entry.segments} 片段，实际 ${bookSegments} 片段`)
    }
    if (bookBytes !== entry.bytes) {
      fail(`${label}: manifest 记 ${entry.bytes} 字节，实际 ${bookBytes} 字节`)
    }
    totalSegments += bookSegments
    totalBytes += bookBytes
  }

  if (manifest.totals?.books !== manifest.books.length) {
    fail(`manifest totals.books=${manifest.totals?.books}，实际 ${manifest.books.length}`)
  }
  if (manifest.totals?.segments !== totalSegments) {
    fail(`manifest totals.segments=${manifest.totals?.segments}，实际 ${totalSegments}`)
  }
  if (manifest.totals?.bytes !== totalBytes) {
    fail(`manifest totals.bytes=${manifest.totals?.bytes}，实际 ${totalBytes}`)
  }
  if (totalBytes > TOTAL_LIMIT_BYTES) {
    fail(`总量 ${totalBytes} 字节，超过 100 MB 上限`)
  }

  console.log(
    `索引：${manifest.books.length} 部 / ${totalSegments} 片段 / ${(totalBytes / 1024 / 1024).toFixed(2)} MB`,
  )
  console.log(`单文件上限 1.5 MB，总量上限 100 MB；锚点 ${anchors.size} 个`)

  for (const note of notes) console.log(`· ${note}`)

  if (problems.length > 0) {
    console.error(`\n✗ 校验失败，共 ${problems.length} 处问题：`)
    for (const problem of problems.slice(0, 50)) console.error(`  - ${problem}`)
    if (problems.length > 50) console.error(`  …… 其余 ${problems.length - 50} 处省略`)
    process.exit(1)
  }
  console.log('\n✓ 校验通过：书目、片段、锚点、正文与体积均符合动态索引契约。')
}

await main()
