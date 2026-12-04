#!/usr/bin/env node
/**
 * 重建医案六经归属：案的六经 = 主方所属六经（原文明确写经者以原文为准）。
 *
 * 用法：
 *   node scripts/rebuild-case-channels.mjs --dry   只统计，不写文件
 *   node scripts/rebuild-case-channels.mjs         写回 public/data/medical-cases-v2.json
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

const channelMap = JSON.parse(readFileSync(MAP_PATH, 'utf-8'))
const cases = JSON.parse(readFileSync(CASES_PATH, 'utf-8'))

const counts = {}
const changes = []
const notes = { explicit: 0, formula: 0, multi: 0, missing: 0, unassigned: 0 }

function channelEntry(name) {
  const v = channelMap[name]
  if (!v) return null
  if (typeof v === 'string') return { channel: v, ref: '' }
  return v
}

for (const c of cases) {
  const text = c.original_text ?? ''
  let next = null
  let note = ''

  // 只在六经语境里认经名：X病/X经/X证/X伤/X虚/X寒/X热/X失养，或「属X」「传入X」
  const ctx = /(太阳|阳明|少阳|太阴|少阴|厥阴)(?!穴)(?=[病经证候脉症伤虚寒热实邪]|之|失养|为病)|(?:属|入|传|陷|在|走)(太阳|阳明|少阳|太阴|少阴|厥阴)(?!穴)/g
  const pos = []
  let m
  while ((m = ctx.exec(text)) !== null) {
    const ch = m[1] ?? m[2]
    if (ch && !pos.some((p) => p.ch === ch)) pos.push({ ch, i: m.index })
  }
  pos.sort((a, b) => a.i - b.i)

  if (pos.length) {
    next = pos[0].ch
    note = `原文写「${next}」`
    notes.explicit += 1
  } else {
    const entry = channelEntry(c.formula_primary)
    if (!entry) {
      next = '未归'
      note = `方名「${c.formula_primary}」不在映射表`
      notes.missing += 1
    } else if (entry.channel === '多方') {
      next = entry.channels?.[0] ?? '未归'
      note = `主方「${c.formula_primary}」属多方（${(entry.channels ?? []).join('/')}），取首经「${next}」`
      notes.multi += 1
    } else {
      next = entry.channel
      note = `主方「${c.formula_primary}」归${next}`
      notes.formula += 1
    }
  }

  if (next === '未归') notes.unassigned += 1
  counts[next] = (counts[next] ?? 0) + 1
  if (c.six_channel !== next) {
    changes.push({ case_id: c.case_id, from: c.six_channel, to: next, note })
  }
  if (!dry) {
    c.six_channel = next
    c.six_channel_note = note
  }
}

const before = {}
for (const c of cases) before[c.six_channel] = (before[c.six_channel] ?? 0) + 1

const pct = (n) => `${((n / cases.length) * 100).toFixed(1)}%`
console.log(`案件数 ${cases.length}${dry ? '（--dry，不写文件）' : ''}`)
console.log('重建后:', Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' | '))
console.log('未归:', counts['未归'] ?? 0, `(${pct(counts['未归'] ?? 0)})`)
console.log('来源:', Object.entries(notes).map(([k, v]) => `${k}=${v}`).join(' '))
console.log('与原标签变化:', changes.length, '条')
const sample = changes.slice(0, 5).map((c) => `${c.case_id}: ${c.from}→${c.to}`)
if (sample.length) console.log('  例:', sample.join('; '))

if (!dry) {
  writeFileSync(CASES_PATH, JSON.stringify(cases, null, 2) + '\n', 'utf-8')
  console.log('已写回', CASES_PATH)
}
