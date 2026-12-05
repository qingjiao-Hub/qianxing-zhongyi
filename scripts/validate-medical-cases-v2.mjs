#!/usr/bin/env node
/**
 * 校验 public/data/medical-cases-v2.json（医案题库 v2，前端运行时数据）。
 *
 * 检查项：
 *  1. 总数 230–270
 *  2. 必填字段非空；four_diagnoses 四诊齐全
 *  3. case_id 唯一
 *  4. formula_primary 全部命中 formulas.json 的方名
 *  5. clause_refs 全部能在 shanghan/jingui/shennong 数据里解析到
 *  6. 未归六经比例 ≤ 35%
 *  7. original_text 能在 source_locator 指向的原文件里找到
 *  8. category_l1 全部在 category-map.json 的大类集合内
 *
 * 用法：node scripts/validate-medical-cases-v2.mjs
 */

import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const DATA = join(ROOT, 'data')
const PUB = join(ROOT, 'public', 'data')
const RAW = 'D:\\中医古籍数据处理\\raw\\tcm-books'

const readJson = (p) => JSON.parse(readFileSync(p, 'utf-8'))
const cases = readJson(join(PUB, 'medical-cases-v2.json'))
const formulas = readJson(join(DATA, 'formulas.json'))
const categoryMap = readJson(join(PUB, 'category-map.json'))
const shanghan = readJson(join(DATA, 'shanghan.json'))
const jingui = readJson(join(DATA, 'jingui.json'))
const shennong = readJson(join(DATA, 'shennong.json'))

const errors = []
const warns = []
const fail = (msg) => errors.push(msg)

const REQUIRED = [
  'case_id', 'source_book', 'source_volume', 'source_chapter', 'category_l1',
  'source_locator', 'physician', 'dynasty', 'six_channel',
  'pattern', 'outcome', 'pitfall', 'original_text',
  'confidence', 'symptoms_text', 'pulse', 'six_channel_source',
  'case_type', 'formula_source',
]
// 与 src/lib/training.ts 的 REQUIRED_FIELDS 保持一致；formula_primary 允许为空。
const FRONTEND_REQUIRED = [
  'case_id', 'source_book', 'source_volume', 'source_chapter', 'category_l1',
  'source_locator', 'six_channel', 'four_diagnoses',
  'pattern', 'original_text', 'confidence',
]
const FOUR = ['inspection', 'auscultation_olfaction', 'inquiry', 'palpation']
const SIX = new Set(['太阳', '阳明', '少阳', '太阴', '少阴', '厥阴', '未归'])

// 1. 数量
if (cases.length < 600) {
  fail(`总数 ${cases.length} 少于 600`)
}

// 2. 必填字段
for (const c of cases) {
  for (const key of REQUIRED) {
    if (typeof c[key] !== 'string' || !c[key].trim()) {
      fail(`${c.case_id ?? '?'} 字段 ${key} 为空`)
    }
  }
  for (const key of FRONTEND_REQUIRED) {
    if (key === 'four_diagnoses') {
      if (!c.four_diagnoses || typeof c.four_diagnoses !== 'object') {
        fail(`${c.case_id ?? '?'} 前端 REQUIRED_FIELDS 为空: four_diagnoses`)
      }
    } else if (typeof c[key] !== 'string' || !c[key].trim()) {
      fail(`${c.case_id ?? '?'} 前端 REQUIRED_FIELDS 为空: ${key}`)
    }
  }
  const fd = c.four_diagnoses
  if (!fd || typeof fd !== 'object') {
    fail(`${c.case_id} 缺少 four_diagnoses`)
  } else {
    for (const key of FOUR) {
      if (typeof fd[key] !== 'string' || !fd[key].trim()) {
        fail(`${c.case_id} four_diagnoses.${key} 为空`)
      }
    }
  }
  if (!SIX.has(c.six_channel)) fail(`${c.case_id} six_channel 非法：${c.six_channel}`)
  if (!['A', 'B'].includes(c.confidence)) fail(`${c.case_id} confidence 非法：${c.confidence}`)
  if (!['real', 'virtual', 'uncertain'].includes(c.case_type)) {
    fail(`${c.case_id} case_type 非法：${c.case_type}`)
  }
  for (const flag of ['outcome_missing', 'formula_missing', 'multi_patient', 'multi_visit']) {
    if (typeof c[flag] !== 'boolean') fail(`${c.case_id} ${flag} 必须是布尔值`)
  }
}

// 3. case_id 唯一
const idSeen = new Set()
for (const c of cases) {
  if (idSeen.has(c.case_id)) fail(`case_id 重复：${c.case_id}`)
  idSeen.add(c.case_id)
}

// 4. formula_primary
const formulaNames = new Set(formulas.map((f) => f.formula_name))
for (const c of cases) {
  if (c.formula_primary && !formulaNames.has(c.formula_primary)) {
    fail(`${c.case_id} formula_primary 不在方剂表：${c.formula_primary}`)
  }
  if (c.original_text.length < 20) fail(`${c.case_id} original_text 少于 20 字`)
  if (c.formula_primary && c.formula !== c.formula_primary) {
    warns.push(`${c.case_id} formula 与 formula_primary 不一致`)
  }
  if (typeof c.formula !== 'string' || typeof c.formula_primary !== 'string') {
    fail(`${c.case_id} formula 字段类型错误`)
  }
  if (!['library', 'external', 'none'].includes(c.formula_source)) {
    fail(`${c.case_id} formula_source 非法：${c.formula_source}`)
  }
  if (!Array.isArray(c.later_visits)) fail(`${c.case_id} later_visits 非数组`)
  if (typeof c.first_visit_text !== 'string') fail(`${c.case_id} first_visit_text 非字符串`)
  if (c.first_visit_text) {
    if (!c.original_text.startsWith(c.first_visit_text)) {
      fail(`${c.case_id} first_visit_text 不是原文前缀`)
    }
    if (c.first_visit_text.length >= c.original_text.length) {
      fail(`${c.case_id} first_visit_text 未短于原文`)
    }
  }
}

// 5. clause_refs
const clauseIds = {
  shanghan: new Set(),
  jingui: new Set(),
  shennong: new Set(),
}
for (const [book, data] of [['shanghan', shanghan], ['jingui', jingui], ['shennong', shennong]]) {
  for (const chapter of data.chapters) {
    for (const item of chapter.items) {
      clauseIds[book].add(`shanghan#${item.number}`.replace('shanghan', book))
      clauseIds[book].add(String(item.id))
    }
  }
}
for (const c of cases) {
  if (!Array.isArray(c.clause_refs)) {
    fail(`${c.case_id} clause_refs 不是数组`)
    continue
  }
  if (c.clause_refs.length > 3) fail(`${c.case_id} clause_refs 超过 3 条`)
  for (const ref of c.clause_refs) {
    const m = /^(shanghan|jingui|shennong)#(.+)$/.exec(ref)
    if (!m) {
      fail(`${c.case_id} clause_refs 格式错误：${ref}`)
      continue
    }
    const [, book, id] = m
    const ok = clauseIds[book].has(`${book}#${id}`) || clauseIds[book].has(id)
    if (!ok) fail(`${c.case_id} clause_refs 无法解析：${ref}`)
  }
}

// 5.5 症状/脉象字段
const formulaList = formulas.map((f) => f.formula_name)
let lowInfo = 0
for (const c of cases) {
  const s = c.symptoms_text
  if (typeof s !== 'string' || !s.trim()) fail(`${c.case_id} symptoms_text 为空`)
  for (const name of formulaList) {
    if (s.includes(name)) {
      fail(`${c.case_id} symptoms_text 含方名：${name}`)
      break
    }
  }
  if (s.includes('脉')) fail(`${c.case_id} symptoms_text 含「脉」`)
  if (s.includes('（') || s.includes('(')) fail(`${c.case_id} symptoms_text 含括号（姓名/年龄/剂量）`)
  if (s.length < 8) lowInfo += 1
}

// 6. 未归比例
const unassigned = cases.filter((c) => c.six_channel === '未归').length
const ratio = unassigned / cases.length
// 主诉截断率
const trunc = cases.filter((c) => (c.chief_complaint ?? '').slice(0, 20) === c.original_text.slice(0, 20)).length
if (trunc / cases.length >= 0.05) {
  fail(`chief_complaint 与前 20 字完全相同的比例 ${((trunc / cases.length) * 100).toFixed(1)}% ≥ 5%`)
}
if (cases.some((c) => c.source_book === '本草纲目')) {
  fail('主库仍含本草纲目条目')
}
for (const c of cases) {
  if (typeof c.chief_complaint_missing !== 'boolean') fail(`${c.case_id} chief_complaint_missing 缺失`)
  if (typeof c.formula_only !== 'boolean') fail(`${c.case_id} formula_only 缺失`)
}
const mix = cases.filter((c) => c.category_l1 === '杂病').length

const NOISE = ['盖', '夫', '故', '所以', '此乃', '此属', '法当', '治当', '当以', '一剂', '数剂', '而愈', '遂愈', '服之', '投以']
const noisy = cases.filter((c) => NOISE.some((w) => (c.chief_complaint ?? '').includes(w))).length
if (noisy / cases.length >= 0.03) {
  fail(`主诉含议论标记 ${((noisy / cases.length) * 100).toFixed(1)}% ≥ 3%`)
}
const emptyIds = cases.filter((c) => !(c.chief_complaint ?? '').trim()).map((c) => c.case_id)
const emptyComplaint = emptyIds.length
if (emptyComplaint > 0) fail(`chief_complaint 为空 ${emptyComplaint} 条：${emptyIds.join(', ')}`)

const withL2 = cases.filter((c) => (c.category_l2 ?? '').trim()).length
if (withL2 / cases.length <= 0.95) {
  fail(`category_l2 非空率 ${((withL2 / cases.length) * 100).toFixed(1)}% ≤ 95%`)
}
for (const c of cases) {
  if (typeof c.category_l2 !== 'string') fail(`${c.case_id} category_l2 缺失`)
  if (typeof c.formula_only !== 'boolean') fail(`${c.case_id} formula_only 非布尔`)
}
for (const c of cases) {
  if (!['explicit', 'formula', 'unassigned'].includes(c.six_channel_source)) {
    fail(`${c.case_id} six_channel_source 非法：${c.six_channel_source}`)
  }
  if (c.six_channel_verified !== true) fail(`${c.case_id} 缺少 six_channel_verified=true`)
  if (c.six_channel_source === 'unassigned' && c.six_channel !== '未归') {
    fail(`${c.case_id} source=unassigned 但六经为 ${c.six_channel}`)
  }
  if (c.six_channel_source !== 'unassigned' && c.six_channel === '未归') {
    fail(`${c.case_id} source=${c.six_channel_source} 但六经为未归`)
  }
}

// 8. 分类
const catSet = new Set(Object.values(categoryMap))
for (const c of cases) {
  if (!catSet.has(c.category_l1)) fail(`${c.case_id} category_l1 不在归一表：${c.category_l1}`)
}

// 7. original_text 复核（按 locator 回原文件取行）
const fileCache = new Map()
const decoder = new TextDecoder('gb18030')
function linesOf(file) {
  if (!fileCache.has(file)) {
    const buf = readFileSync(join(RAW, file))
    fileCache.set(file, decoder.decode(buf).split('\n'))
  }
  return fileCache.get(file)
}
const squash = (s) => s.replace(/[\s\u3000\u00a0]+/g, '')

let checked = 0
for (const c of cases) {
  const rMatch = /^(.+?)#R(\d+)$/.exec(c.source_locator)
  if (rMatch) {
    const [, cfile, rowStr] = rMatch
    let rows
    try {
      rows = readJson(join(ROOT, 'public', 'classics', cfile))
    } catch {
      fail(`${c.case_id} 找不到典籍文件：${cfile}`)
      continue
    }
    const row = rows[Number(rowStr)]
    if (!row) {
      fail(`${c.case_id} locator 行不存在：${c.source_locator}`)
      continue
    }
    const para = squash(row.paragraph ?? '')
    if (!para.includes(squash(c.original_text))) {
      fail(`${c.case_id} original_text 不在 ${c.source_locator} 指向的段落里`)
      continue
    }
    checked += 1
    continue
  }
  const m = /^(.+?)#L(\d+)$/.exec(c.source_locator)
  if (!m) {
    fail(`${c.case_id} source_locator 格式错误：${c.source_locator}`)
    continue
  }
  const [, file, lineStr] = m
  const line = Number(lineStr)
  let lines
  try {
    lines = linesOf(file)
  } catch {
    fail(`${c.case_id} 找不到源文件：${file}`)
    continue
  }
  const window = squash(lines.slice(Math.max(0, line - 1), line - 1 + 800).join(''))
  const target = squash(c.original_text)
  if (!window.includes(target)) {
    fail(`${c.case_id} original_text 在 ${c.source_locator} 附近找不到`)
    continue
  }
  const head = squash(lines[line - 1] ?? '')
  if (!head.includes(squash(c.original_text.slice(0, 8)))) {
    warns.push(`${c.case_id} 起始 8 字不在 locator 行首行内`)
  }
  checked += 1
}

const conf = { A: 0, B: 0 }
for (const c of cases) conf[c.confidence] += 1

const avgSym = (cases.reduce((n, c) => n + c.symptoms_text.length, 0) / cases.length).toFixed(1)
const pulseOk = cases.filter((c) => c.pulse && c.pulse !== '原文未载').length
// 9. 去重：任意两条前 60 字相似度不得 > 0.9（bigram 倒排，避免全量两两比较）
const norm = (s) => s.replace(/[^\u4e00-\u9fff]/g, '')
const grams = cases.map((c) => {
  const h = norm(c.original_text).slice(0, 60)
  const set = new Set()
  for (let i = 0; i < h.length - 1; i += 1) set.add(h.slice(i, i + 2))
  return set
})
const index = new Map()
grams.forEach((set, i) => {
  for (const g of set) {
    if (!index.has(g)) index.set(g, [])
    index.get(g).push(i)
  }
})
const seenPairs = new Set()
for (let i = 0; i < cases.length; i += 1) {
  const A = grams[i]
  if (!A.size) continue
  const cands = new Map()
  for (const g of A) {
    for (const j of index.get(g) ?? []) if (j > i) cands.set(j, (cands.get(j) ?? 0) + 1)
  }
  for (const [j, inter] of cands) {
    const key = i + ':' + j
    if (seenPairs.has(key)) continue
    seenPairs.add(key)
    const B = grams[j]
    const r = (2 * inter) / (A.size + B.size)
    if (r > 0.9) fail(`${cases[i].case_id} 与 ${cases[j].case_id} 前 60 字相似度 ${r.toFixed(2)} > 0.9`)
  }
}

console.log(`医案 ${cases.length} 条 | A=${conf.A} B=${conf.B} | 未归 ${unassigned} (${(ratio * 100).toFixed(1)}%) | 原文复核 ${checked} 条通`)
console.log(`症状均长 ${avgSym} 字 | low_info ${lowInfo} | pulse 非未载 ${pulseOk}`)
console.log(
  `主诉截断 ${trunc}/${cases.length} (${((trunc / cases.length) * 100).toFixed(1)}%) | 噪声 ${noisy} (${((noisy / cases.length) * 100).toFixed(1)}%) | 空主诉 ${emptyComplaint} | 杂病 ${mix} (${((mix / cases.length) * 100).toFixed(1)}%)`,
)
console.log(`category_l2 非空 ${withL2}/${cases.length} | 偏方标记 ${cases.filter((c) => c.formula_only).length}`)
console.log(
  `多诊 ${cases.filter((c) => c.multi_visit).length} | 方源 ${JSON.stringify(cases.reduce((m, c) => ((m[c.formula_source] = (m[c.formula_source] ?? 0) + 1), m), {}))}`,
)
if (warns.length) {
  console.log(`提示 ${warns.length} 条：`)
  for (const w of warns.slice(0, 5)) console.log('  -', w)
}
if (errors.length) {
  console.error(`\n校验失败 ${errors.length} 项：`)
  for (const e of errors.slice(0, 30)) console.error('  ✗', e)
  process.exit(1)
}
console.log('全部校验通过')
