#!/usr/bin/env node
/**
 * 校验医家著作检索索引（authors.json / index-manifest.json / 索引文件）。
 *
 * 1. 医家数量与 manifest 一致，group 合法
 * 2. 每本书都有索引文件（parts 展开后对得上）
 * 3. 每本书 segments 非空、anchor 唯一
 * 4. 单文件 ≤ 1.5 MB
 * 5. authors.json 里每个 bookId 都能在 manifest 找到
 */

import { readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const INDEX = join(ROOT, 'public', 'data', 'index')
const CLASSICS_MANIFEST = join(ROOT, 'public', 'classics', 'manifest.json')

const GROUPS = new Set(['shanghan-annotator', 'general', 'bencao', 'wenbing', 'zabing', 'jinjuan', 'other'])
const TAGS = new Set(['经方注家', '方论', '本草', '温病', '杂病', '医案', '火神', '汇通', '针灸', '脾胃', '普及'])
// 繁体特征字（简繁不同形者），索引 text 中不得出现
const TRAD = '傷論證醫藥氣陰陽虛實熱發與為經脈湯當無黃膽溼'
const LIMIT = 1.5 * 1024 * 1024

const readJson = (p) => JSON.parse(readFileSync(p, 'utf-8'))
const manifest = readJson(join(INDEX, 'manifest.json'))
const authors = readJson(join(INDEX, 'authors.json'))
const classics = readJson(CLASSICS_MANIFEST)

const errors = []
const fail = (m) => errors.push(m)

// 1. 医家数量与 group
if (authors.authors.length !== classics.authors.length) {
  fail(`authors.json 医家数 ${authors.authors.length} ≠ classics manifest ${classics.authors.length}`)
}
for (const a of authors.authors) {
  if (!GROUPS.has(a.group)) fail(`医家 ${a.name} group 非法：${a.group}`)
  if (a.positioning !== null) fail(`医家 ${a.name} positioning 应为 null`)
  if (typeof a.characters !== 'number' || a.characters <= 0) fail(`医家 ${a.name} characters 非法`)
  if (!Array.isArray(a.tags) || a.tags.length === 0) fail(`医家 ${a.name} tags 为空`)
  else {
    for (const tag of a.tags) {
      if (!TAGS.has(tag)) fail(`医家 ${a.name} tag 非法：${tag}`)
    }
  }
}

// 5. authors.json 里的 bookId 必须在 manifest
const manifestBooks = new Map(manifest.books.map((b) => [b.id, b]))
for (const a of authors.authors) {
  for (const b of a.books) {
    if (!manifestBooks.has(b.bookId)) fail(`authors.json 的 ${b.bookId}（${a.name}）不在 index manifest`)
    for (const p of b.parts) {
      try {
        statSync(join(INDEX, p + '.json'))
      } catch {
        fail(`authors.json 的 part 缺文件：${p}.json`)
      }
    }
  }
}

// 2b. classics 目录下的每本书都必须有索引
const indexIds = new Set(manifest.books.map((b) => b.id))
for (const b of classics.books) {
  if (!indexIds.has(b.source_id)) fail(`classics 书 ${b.book_name}(${b.source_id}) 缺索引`)
}

// 2/3/4. 每本书的索引文件与片段
let totalSegments = 0
let totalBytes = 0
for (const book of manifest.books) {
  const files = book.files ?? [book.file]
  if (!files.length) fail(`${book.id} 没有索引文件`)
  const anchors = new Set()
  const refCounters = new Map()
  const owned = book.id === 'shanghan' || book.id === 'jingui' || book.id === 'shennong'
  let segments = 0
  for (const file of files) {
    const path = join(INDEX, file)
    let size
    try {
      size = statSync(path).size
    } catch {
      fail(`${book.id} 索引文件缺失：${file}`)
      continue
    }
    if (size > LIMIT) fail(`${file} 体积 ${(size / 1024 / 1024).toFixed(2)} MB 超过 1.5 MB`)
    totalBytes += size
    const data = readJson(path)
    if (!Array.isArray(data.segments) || data.segments.length === 0) {
      fail(`${file} segments 为空`)
      continue
    }
    for (const s of data.segments) {
      if (!s.anchor || !s.text) fail(`${file} 存在空 anchor/text`)
      if (anchors.has(s.anchor)) fail(`${book.id} anchor 重复：${s.anchor}`)
      anchors.add(s.anchor)

      // 索引 text 必须是简体
      for (const ch of TRAD) {
        if (s.text.includes(ch)) {
          fail(`${file} text 含繁体字「${ch}」：${s.anchor}`)
          break
        }
      }

      // anchor 结构：<bookId>#<ref>·<n>，n 从 1 连续（自有经典的条文体索引除外）
      if (owned) continue
      const m = /^(.+?)#(.+)·(\d+)$/.exec(s.anchor)
      if (!m) {
        fail(`${file} anchor 格式异常：${s.anchor}`)
        continue
      }
      const [, id, ref, nStr] = m
      if (id !== book.id) fail(`${s.anchor} 的 bookId 与 ${book.id} 不符`)
      const expect = (refCounters.get(ref) ?? 0) + 1
      if (Number(nStr) !== expect) fail(`${s.anchor} 编号不连续（应为 ${expect}）`)
      refCounters.set(ref, Number(nStr))
    }
    segments += data.segments.length
  }
  if (segments === 0) fail(`${book.id} segments 总数为 0`)
  if (book.segments !== segments) fail(`${book.id} manifest 记 ${book.segments} 段，实际 ${segments} 段`)
  totalSegments += segments
}

if (manifest.totals.segments !== totalSegments) {
  fail(`totals.segments ${manifest.totals.segments} ≠ 实际 ${totalSegments}`)
}

console.log(`书 ${manifest.books.length} 部 | 医家 ${authors.authors.length} 位 | 片段 ${totalSegments} | 索引 ${(totalBytes / 1024 / 1024).toFixed(1)} MB`)
if (errors.length) {
  console.error(`校验失败 ${errors.length} 项`)
  for (const e of errors.slice(0, 20)) console.error('  ✗', e)
  process.exit(1)
}
console.log('全部校验通过')
