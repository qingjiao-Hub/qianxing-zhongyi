#!/usr/bin/env node
/**
 * 校验 src/config/original-links.json 里的每条锚点都能在典籍正文里落地：
 *   1. 篇名存在于该书；
 *   2. 篇内序号不越界；
 *   3. 该段正文确实包含索引里的方名 / 药名（异名用 k 字段）。
 *
 * 用法：node scripts/validate-original-links.mjs
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))
const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()
const squeeze = (value) => clean(value).replace(/\s/g, '')

const links = read('src/config/original-links.json')
const SOURCES = {
  shanghan: 'public/classics/ORIGINAL-SHANGHAN-伤寒论.json',
  jingui: 'public/classics/ORIGINAL-JINGUI-金匮要略.json',
  shennong: 'public/classics/ORIGINAL-SHENNONG-神农本草经.json',
  huangdi: 'public/classics/ORIGINAL-HUANGDI-黄帝内经.json',
}

const books = {}
for (const [key, file] of Object.entries(SOURCES)) {
  const paragraphs = read(file)
  const bySection = new Map()
  for (const entry of paragraphs) {
    const section = clean(entry.section) || '正文'
    if (!bySection.has(section)) bySection.set(section, [])
    bySection.get(section).push(entry)
  }
  books[key] = { paragraphs, bySection }
}

const errors = []

function checkAnchor(library, key, anchor, label) {
  const book = books[library]
  const paragraphs = book?.bySection.get(anchor.s)
  if (!paragraphs) {
    errors.push(`${key}「${label}」篇名不存在：${anchor.s}`)
    return
  }
  if (!Number.isInteger(anchor.p) || anchor.p < 0 || anchor.p >= paragraphs.length) {
    errors.push(`${key}「${label}」篇内序号越界：${anchor.s} #${anchor.p}`)
    return
  }
  const text = squeeze(paragraphs[anchor.p].paragraph)
  const keyword = squeeze(anchor.k ?? label)
  const tokens = [keyword, squeeze(label)]
  if (!tokens.some((token) => token && text.includes(token))) {
    errors.push(`${key}「${label}」正文不含关键词：${anchor.s} #${anchor.p}`)
  }
}

for (const [name, anchor] of Object.entries(links.shanghan)) {
  checkAnchor('shanghan', '伤寒论方剂', anchor, name)
  if (anchor.n !== String(anchor.p + 1) && anchor.n) {
    // 篇内序号 + 1 是篇内条序，不必然等于宋本条号，这里只做格式校验。
    if (!/^\d+$/.test(anchor.n)) errors.push(`伤寒论「${name}」条号格式不对：${anchor.n}`)
  }
}
for (const [name, anchor] of Object.entries(links.jingui)) {
  checkAnchor('jingui', '金匮要略方剂', anchor, name)
}
for (const [name, anchor] of Object.entries(links.shennong)) {
  checkAnchor('shennong', '神农本草经药物', anchor, name)
}

const huangdiSections = new Set(
  books.huangdi.paragraphs.map((entry) => `${clean(entry.volume)}__${clean(entry.section)}`),
)
for (const key of Object.keys(links.huangdi)) {
  if (!huangdiSections.has(key)) errors.push(`黄帝内经篇目不存在：${key}`)
}

const summary = [
  `伤寒论方剂 ${Object.keys(links.shanghan).length}`,
  `金匮要略方剂 ${Object.keys(links.jingui).length}`,
  `神农本草经药物 ${Object.keys(links.shennong).length}`,
  `黄帝内经篇目 ${Object.keys(links.huangdi).length}`,
]
if (errors.length > 0) {
  console.error(`原典定位索引有 ${errors.length} 处问题：`)
  for (const message of errors.slice(0, 40)) console.error(`  - ${message}`)
  process.exit(1)
}
console.log(`原典定位索引校验通过：${summary.join(' · ')}`)
