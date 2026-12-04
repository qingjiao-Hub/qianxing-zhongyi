#!/usr/bin/env node
/**
 * 典籍检索索引构建：把 8 部书切成可检索片段，写入 public/data/index/。
 *
 * 契约见 docs/planning/TASK-DATA.md（字段名不得改动）：
 *   manifest.json  { version, generated_at, totals{books,segments,bytes}, books[{id,title,author,dynasty,source,file,segments,bytes}] }
 *   <id>.json      { id, title, segments[{anchor,ref,volume,section,text}] }
 *
 * 数据来源
 *   - 项目 data/{shanghan,jingui,shennong}.json（chapters[].items[].original，只用 original 白文，
 *     不取 annotations / translation / note / keywords / pinyin，故注文与现代译文不会进索引）
 *   - D:\中医古籍数据处理\classics\TCM-0xx-*.json（[{book_name,author,volume,section,paragraph,no_punctuation}]）
 *
 * 切分规则
 *   1. 一个源段落 = 一个片段；段落 > 1200 字时按句号切（句号太远退到分号/逗号/硬切），
 *      同一 ref 的第 2 段起 anchor 加 -1、-2 后缀。ref 不变。
 *   2. anchor = <id>#<书内序号>，序号按成书顺序 1 起排；shanghan 的序号与原书条次一致
 *      （构建时断言），所以 shanghan#12 就是第 12 条。切分产生的第 2 段起用 -1/-2 后缀。
 *   3. ref 用人能读的定位：`第 12 条` / `脏腑经络先后·第 5 条` / `上品·丹沙` /
 *      `卷一·养生·第 12 段`（经典子书带卷次）。
 *   4. volume / section 直接取源数据的 volume / section（与阅读器 public/classics 同源同值），
 *      源里为空就留空字符串，不编。条文体（伤寒/金匮/本草）volume = 篇名、section = 空。
 *
 * 体积红线（单文件 ≤ 1.5 MB、8 个文件合计 ≤ 8 MB）
 *   超限时按任务书顺序处理：
 *     ① 去注文只留白文 —— 只有条文体书才可分注文，本项目 3 部条文体数据本身就只取 original，
 *        已无注文可去；本经疏证/素问悬解这类「注疏体」全书本体就是疏证，没有独立的注文层，
 *        强行只留【】内的《本经》白文会等于删掉整本书，故不在这些书上套用 ①。
 *     ② 截断最长片段 —— 对超限的书自动在同一句读处截断长片段（保留开头 + 结尾补「……」），
 *        用二分搜索求「刚好压进预算」的最大字数上限，结果可复现（同样的源 → 同样的 cap）。
 *     ③ 连 80 字上限都压不进 1.5 MB 才报错退出，不会偷偷删整本。
 *
 * 用法
 *   node scripts/build-classic-index.mjs --dry           # 只打印统计，不写文件
 *   node scripts/build-classic-index.mjs                 # 生成 9 个 JSON
 *   node scripts/build-classic-index.mjs --classics-dir <路径>
 *   环境变量 CLASSICS_DIR 可替代 --classics-dir；默认目录不存在时回退到 public/classics。
 *
 * 幂等：同样的输入连续运行输出逐字节相同（只依赖源数据与当天日期）。
 */

import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const OUT_DIR = resolve(ROOT, 'public/data/index')

/** 契约上限：单文件 1.5 MB、8 个文件合计 8 MB（按 1024 进制）。 */
const FILE_LIMIT_BYTES = 1.5 * 1024 * 1024
const TOTAL_LIMIT_BYTES = 8 * 1024 * 1024
/** 构建预算留 4% 余量，避免日后小改就顶破红线。 */
const FILE_BUDGET_BYTES = Math.floor(FILE_LIMIT_BYTES * 0.96)
/** 片段正文上限：超过就按句号切（任务书规则）。 */
const MAX_TEXT_CHARS = 1200
/** 预算压不下去时的最小截断字数，低于它只能报错（不偷偷删整本）。 */
const MIN_TRUNCATE_CHARS = 80

const DEFAULT_CLASSICS_DIR = 'D:\\中医古籍数据处理\\classics'
/** 经典子书的元数据（书名/作者/朝代来自 classics/manifest.json，不猜）。 */
const CLASSIC_BOOKS = [
  { id: 'sishengxinyuan', title: '四圣心源', author: '黄元御', dynasty: '清', file: 'TCM-014-四圣心源.json' },
  { id: 'changshayaojie', title: '长沙药解', author: '黄元御', dynasty: '清', file: 'TCM-015-长沙药解.json' },
  { id: 'benjingshuzheng', title: '本经疏证', author: '邹澍', dynasty: '清', file: 'TCM-050-本经疏证.json' },
  { id: 'zhubingyuanhou', title: '诸病源候论', author: '巢元方', dynasty: '隋', file: 'TCM-048-诸病源候论.json' },
  { id: 'suwenxuanjie', title: '素问悬解', author: '黄元御', dynasty: '清', file: 'TCM-021-素问悬解.json' },
]

// --------------------------------------------------------------- 参数与路径
const argv = process.argv.slice(2)

function argValue(flag) {
  const index = argv.indexOf(flag)
  return index >= 0 ? argv[index + 1] : undefined
}

const dryRun = argv.includes('--dry')
const requestedClassicsDir = argValue('--classics-dir') ?? process.env.CLASSICS_DIR ?? DEFAULT_CLASSICS_DIR
const fallbackClassicsDir = resolve(ROOT, 'public/classics')
const classicsDir = existsSync(requestedClassicsDir) ? resolve(requestedClassicsDir) : fallbackClassicsDir

// --------------------------------------------------------------- 文本清洗
const ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ensp: ' ',
  emsp: ' ',
  thinsp: ' ',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  hellip: '…',
  mdash: '—',
  middot: '·',
}

/** HTML 实体解码（命名实体查表，数字实体按码位还原）。 */
function decodeEntities(text) {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body) => {
    if (body.startsWith('#')) {
      const code =
        body[1] === 'x' || body[1] === 'X' ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
    }
    const named = ENTITIES[body.toLowerCase()]
    return named ?? whole
  })
}

/** 成对 HTML/XML 标签（含 <br />），只认形如 <tag ...> 的片段，避免误删「<」正文。 */
const HTML_TAG = /<\/?[a-zA-Z][a-zA-Z0-9]*(?:\s[^<>]{0,200})?\/?>/g
/** 原书页码行：第 12 页 / — 38 — / · 12 · / [12] / 12/345 之类，整行匹配才丢。 */
const PAGE_LINE =
  /^(?:第\s*\d{1,4}\s*[页頁](?:\s*[/／]\s*共\s*\d{1,4}\s*[页頁])?|[-—–－=＝·*]{1,3}\s*\d{1,4}\s*[-—–－=＝·*]{1,3}|[［[【(（]\s*\d{1,4}\s*[］\]】)）]|page\s*\d{1,4}|\d{1,4}\s*[/／]\s*\d{1,4})$/i
/** 零宽字符与双向控制符。 */
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g
/** 全角空格、不换行空格、薄空格等统一成普通空格。 */
const UNICODE_SPACES = /[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g
/** 控制字符。 */
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g

/**
 * 去 HTML、去实体、去页码行、去全角空格与连续空白，得到纯正文。
 * 行内换行按中文惯例直接拼接（不插入空格）。
 */
function cleanText(input) {
  if (typeof input !== 'string' || input === '') return ''
  let text = decodeEntities(input)
  text = text.replace(HTML_TAG, ' ')
  text = text
    .split(/\r\n|\r|\n/)
    .filter((line) => !PAGE_LINE.test(line.trim()))
    .join('')
  text = text.replace(INVISIBLE, '').replace(UNICODE_SPACES, ' ').replace(CONTROL_CHARS, '')
  return text.replace(/\s+/g, ' ').trim()
}

/** volume / section 只做空白归一与去首尾，空就留空字符串（不编造）。 */
function tidyField(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
}

// --------------------------------------------------------------- 切分与截断
const STRONG_STOPS = '。！？'
const WEAK_STOPS = '；，、：'

/** 在 [floor, limit] 区间内找最后一个句读位置（返回切点下标，找不到返回 -1）。 */
function findCut(text, limit, floor, stops) {
  for (let i = Math.min(limit, text.length); i > floor; i -= 1) {
    if (stops.includes(text[i - 1])) return i
  }
  return -1
}

/** 超过 max 字的段落按句号切开；句号太远退到分号/逗号，最后硬切。 */
function splitText(text, max) {
  if (text.length <= max) return [text]
  const parts = []
  let rest = text
  while (rest.length > max) {
    let cut = findCut(rest, max, Math.floor(max * 0.5), STRONG_STOPS)
    if (cut < 0) cut = findCut(rest, max, Math.floor(max * 0.6), WEAK_STOPS)
    if (cut < 0) cut = max
    const head = rest.slice(0, cut).trim()
    if (head) parts.push(head)
    rest = rest.slice(cut).trim()
  }
  if (rest) parts.push(rest)
  return parts
}

/** 预算不够时截断长片段：尽量切在句号处，保留开头，结尾补「……」标明残缺。 */
function truncateText(text, cap) {
  if (text.length <= cap) return text
  const body = text.slice(0, Math.max(cap - 2, 1))
  const cut = findCut(body, body.length, Math.floor(body.length * 0.6), STRONG_STOPS)
  const kept = (cut > 0 ? body.slice(0, cut) : body).trim()
  return `${kept}……`
}

// --------------------------------------------------------------- 取源数据
/** 条文体：data/<id>.json → chapters[].items[]。 */
function unitsFromChapters(bookId, data) {
  if (!Array.isArray(data?.chapters)) throw new Error(`${bookId}: 源数据缺少 chapters 数组`)
  const units = []
  let dropped = 0
  for (const chapter of data.chapters) {
    const volume = tidyField(chapter.title)
    for (const item of chapter.items ?? []) {
      const text = cleanText(item.original)
      if (!text) {
        dropped += 1
        continue
      }
      units.push({ text, ref: chapterRef(bookId, chapter, item, text), volume, section: '' })
    }
  }
  return { units, dropped }
}

/** 条文体 ref：伤寒 `第 12 条`、金匮 `脏腑经络先后·第 5 条`、本草 `上品·丹沙`。 */
function chapterRef(bookId, chapter, item, text) {
  const number = tidyField(String(item.number ?? ''))
  if (bookId === 'shanghan') return `第 ${number} 条`
  if (bookId === 'jingui') {
    const short = tidyField(chapter.shortTitle) || tidyField(chapter.title)
    return `${short}·第 ${number} 条`
  }
  // 神农本草经：药名已在正文词头（`丹沙 味甘…`），首条为三品总论
  const name = /^([^\s，。；：、]{1,8})\s+\S/.exec(text)?.[1]
  return `${tidyField(chapter.title)}·${name ?? '总论'}`
}

/** 注疏体：classics/<file>.json → [{volume, section, paragraph}] 扁平数组。 */
function unitsFromClassics(raw, label) {
  if (!Array.isArray(raw)) throw new Error(`${label}: 源数据不是数组`)
  const counters = new Map()
  const units = []
  let dropped = 0
  for (const row of raw) {
    const text = cleanText(row?.paragraph)
    const volume = tidyField(row?.volume)
    const section = tidyField(row?.section)
    if (!text) {
      dropped += 1
      continue
    }
    const key = `${volume}\u0000${section}`
    const index = (counters.get(key) ?? 0) + 1
    counters.set(key, index)
    units.push({
      text,
      ref: `${[volume, section].filter(Boolean).join('·')}·第 ${index} 段`,
      volume,
      section,
    })
  }
  return { units, dropped }
}

// --------------------------------------------------------------- 片段构造
function serializeBook(id, title, segments) {
  return `${JSON.stringify({ id, title, segments })}\n`
}

const byteLength = (text) => Buffer.byteLength(text, 'utf8')

/**
 * 把 unit 列表切成片段，并在超出预算时按 ② 截断最长片段。
 * 返回 { segments, truncated, droppedChars, cap }。
 */
function fitSegments(id, units) {
  const build = (cap) => {
    const segments = []
    let seq = 0
    for (const unit of units) {
      seq += 1
      const parts = splitText(unit.text, MAX_TEXT_CHARS)
      parts.forEach((part, index) => {
        const text = cap >= MAX_TEXT_CHARS ? part : part.length <= cap ? part : truncateText(part, cap)
        const anchor = parts.length === 1 ? `${id}#${seq}` : `${id}#${seq}-${index + 1}`
        segments.push({ anchor, ref: unit.ref, volume: unit.volume, section: unit.section, text })
      })
    }
    return segments
  }

  const basis = build(MAX_TEXT_CHARS)
  const fullChars = basis.reduce((sum, s) => sum + s.text.length, 0)
  let segments = basis
  let bytes = byteLength(serializeBook(id, '', segments))
  if (bytes <= FILE_BUDGET_BYTES) {
    return { segments, truncated: 0, droppedChars: 0, cap: MAX_TEXT_CHARS, fullChars }
  }

  // ② 截断最长片段：二分搜索能压进预算的最大字数上限
  let low = MIN_TRUNCATE_CHARS
  let high = MAX_TEXT_CHARS
  let best = null
  while (low <= high) {
    const mid = Math.floor((low + high) / 2)
    const trial = build(mid)
    const size = byteLength(serializeBook(id, '', trial))
    if (size <= FILE_BUDGET_BYTES) {
      best = { segments: trial, cap: mid, bytes: size }
      low = mid + 1
    } else {
      high = mid - 1
    }
  }
  if (!best) {
    throw new Error(
      `${id}: 截断到 ${MIN_TRUNCATE_CHARS} 字仍超过单文件上限，按任务书 ③ 报告，不删整本。`,
    )
  }
  const truncated = best.segments.filter((s, index) => s.text !== basis[index].text).length
  const keptChars = best.segments.reduce((sum, s) => sum + s.text.length, 0)
  return {
    segments: best.segments,
    truncated,
    droppedChars: fullChars - keptChars,
    cap: best.cap,
    fullChars,
  }
}

// --------------------------------------------------------------- 书单
function bookSpecs() {
  const specs = [
    {
      id: 'shanghan',
      title: '伤寒论',
      author: '张仲景',
      dynasty: '汉',
      source: '项目 data/shanghan.json（宋本 398 条）',
      load: async () =>
        unitsFromChapters('shanghan', JSON.parse(await readFile(resolve(ROOT, 'data/shanghan.json'), 'utf8'))),
    },
    {
      id: 'jingui',
      title: '金匮要略',
      author: '张仲景',
      dynasty: '汉',
      source: '项目 data/jingui.json（二十五篇 520 条）',
      load: async () =>
        unitsFromChapters('jingui', JSON.parse(await readFile(resolve(ROOT, 'data/jingui.json'), 'utf8'))),
    },
    {
      id: 'shennong',
      title: '神农本草经',
      author: '佚名',
      dynasty: '汉',
      source: '项目 data/shennong.json（孙星衍辑本 355 条）',
      load: async () =>
        unitsFromChapters('shennong', JSON.parse(await readFile(resolve(ROOT, 'data/shennong.json'), 'utf8'))),
    },
  ]
  for (const book of CLASSIC_BOOKS) {
    const path = join(classicsDir, book.file)
    specs.push({
      ...book,
      source: path,
      load: async () => unitsFromClassics(JSON.parse(await readFile(path, 'utf8')), book.id),
    })
  }
  return specs
}

// --------------------------------------------------------------- 输出
/** 中文按 2 列宽计算，保证表格对齐。 */
function displayWidth(text) {
  let width = 0
  for (const char of String(text)) width += /[\u1100-\u115f\u2e80-\ua4cf\ua960-\ua97f\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6b\uff00-\uff60\uffe0-\uffe6]/.test(char) ? 2 : 1
  return width
}

function padCell(text, width, alignRight = false) {
  const current = displayWidth(text)
  const fill = ' '.repeat(Math.max(width - current, 0))
  return alignRight ? fill + text : text + fill
}

function printTable(rows) {
  const widths = [18, 12, 6, 6, 10, 8, 7, 8]
  const head = ['id', '书名', '源段', '片段', '字节', '段上限', '截断段', '丢弃字']
  const rightAligned = [false, false, true, true, true, true, true, true]
  console.log(head.map((cell, i) => padCell(cell, widths[i], rightAligned[i])).join(' '))
  for (const row of rows) {
    console.log(
      [
        padCell(row.id, 18),
        padCell(row.title, 12),
        padCell(row.sourceUnits, 6, true),
        padCell(row.segments, 6, true),
        padCell(row.bytes, 10, true),
        padCell(row.cap, 8, true),
        padCell(row.truncated, 7, true),
        padCell(row.droppedChars, 8, true),
      ].join(' '),
    )
  }
}

function todayInShanghai() {
  try {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  } catch {
    const shifted = new Date(Date.now() + 8 * 60 * 60 * 1000)
    return shifted.toISOString().slice(0, 10)
  }
}

// ------------------------------------------------------------------- main
async function main() {
  if (!existsSync(classicsDir)) {
    throw new Error(`找不到古籍源目录：${classicsDir}（可用 --classics-dir 指定）`)
  }
  console.log(`古籍源目录：${classicsDir}`)
  console.log(`输出目录：${OUT_DIR}`)
  console.log(dryRun ? '模式：--dry（只统计，不写文件）\n' : '')

  const specs = bookSpecs()
  const built = []
  for (const spec of specs) {
    const { units, dropped } = await spec.load()
    if (units.length === 0) throw new Error(`${spec.id}: 没有可用段落`)
    const fitted = fitSegments(spec.id, units)
    // 条文体校验：伤寒的 anchor 序号必须与原书条次一致（shanghan#12 = 第 12 条）
    if (spec.id === 'shanghan') {
      const plain = fitted.segments.filter((s) => /#\d+$/.test(s.anchor))
      plain.forEach((segment, index) => {
        if (segment.ref !== `第 ${index + 1} 条`) {
          throw new Error(`shanghan: anchor 序号与条次错位（${segment.anchor} → ${segment.ref}）`)
        }
      })
    }
    const serialized = serializeBook(spec.id, spec.title, fitted.segments)
    built.push({
      ...spec,
      ...fitted,
      sourceUnits: units.length,
      droppedUnits: dropped,
      serialized,
      bytes: byteLength(serialized),
      file: `${spec.id}.json`,
    })
  }

  const totalSegments = built.reduce((sum, book) => sum + book.segments.length, 0)
  const totalBytes = built.reduce((sum, book) => sum + book.bytes, 0)

  console.log('按书统计：')
  printTable(
    built.map((book) => ({
      id: book.id,
      title: book.title,
      sourceUnits: book.sourceUnits,
      segments: book.segments.length,
      bytes: book.bytes,
      cap: book.cap,
      truncated: book.truncated,
      droppedChars: book.droppedChars,
    })),
  )
  console.log('')
  console.log(`合计：8 部书 / ${totalSegments} 个片段 / ${totalBytes} 字节（${(totalBytes / 1024 / 1024).toFixed(2)} MB）`)
  const largest = built.reduce((max, book) => (book.bytes > max.bytes ? book : max), built[0])
  console.log(
    `红线：单文件上限 ${FILE_LIMIT_BYTES} 字节，最大 ${largest.id} ${largest.bytes} 字节；` +
      `合计上限 ${TOTAL_LIMIT_BYTES} 字节。`,
  )
  if (largest.bytes > FILE_LIMIT_BYTES || totalBytes > TOTAL_LIMIT_BYTES) {
    throw new Error('体积红线被突破，构建中止')
  }

  const truncation = built.filter((book) => book.truncated > 0)
  if (truncation.length > 0) {
    for (const book of truncation) {
      console.log(
        `  · ${book.title}：按 ② 截断最长片段，单段上限 ${book.cap} 字，` +
          `截断 ${book.truncated} 段，丢弃 ${book.droppedChars} 字` +
          `（原文 ${book.fullChars} 字）`,
      )
    }
  }
  const skipped = built.filter((book) => book.droppedUnits > 0)
  if (skipped.length > 0) {
    console.log(`  · 空段落跳过：${skipped.map((b) => `${b.id} ${b.droppedUnits}`).join('、')}`)
  }
  const emptyVolume = built.reduce(
    (sum, book) => sum + book.segments.filter((s) => !s.volume).length,
    0,
  )
  const emptySection = built.reduce(
    (sum, book) => sum + book.segments.filter((s) => !s.section).length,
    0,
  )
  console.log(`  · volume 为空 ${emptyVolume} 段，section 为空 ${emptySection} 段（源数据无值即留空）`)

  const manifest = {
    version: 1,
    generated_at: todayInShanghai(),
    totals: { books: built.length, segments: totalSegments, bytes: totalBytes },
    books: built.map((book) => ({
      id: book.id,
      title: book.title,
      author: book.author,
      dynasty: book.dynasty,
      source: book.source,
      file: book.file,
      segments: book.segments.length,
      bytes: book.bytes,
    })),
  }
  const manifestText = `${JSON.stringify(manifest, null, 2)}\n`

  if (dryRun) {
    console.log('\n--dry：未写文件。')
    return
  }

  await mkdir(OUT_DIR, { recursive: true })
  for (const book of built) {
    await writeFile(join(OUT_DIR, book.file), book.serialized, 'utf8')
  }
  await writeFile(join(OUT_DIR, 'manifest.json'), manifestText, 'utf8')
  console.log(`\n已写入 ${built.length + 1} 个文件到 public/data/index/（manifest.json + ${built.length} 本书）。`)
}

await main()
