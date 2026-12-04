#!/usr/bin/env node
/**
 * 重建医案六经归属。
 *
 * 判定优先级：
 *  1. 原文明确写经（如「厥阴失养」「太阳病」「少阳」）→ 用原文（explicit）
 *  2. 六经相关门类（伤寒/温病/疟痢/中风/虚劳/痰饮/血证）且主方在映射表 → 用主方所属经（formula）
 *     主方为「多方」→ 取 primary channel，note 注明并用
 *  3. 非六经门类（外科/五官/妇人/小儿/杂病）且原文未写经 → 未归（unassigned）
 *  4. 主方查不到 → 未归（unassigned）
 *
 * 用法：
 *   node scripts/rebuild-case-channels.mjs --dry
 *   node scripts/rebuild-case-channels.mjs
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const MAP_PATH = join(ROOT, 'data', 'formula-channel-map.json')
const CASES_PATH = join(ROOT, 'public', 'data', 'medical-cases-v2.json')

const dry = process.argv.includes('--dry')
const SIX = ['太阳', '阳明', '少阳', '太阴', '少阴', '厥阴']
const UNASSIGNED_CATS = new Set(['外科', '五官', '妇人', '小儿', '杂病'])

const channelMap = JSON.parse(readFileSync(MAP_PATH, 'utf-8'))
const cases = JSON.parse(readFileSync(CASES_PATH, 'utf-8'))

const counts = {}
const sources = { explicit: 0, formula: 0, unassigned: 0 }
const changes = []

const CTX = /(太阳|阳明|少阳|太阴|少阴|厥阴)(?!穴)(?=[病经证候脉症伤虚寒热实邪]|之|失养|为病)|(?:属|入|传|陷|在|走)(太阳|阳明|少阳|太阴|少阴|厥阴)(?!穴)/g

function explicitChannel(text) {
  CTX.lastIndex = 0
  const found = []
  let m
  while ((m = CTX.exec(text)) !== null) {
    const ch = m[1] ?? m[2]
    if (ch && !found.some((x) => x.ch === ch)) found.push({ ch, i: m.index })
  }
  found.sort((a, b) => a.i - b.i)
  return found[0]?.ch ?? null
}

function entryOf(name) {
  const v = channelMap[name]
  if (!v) return null
  return typeof v === 'string' ? { channel: v } : v
}

for (const c of cases) {
  const text = c.original_text ?? ''
  const explicit = explicitChannel(text)
  let next = '未归'
  let source = 'unassigned'
  let note = ''

  if (explicit) {
    next = explicit
    source = 'explicit'
    note = `原文写「${explicit}」`
  } else if (UNASSIGNED_CATS.has(c.category_l1)) {
    next = '未归'
    source = 'unassigned'
    note = `原文未分经，以${c.category_l1}论治`
  } else {
    const entry = entryOf(c.formula_primary)
    if (!entry) {
      next = '未归'
      source = 'unassigned'
      note = `主方「${c.formula_primary}」不在六经映射表`
    } else if (entry.channel === '多方') {
      next = entry.channels?.[0] ?? '未归'
      source = 'formula'
      note = `主方「${c.formula_primary}」属并用方（${(entry.channels ?? []).join('/')}），取首经`
    } else {
      next = entry.channel
      source = 'formula'
      note = `主方「${c.formula_primary}」归${next}`
    }
  }

  counts[next] = (counts[next] ?? 0) + 1
  sources[source] += 1
  if (c.six_channel !== next) changes.push(`${c.case_id}:${c.six_channel}→${next}`)

  if (!dry) {
    c.six_channel = next
    c.six_channel_source = source
    c.six_channel_note = note
  }
}

const total = cases.length
const pct = (n) => (n / total) * 100
const unassigned = counts['未归'] ?? 0
const shaoyang = counts['少阳'] ?? 0
const okRange = pct(unassigned) >= 20 && pct(unassigned) <= 40
const okSY = pct(shaoyang) <= 15
const emptyOther = Object.entries(sources).some(([, v]) => v === 0) && false

console.log(`案件数 ${total}${dry ? '（--dry）' : ''}`)
console.log('各经:', SIX.map((k) => `${k} ${counts[k] ?? 0}`).join(' | '), `| 未归 ${unassigned}`)
console.log(`未归占比 ${pct(unassigned).toFixed(1)}% ${okRange ? '✅' : '❌'}（要求 20%–40%）`)
console.log(`少阳占比 ${pct(shaoyang).toFixed(1)}% ${okSY ? '✅' : '❌'}（要求 ≤15%）`)
console.log('source:', Object.entries(sources).map(([k, v]) => `${k}=${v}`).join(' '))
console.log('与原标签变化:', changes.length, '条')
if (changes.length) console.log('  例:', changes.slice(0, 5).join('; '))

if (!dry) {
  if (!okRange || !okSY) {
    console.error('未达标，拒绝写文件')
    process.exit(1)
  }
  for (const c of cases) c.six_channel_verified = true
  writeFileSync(CASES_PATH, JSON.stringify(cases, null, 2) + '\n', 'utf-8')
  console.log('已写回', CASES_PATH)
}
