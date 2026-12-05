#!/usr/bin/env node
/**
 * 生成药物作用索引：神农本草经 + 本草类典籍 + 方剂 + 医案。
 *
 * 只读取现有数据，生成新的 public/data/herb-claims.json，不修改原始文件。
 * 用法：node scripts/build-herb-claims.js
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))
const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()

function normalizeTarget(value) {
  return clean(value)
    .replace(/^[：:，,；;、\s]+/, '')
    .replace(/[。！？；;].*$/, '')
    .replace(/^治/, '')
    .replace(/[（(][^）)]*[）)]/g, '')
    .slice(0, 48)
}

function isUsableTarget(value) {
  const target = normalizeTarget(value)
  if (target.length < 2) return false
  if (/^(此|其|乃|以|用|故|则|而|然|但|若|一|某|患)/.test(target)) return false
  if (/(汤|丸|散|膏|丹)$/.test(target)) return false
  return true
}

function targetKey(value) {
  return normalizeTarget(value).replace(/[\s，。！？；：、,.!?;:]/g, '').replace(/也$/, '')
}

function parseIngredients(raw) {
  return String(raw ?? '')
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/[0-9一二三四五六七八九十百半]+(两|钱|分|枚|个|片|升|合|斤|铢|尺|寸|把|茎|叶|根|颗|粒).*$/, '')
    .replace(/[、,，/／].*$/, '')
    .trim()
}

const herbsData = read('public/data/herbs.json')
const formulas = read('public/data/formulas.json')
const manifest = read('public/classics/manifest.json')
const index = read('public/data/cases/index.json')

const herbs = new Map()
for (const herb of herbsData.herbs ?? []) {
  const name = clean(herb.name)
  if (!name) continue
  herbs.set(name, {
    id: name,
    name,
    aliases: (herb.aliases ?? []).map(clean).filter(Boolean),
    original: clean(herb.original),
    claims: new Map(),
  })
}

// 方剂里的药名补进药物表（以原文已有的药名为准，不臆造药性）。
for (const formula of formulas) {
  for (const raw of formula.ingredients ?? []) {
    const name = parseIngredients(raw)
    if (name && !herbs.has(name)) {
      herbs.set(name, { id: name, name, aliases: [], original: '', claims: new Map() })
    }
  }
}

function addClaim(herbName, targetValue, source) {
  const target = normalizeTarget(targetValue)
  if (!target || target.length < 2 || !isUsableTarget(target)) return
  const herb = herbs.get(herbName)
  if (!herb) return
  const key = targetKey(target)
  if (!key) return
  const claim = herb.claims.get(key) ?? { target, targetType: '主治', sources: [] }
  const sourceKey = [
    source.type,
    source.book ?? '',
    source.author ?? '',
    source.caseId ?? '',
    source.sourceId ?? '',
    source.sectionId ?? '',
    source.formula ?? '',
    clean(source.quote ?? '').slice(0, 40),
  ].join('|')
  if (!claim.sources.some((entry) => entry.__key === sourceKey)) {
    claim.sources.push({ ...source, __key: sourceKey })
  }
  herb.claims.set(key, claim)
}

// 1. 神农本草经：主……
for (const herb of herbs.values()) {
  if (!herb.original) continue
  const match = /主([^。]{2,120})/.exec(herb.original)
  if (!match) continue
  for (const target of match[1].split(/[，,；;、]/)) {
    addClaim(herb.name, target, {
      type: 'book',
      book: '神农本草经',
      author: '佚名',
      quote: clean(`主${target}`),
    })
  }
}

// 2. 七部本草类典籍：章节或段落中带药名，且句子有“主/治/疗/用于”语义。
const HERB_BOOKS = /本草纲目|本草新编|本草问答|玉楸药解|神农本草经百种录|神农本草经读|长沙药解/
const bookEntries = manifest.books.filter((book) => HERB_BOOKS.test(book.book_name))
const classicChunks = []
for (const meta of bookEntries) {
  const files = meta.files?.length ? meta.files : [meta.file]
  for (const file of files) {
    try {
      const paragraphs = read(`public/classics/${file}`)
      classicChunks.push({ meta, paragraphs })
    } catch {
      // 单本读取失败不阻塞其他书。
    }
  }
}

const termEntries = []
for (const herb of herbs.values()) {
  for (const term of [herb.name, ...herb.aliases]) {
    if (term.length >= 2) termEntries.push({ herb, term })
  }
}
termEntries.sort((a, b) => b.term.length - a.term.length)

for (const { meta, paragraphs } of classicChunks) {
  for (const item of paragraphs) {
    const text = clean(item.paragraph)
    if (!text) continue
    const sectionTitle = clean(item.section || '正文')
    for (const { herb, term } of termEntries) {
      if (!text.includes(term)) continue
      // 章节名命中药物时更可信；否则要求药名出现在句子靠前位置。
      const sectionHit = sectionTitle.includes(term)
      const firstIndex = text.indexOf(term)
      if (!sectionHit && firstIndex > 24) continue
      const sentences = text.split(/(?<=[。！？；;])/)
      for (const sentence of sentences) {
        if (!sentence.includes(term)) continue
        if (!/(主|治|疗|用于|主治|能治|可治)/.test(sentence)) continue
        if (/(不可治|不治|未可|勿|忌|难治|不主|不可用)/.test(sentence)) continue
        if (/^(或疑|或问|曰|问曰)/.test(clean(sentence))) continue
        const cue = /(主治|主|治|疗|用于|能治|可治)/.exec(sentence)
        const target = cue ? sentence.slice(cue.index + cue[0].length) : sentence
        addClaim(herb.name, target, {
          type: 'classic',
          book: meta.book_name,
          author: clean(meta.author),
          sourceId: meta.source_id,
          sectionId: encodeURIComponent(`${clean(item.volume || '正文')}__${sectionTitle}`),
          quote: clean(sentence),
        })
      }
    }
  }
}

// 3. 方剂：组成药 → 方剂关键症状；作为“方书来源”，没有原文锚点时不生成死链。
for (const formula of formulas) {
  const formulaName = clean(formula.formula_name)
  if (!formulaName) continue
  for (const raw of formula.ingredients ?? []) {
    const herbName = parseIngredients(raw)
    if (!herbs.has(herbName)) continue
    for (const symptom of formula.key_symptoms ?? []) {
      addClaim(herbName, symptom, {
        type: 'formula',
        book: '伤寒论',
        author: '张仲景',
        formula: formulaName,
        quote: clean((formula.key_symptoms ?? []).join('、')),
      })
    }
    for (const application of String(formula.applications ?? '').split(/[；;]/)) {
      if (application.trim()) {
        addClaim(herbName, application, {
          type: 'formula',
          book: '伤寒论',
          author: '张仲景',
          formula: formulaName,
          quote: clean(application),
        })
      }
    }
  }
}

// 4. 医案：能对应到方剂的医案，按方剂组成为药提供“某医家某书”的原始来源。
const formulaNames = formulas.map((formula) => ({
  formula,
  name: clean(formula.formula_name),
  ingredients: (formula.ingredients ?? []).map(parseIngredients).filter(Boolean),
})).filter((entry) => entry.name)
const caseIndex = new Map(index.cases.map((entry) => [entry.id, entry]))
for (const file of readdirSync(join(ROOT, 'public/data/cases/shards'))) {
  if (!file.endsWith('.json')) continue
  const shard = read(`public/data/cases/shards/${file}`)
  for (const detail of shard.cases ?? []) {
    const meta = caseIndex.get(detail.id)
    if (!meta) continue
    const formulaText = `${detail.formula ?? ''} ${detail.formula_primary ?? ''}`
    const target = clean(meta.cc || detail.pattern).split(/[、，,]/)[0]
    if (!target) continue
    for (const entry of formulaNames) {
      if (!formulaText.includes(entry.name)) continue
      for (const herbName of entry.ingredients) {
        if (!herbs.has(herbName)) continue
        addClaim(herbName, target, {
          type: 'case',
          book: meta.book,
          author: detail.physician ?? '',
          caseId: detail.id,
          quote: clean(detail.original_text ?? detail.pattern ?? target).slice(0, 120),
        })
      }
    }
  }
}

// 5. 汇总并控制单味药的来源规模。
const outputHerbs = [...herbs.values()].map((herb) => {
  const sourcePriority = { book: 0, classic: 1, case: 2, formula: 3 }
  const claims = [...herb.claims.values()]
    .map((claim) => ({
      target: claim.target,
      targetType: claim.targetType,
      sources: claim.sources
        .slice()
        .sort((a, b) => (sourcePriority[a.type] ?? 9) - (sourcePriority[b.type] ?? 9))
        .slice(0, 8)
        .map(({ __key, ...source }) => source),
    }))
    .sort((a, b) => b.sources.length - a.sources.length || a.target.localeCompare(b.target, 'zh-CN'))
    .slice(0, 80)
  return {
    id: herb.id,
    name: herb.name,
    aliases: herb.aliases,
    claims,
  }
}).sort((a, b) => b.claims.length - a.claims.length || a.name.localeCompare(b.name, 'zh-CN'))

const totals = {
  herbs: outputHerbs.length,
  herbsWithClaims: outputHerbs.filter((herb) => herb.claims.length > 0).length,
  claims: outputHerbs.reduce((sum, herb) => sum + herb.claims.length, 0),
  sources: outputHerbs.reduce((sum, herb) => sum + herb.claims.reduce((n, claim) => n + claim.sources.length, 0), 0),
  classicBooks: new Set(bookEntries.map((book) => book.source_id)).size,
  cases: index.cases.length,
  formulas: formulas.length,
}

writeFileSync(
  join(ROOT, 'herb-claims.json'),
  `${JSON.stringify({ version: 1, generated_at: new Date().toISOString(), totals, herbs: outputHerbs }, null, 2)}\n`,
)
console.log(totals)
