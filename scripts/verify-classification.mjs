#!/usr/bin/env node
/**
 * 医案三分类自检（100 条样板）。
 *
 * 输入：public/data/class-sample.json（含 case_class / keep_sentences / masked_text / has_*）
 * 输出：pass/fail 清单；有 fail 时 exit 1。
 */

import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SAMPLE = join(ROOT, 'public', 'data', 'class-sample.json')
const FORMULAS = join(ROOT, 'data', 'formulas.json')

const rows = JSON.parse(readFileSync(SAMPLE, 'utf-8'))
const LIB = JSON.parse(readFileSync(FORMULAS, 'utf-8')).map((f) => f.formula_name)

const CLASSES = new Set(['single', 'multi', 'incomplete'])
const JUDGE = ['此属', '此乃', '此系', '证属', '断为', '知其', '宜用', '须用', '法当']
const TALK = ['曰', '云', '按：']
const RX = /[\u4e00-\u9fff\u3000 ]{2,8}(?:汤|丸|散|膏|丹|饮|煎|粥|露|锭)/
const PAREN = /[（(][^）)]{4,}[）)]/
const SWITCH = /(更以|再以|乃以|遂以|改投|改服|前方不效|前药不效|先以[^。]{0,30}再以)/
const PAT = /(一妇|一人|一男子|一女子|一儿|一童子|一童|一老|一僧|一道人|又一|更治|某治|[\u4e00-\u9fff]{2,3}(?:治|诊)(?!之))/g
const BAD_PAT = new Set(['论治', '主治', '诊治', '医治', '施治', '善治', '可治', '不治', '难治', '法治', '治法', '调治', '求治', '延治', '往治', '来治'])
const CTX = /(患此症|前症|此症|如此症)/
const DEATH = /(殁|死|不救|未愈)/

const fails = []
const fail = (id, msg) => fails.push(`${id}: ${msg}`)

for (const r of rows) {
  const id = r.case_id
  const text = r.original_text ?? ''
  const cls = r.case_class
  const keep = Array.isArray(r.keep_sentences) ? r.keep_sentences : []
  const masked = r.masked_text ?? ''

  // A. 结构
  if (!CLASSES.has(cls)) fail(id, `case_class 非法：${cls}`)
  if (cls === 'single' && keep.length === 0) fail(id, 'single 缺 keep_sentences')
  if (cls !== 'single' && (keep.length > 0 || masked !== '')) {
    fail(id, `${cls} 的 keep_sentences/masked_text 必须为空`)
  }

  // B. 题面（仅 single）
  if (cls === 'single') {
    const sents = text.split(/(?<=[。！？])/).map((s) => s.trim()).filter(Boolean)
    const chosen = keep.map((i) => sents[i - 1]).filter(Boolean)
    if (chosen.length !== keep.length) fail(id, 'keep_sentences 越界')
    const rebuilt = chosen.join('')
    if (rebuilt !== masked) fail(id, 'masked_text 与所选原句不一致')
    for (const part of masked.split(/(?<=[。！？])/).filter(Boolean)) {
      if (!text.includes(part.trim())) fail(id, `题面片段不在原文：${part.slice(0, 12)}`)
    }
    if (masked.length < 0.25 * text.length) fail(id, '题面不足原文 25%')
    for (const n of LIB) if (masked.includes(n)) { fail(id, `题面含方名 ${n}`); break }
    if (RX.test(masked)) fail(id, '题面含方药词')
    for (const w of JUDGE) if (masked.includes(w)) { fail(id, `题面含判断词 ${w}`); break }
    for (const w of TALK) if (masked.includes(w)) { fail(id, `题面含议论标记 ${w}`); break }
    if (PAREN.test(masked)) fail(id, '题面含 ≥4 字括号夹注')

    // C. 类一致性
    if (SWITCH.test(text)) fail(id, 'single 但原文含换方标记')
    const n = (text.match(PAT) ?? []).filter((m) => !BAD_PAT.has(m)).length
    if (n !== 1) fail(id, `single 但病人标记数为 ${n}`)
    if (CTX.test(text) && !/痛|胀|热|寒|渴|呕|吐|泻|咳|喘/.test(text.slice(0, 40))) {
      fail(id, 'single 但含上下文指代')
    }
    if (DEATH.test(text)) fail(id, 'single 但结果为殁/死/不救/未愈')
  }
}

const pass = rows.length - new Set(fails.map((f) => f.split(':')[0])).size
console.log(`总计 ${rows.length} 条 | pass ${pass} | fail ${new Set(fails.map((f) => f.split(':')[0])).size}`)
for (const f of fails) console.log('  ✗', f)
if (fails.length) process.exit(1)
