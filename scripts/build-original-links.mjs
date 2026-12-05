#!/usr/bin/env node
/**
 * 生成「原典定位索引」：把四部原典（黄帝内经、伤寒论、金匮要略、神农本草经）
 * 与现有的药物、方剂、背诵库打通。
 *
 * 输入：
 *   public/classics/ORIGINAL-*.json   四部原典白文（典籍库正文）
 *   public/data/formulas.json         方剂（含 related_clauses 条文号）
 *   public/data/herbs.json            药物（含本草经 original 原文）
 *   data/huangdi.json                 背诵库内经篇目
 *   herb-claims.json / formula-claims.json  用于校验药名、方名覆盖
 *
 * 输出：
 *   src/config/original-links.json
 *
 * 只读取现有数据，不修改原始文件。用法：node scripts/build-original-links.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()
const squeeze = (value) => clean(value).replace(/\s/g, '')
const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const BOOKS = {
  shanghan: {
    id: 'ORIGINAL-SHANGHAN',
    file: 'public/classics/ORIGINAL-SHANGHAN-伤寒论.json',
    name: '伤寒论',
    author: '张仲景',
    library: 'shanghan',
    sectionVolume: '正文',
  },
  jingui: {
    id: 'ORIGINAL-JINGUI',
    file: 'public/classics/ORIGINAL-JINGUI-金匮要略.json',
    name: '金匮要略',
    author: '张仲景',
    library: 'jingui',
    sectionVolume: '正文',
  },
  shennong: {
    id: 'ORIGINAL-SHENNONG',
    file: 'public/classics/ORIGINAL-SHENNONG-神农本草经.json',
    name: '神农本草经',
    author: '佚名',
    library: 'shennong',
    sectionVolume: '正文',
  },
  huangdi: {
    id: 'ORIGINAL-HUANGDI',
    file: 'public/classics/ORIGINAL-HUANGDI-黄帝内经.json',
    name: '黄帝内经',
    author: '佚名',
    library: 'huangdi',
    sectionVolume: '',
  },
}

/** 古书异名/简写/异体字，用来兜住方名对不上的少数情况。 */
const FORMULA_ALIASES = {
  麻黄附子细辛汤: ['麻黄细辛附子汤'],
  枳实栀子豉汤: ['枳实栀子汤'],
  栀子檗皮汤: ['栀子蘗皮汤'],
  柴胡加芒硝汤: ['柴胡加芒消汤'],
  芒硝: ['芒消'],
  大黄黄连泻心汤: ['大黄黄连泻心汤'],
  桂枝加芍药汤: ['桂枝加芍药汤'],
}

const corpora = {}
for (const [key, book] of Object.entries(BOOKS)) {
  const paragraphs = read(book.file)
  corpora[key] = { book, paragraphs }
}

const shanghanParagraphs = corpora.shanghan.paragraphs
const jinguiParagraphs = corpora.jingui.paragraphs
const shennongParagraphs = corpora.shennong.paragraphs
const huangdiParagraphs = corpora.huangdi.paragraphs

const formulas = read('public/data/formulas.json')
const herbs = read('public/data/herbs.json').herbs ?? []
const huangdiLibrary = read('data/huangdi.json')
const herbClaims = read('herb-claims.json')
const formulaClaims = read('formula-claims.json')
const herbSynonyms = read('src/config/herb-synonyms.json')

/** 药名合并表：与 App 侧 src/lib/herbMerge.ts 使用同一份配置。 */
const CANONICAL_HERB = new Map()
const HERB_ALIASES_BY_CANONICAL = new Map()
const DROPPED_HERBS = new Set()
for (const group of herbSynonyms.groups ?? []) {
  const name = clean(group.name)
  if (!name) continue
  CANONICAL_HERB.set(name, name)
  const display = []
  for (const alias of group.aliases ?? []) {
    const value = clean(alias)
    if (!value) continue
    CANONICAL_HERB.set(value, name)
    display.push(value)
  }
  for (const alias of group.merge ?? []) {
    const value = clean(alias)
    if (value) CANONICAL_HERB.set(value, name)
  }
  if (display.length > 0) HERB_ALIASES_BY_CANONICAL.set(name, display)
}
for (const entry of herbSynonyms.drop ?? []) {
  const name = clean(entry.name)
  if (name) DROPPED_HERBS.add(name)
}
const canonicalHerbName = (name) => CANONICAL_HERB.get(clean(name)) ?? clean(name)

const paragraphText = (entry) => squeeze(entry?.paragraph)

function anchorForParagraph(paragraphs, index) {
  const entry = paragraphs[index]
  if (!entry) return null
  return { s: clean(entry.section) || '正文', p: index }
}

/** 段落序号 → 该段在本篇内的序号（页面里的 ?p= 用的是篇内序号）。 */
function sectionStarts(paragraphs) {
  const starts = new Map()
  paragraphs.forEach((entry, index) => {
    const section = clean(entry.section) || '正文'
    if (!starts.has(section)) starts.set(section, index)
  })
  return starts
}

const startsByBook = {
  shanghan: sectionStarts(shanghanParagraphs),
  jingui: sectionStarts(jinguiParagraphs),
  shennong: sectionStarts(shennongParagraphs),
}

function relativeAnchor(bookKey, anchor) {
  if (!anchor) return null
  const start = startsByBook[bookKey].get(anchor.s) ?? 0
  return { ...anchor, p: anchor.p - start }
}

/**
 * 在正文里给方名找条文。伤寒论优先用 formulas.json 的 related_clauses（权威条文号），
 * 金匮要略没有条文号，退回正文匹配；两种情况都优先「方名主之 / 宜方名」的句子。
 */
function scoreFormulaParagraph(text, name) {
  const pattern = escapeRegExp(name)
  let score = 0
  if (new RegExp(`${pattern}(主之|与之)`).test(text)) score += 60
  if (new RegExp(`宜${pattern}`).test(text)) score += 45
  if (new RegExp(`与${pattern}`).test(text)) score += 30
  if (new RegExp(`属${pattern}`).test(text)) score += 20
  if (text.includes(name)) score += 10
  if (/^[^，。]{0,12}(主之)/.test(text) && text.indexOf(name) <= 12) score += 5
  return score
}

/**
 * 古书里「白虎加桂枝汤」「柴胡桂枝汤」都含有「桂枝汤」，
 * 只有独立成方的地方（句首、标点后、宜/与/服/主等提示字后）才算本方出现。
 */
const PRE_DELIMITER = /[，。；：、！？（）「」『』【】《》\s,.;:!?]/
const PRE_CUE = /[宜与服以用主属作有及和进先更后可当两各]/

function isStandaloneOccurrence(text, index) {
  if (index <= 0) return true
  const previous = text[index - 1]
  return PRE_DELIMITER.test(previous) || PRE_CUE.test(previous)
}

function occurrencesOf(text, name) {
  const result = []
  let from = 0
  while (from <= text.length - name.length) {
    const at = text.indexOf(name, from)
    if (at < 0) break
    result.push(at)
    from = at + 1
  }
  return result
}

function maskNestedNames(text, name) {
  let masked = text
  for (const at of occurrencesOf(text, name)) {
    if (isStandaloneOccurrence(text, at)) continue
    masked = `${masked.slice(0, at)}${'○'.repeat(name.length)}${masked.slice(at + name.length)}`
  }
  return masked
}

function collectFormulaCandidates(paragraphs, name) {
  const names = [name, ...(FORMULA_ALIASES[name] ?? [])]
  const found = new Map()
  for (const candidate of names) {
    paragraphs.forEach((entry, index) => {
      const text = paragraphText(entry)
      if (!text.includes(candidate)) return
      const masked = maskNestedNames(text, candidate)
      if (!masked.includes(candidate)) return
      const score = scoreFormulaParagraph(masked, candidate)
      const current = found.get(index)
      if (!current || current.score < score) {
        found.set(index, {
          index,
          section: clean(entry.section) || '正文',
          score,
          keyword: candidate,
          weights: candidate === name ? 1 : 0,
        })
      }
    })
  }
  return [...found.values()].sort(
    (a, b) => b.weights - a.weights || b.score - a.score || a.index - b.index,
  )
}

const symptomTokens = (formula) => {
  const tokens = []
  for (const symptom of formula.key_symptoms ?? []) {
    const text = clean(symptom)
    if (text.length >= 2) tokens.push(text)
  }
  return tokens
}

function bestFormulaAnchor(paragraphs, formula, preferredNumbers = []) {
  const name = clean(formula.formula_name)
  if (!name) return null
  const candidates = collectFormulaCandidates(paragraphs, name)
  if (candidates.length === 0) return null
  const tokens = symptomTokens(formula)
  const preferred = new Set(preferredNumbers.map((value) => Number(value)))
  let best = null
  for (const candidate of candidates) {
    const text = paragraphText(paragraphs[candidate.index])
    let score = candidate.score
    if (preferred.has(candidate.index + 1)) score += 25
    for (const token of tokens) {
      if (text.includes(token)) score += 3
    }
    if (!best || score > best.score) best = { ...candidate, score }
  }
  if (!best) return null
  const entry = { s: best.section, p: best.index }
  // 异体字/异名命中时，页内高亮要用原文里的写法。
  if (best.keyword !== name) entry.k = best.keyword
  return entry
}

const shanghan = {}
const jingui = {}
const shanghanMiss = []
const jinguiMiss = []

for (const formula of formulas) {
  const name = clean(formula.formula_name)
  if (!name) continue
  const clauses = (formula.related_clauses ?? []).map((value) => Number(value)).filter(Boolean)
  const anchor = bestFormulaAnchor(shanghanParagraphs, formula, clauses)
  if (anchor) {
    // 宋本 398 条与正文段落一一对应，段落序号 +1 即条号。
    anchor.n = String(anchor.p + 1)
    shanghan[name] = relativeAnchor('shanghan', anchor)
  } else {
    shanghanMiss.push(name)
  }
  const jgAnchor = bestFormulaAnchor(jinguiParagraphs, formula)
  if (jgAnchor) jingui[name] = relativeAnchor('jingui', jgAnchor)
  else jinguiMiss.push(name)
}

const shennong = {}
const shennongMiss = []
const shennongByText = new Map()
shennongParagraphs.forEach((entry, index) => {
  shennongByText.set(paragraphText(entry), index)
})

function scoreHerbParagraph(text, name, entry) {
  let score = 0
  if (text.startsWith(name)) score += 50
  const at = text.indexOf(name)
  if (at >= 0) score += Math.max(0, 20 - Math.min(at, 20))
  if (/主/.test(text.slice(0, 80))) score += 5
  if (clean(entry.volume) && clean(entry.section)) score += 1
  return score
}

/** 本草经药条定位：先按原文全等（最可靠），再按药名出现在段首/段中打分。 */
function bestHerbAnchor(herb) {
  if (herb?.original) {
    const index = shennongByText.get(squeeze(herb.original))
    if (typeof index === 'number') return anchorForParagraph(shennongParagraphs, index)
  }
  const name = clean(herb?.name)
  if (!name) return null
  let best = null
  shennongParagraphs.forEach((entry, index) => {
    const text = paragraphText(entry)
    if (!text.includes(name)) return
    const score = scoreHerbParagraph(text, name, entry)
    if (!best || score > best.score) best = { score, index }
  })
  return best ? anchorForParagraph(shennongParagraphs, best.index) : null
}

const herbBookByName = new Map(herbs.map((herb) => [clean(herb.name), herb]))

// 1. 本草经自身的药条：药名 → 条文。
for (const herb of herbs) {
  const anchor = relativeAnchor('shennong', bestHerbAnchor(herb))
  if (anchor) shennong[clean(herb.name)] = anchor
}

// 2. 药物作用里的药名：本名没有药条时，用异名/本草经原名/配置表兜一层；
//    仍然没有就记为未定位（不臆造药条）。
for (const herb of herbClaims.herbs ?? []) {
  const rawName = clean(herb.name)
  if (!rawName || DROPPED_HERBS.has(rawName)) continue
  const name = canonicalHerbName(rawName)
  if (shennong[name]) continue
  const alias = (herb.aliases ?? []).map(clean).find((entry) => entry && shennong[entry])
  if (alias) {
    shennong[name] = { ...shennong[alias], k: alias }
    continue
  }
  const configured = (HERB_ALIASES_BY_CANONICAL.get(name) ?? []).find((entry) => shennong[entry])
  if (configured) {
    shennong[name] = { ...shennong[configured], k: configured }
    continue
  }
  const anchor = relativeAnchor('shennong', bestHerbAnchor(herbBookByName.get(name) ?? { name }))
  if (anchor) shennong[name] = anchor
  else shennongMiss.push(name)
}

// 3. 索引统一用正名：古籍写法（浓朴、卮子…）并入正名，避免同一味药两个入口。
for (const [name, anchor] of Object.entries(shennong)) {
  const canonical = canonicalHerbName(name)
  if (canonical === name) continue
  if (!shennong[canonical]) {
    shennong[canonical] = { ...anchor, k: anchor.k && anchor.k !== name ? anchor.k : name }
  }
  delete shennong[name]
}

/** 内经篇 → 背诵库条文，用于从典籍库跳回背诵库。 */
const huangdi = {}
for (const chapter of huangdiLibrary.chapters ?? []) {
  const title = clean(chapter.title)
  const first = chapter.items?.[0]?.id
  if (!title || !first) continue
  const [volume, section] = title.split('·')
  for (const entry of huangdiParagraphs) {
    if (squeeze(entry.section) !== squeeze(section ?? '')) continue
    if (volume && squeeze(entry.volume) !== squeeze(volume)) continue
    huangdi[`${clean(entry.volume)}__${clean(entry.section)}`] = first
    break
  }
}

const coveredFormulas = Object.keys(shanghan).length
const coveredJingui = Object.keys(jingui).length
const coveredHerbs = Object.keys(shennong).length

// 真正要看的指标：药物作用里每一条「神农本草经」来源是否都能落到药条。
let shennongRows = 0
let shennongRowHits = 0
const shennongRowMiss = new Map()
for (const herb of herbClaims.herbs ?? []) {
  for (const claim of herb.claims ?? []) {
    for (const source of claim.sources ?? []) {
      if (source.book !== '神农本草经') continue
      shennongRows += 1
      const key = canonicalHerbName(herb.name)
      if (shennong[key]) shennongRowHits += 1
      else shennongRowMiss.set(key, (shennongRowMiss.get(key) ?? 0) + 1)
    }
  }
}

const shanghanRows = { total: 0, hits: 0 }
const shanghanRowMiss = new Map()
for (const entry of [...(herbClaims.herbs ?? []), ...(formulaClaims.formulas ?? [])]) {
  for (const claim of entry.claims ?? []) {
    for (const source of claim.sources ?? []) {
      if (source.book !== '伤寒论' || !source.formula) continue
      shanghanRows.total += 1
      if (shanghan[clean(source.formula)]) shanghanRows.hits += 1
      else shanghanRowMiss.set(clean(source.formula), (shanghanRowMiss.get(clean(source.formula)) ?? 0) + 1)
    }
  }
}

const output = {
  version: 1,
  generated_at: new Date().toISOString(),
  books: Object.fromEntries(
    Object.entries(corpora).map(([key, { book, paragraphs }]) => [
      book.id,
      {
        key,
        name: book.name,
        author: book.author,
        library: book.library,
        volume: clean(paragraphs[0]?.volume) || '正文',
        paragraphs: paragraphs.length,
        sections: new Set(paragraphs.map((entry) => clean(entry.section))).size,
      },
    ]),
  ),
  totals: {
    formulas: formulas.length,
    shanghanFormulas: coveredFormulas,
    jinguiFormulas: coveredJingui,
    herbs: coveredHerbs,
  },
  shanghan,
  jingui,
  shennong,
  huangdi,
}

writeFileSync(
  join(ROOT, 'src/config/original-links.json'),
  `${JSON.stringify(output, null, 2)}\n`,
  'utf8',
)

console.log('原典定位索引已生成：src/config/original-links.json')
console.log(`  伤寒论方剂：${coveredFormulas}/${formulas.length} 首（未定位 ${shanghanMiss.length}）`)
if (shanghanMiss.length > 0) console.log(`    ${shanghanMiss.join('、')}`)
console.log(`  伤寒论来源行：${shanghanRows.hits}/${shanghanRows.total}`)
if (shanghanRowMiss.size > 0) console.log(`    未覆盖：${[...shanghanRowMiss.keys()].join('、')}`)
console.log(`  金匮要略方剂：${coveredJingui}/${formulas.length} 首`)
console.log(`  神农本草经药条：${coveredHerbs} 味（索引）`)
console.log(`  神农本草经来源行：${shennongRowHits}/${shennongRows}`)
if (shennongRowMiss.size > 0) console.log(`    未覆盖：${[...shennongRowMiss.keys()].slice(0, 20).join('、')}`)
console.log(`  黄帝内经篇目：${Object.keys(huangdi).length}`)
