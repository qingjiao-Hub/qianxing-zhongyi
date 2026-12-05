#!/usr/bin/env node
/**
 * 生成方剂作用索引：113 首方剂 + 2169 条医案中的方剂使用记录。
 * 只读取现有数据，生成 formula-claims.json，不修改原始文件。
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
    .replace(/[（(][^）)]*[）)]/g, '')
    .slice(0, 56)
}

function isUsableTarget(value) {
  const target = normalizeTarget(value)
  if (target.length < 2) return false
  if (/^(此|其|乃|以|用|故|则|而|然|但|若|一|某|患)/.test(target)) return false
  if (/(汤|丸|散|膏|丹)$/.test(target)) return false
  return true
}

const formulas = read('public/data/formulas.json')
const index = read('public/data/cases/index.json')
const caseIndex = new Map(index.cases.map((entry) => [entry.id, entry]))
const formulaEntries = new Map(
  formulas.map((formula) => [
    formula.formula_id ?? formula.formula_name,
    {
      id: formula.formula_id ?? formula.formula_name,
      name: clean(formula.formula_name),
      ingredients: (formula.ingredients ?? []).map(clean),
      claims: new Map(),
    },
  ]),
)

function addClaim(formulaId, targetValue, source) {
  const formula = formulaEntries.get(formulaId)
  const target = normalizeTarget(targetValue)
  if (!formula || !isUsableTarget(target)) return
  const key = target.replace(/[\s，。！？；：、,.!?;:]/g, '').replace(/也$/, '')
  if (!key) return
  const claim = formula.claims.get(key) ?? { target, targetType: '主治', sources: [] }
  const sourceKey = [
    source.type,
    source.book ?? '',
    source.caseId ?? '',
    source.formula ?? '',
    source.variant ?? '',
    clean(source.quote ?? '').slice(0, 40),
  ].join('|')
  if (!claim.sources.some((entry) => entry.__key === sourceKey)) {
    claim.sources.push({ ...source, __key: sourceKey })
  }
  formula.claims.set(key, claim)
}

// 方剂自身的核心症状与主治。
for (const formula of formulas) {
  const id = formula.formula_id ?? formula.formula_name
  for (const symptom of formula.key_symptoms ?? []) {
    addClaim(id, symptom, {
      type: 'formula',
      book: '伤寒论',
      author: '张仲景',
      formula: formula.formula_name,
      quote: clean((formula.key_symptoms ?? []).join('、')),
    })
  }
  for (const application of String(formula.applications ?? '').split(/[；;]/)) {
    addClaim(id, application, {
      type: 'formula',
      book: '伤寒论',
      author: '张仲景',
      formula: formula.formula_name,
      quote: clean(application),
    })
  }
}

// 医案中的方剂使用记录；“桂枝汤加减”会归到桂枝汤，并保留原方名。
const formulaNames = formulas
  .map((formula) => ({
    id: formula.formula_id ?? formula.formula_name,
    name: clean(formula.formula_name),
  }))
  .filter((entry) => entry.name)
  .sort((a, b) => b.name.length - a.name.length)

for (const file of readdirSync(join(ROOT, 'public/data/cases/shards'))) {
  if (!file.endsWith('.json')) continue
  const shard = read(`public/data/cases/shards/${file}`)
  for (const detail of shard.cases ?? []) {
    const meta = caseIndex.get(detail.id)
    if (!meta) continue
    const formulaText = clean([detail.formula, detail.formula_primary].filter(Boolean).join(' '))
    if (!formulaText) continue
    const target = clean(meta.cc || detail.pattern).split(/[、，,]/)[0]
    if (!target) continue
    for (const entry of formulaNames) {
      if (!formulaText.includes(entry.name)) continue
      addClaim(entry.id, target, {
        type: 'case',
        book: meta.book,
        author: detail.physician ?? '',
        caseId: detail.id,
        formula: entry.name,
        variant: formulaText,
        quote: clean(detail.original_text ?? detail.pattern ?? target).slice(0, 120),
      })
    }
  }
}

const output = [...formulaEntries.values()].map((formula) => ({
  id: formula.id,
  name: formula.name,
  ingredients: formula.ingredients,
  claims: [...formula.claims.values()]
    .map((claim) => ({
      target: claim.target,
      targetType: claim.targetType,
      sources: claim.sources
        .slice()
        .sort((a, b) => (a.type === 'formula' ? 0 : 1) - (b.type === 'formula' ? 0 : 1))
        .slice(0, 10)
        .map(({ __key, ...source }) => source),
    }))
    .sort((a, b) => b.sources.length - a.sources.length || a.target.localeCompare(b.target, 'zh-CN'))
    .slice(0, 60),
})).sort((a, b) => b.claims.length - a.claims.length || a.name.localeCompare(b.name, 'zh-CN'))

const totals = {
  formulas: output.length,
  formulasWithClaims: output.filter((formula) => formula.claims.length > 0).length,
  claims: output.reduce((sum, formula) => sum + formula.claims.length, 0),
  sources: output.reduce((sum, formula) => sum + formula.claims.reduce((n, claim) => n + claim.sources.length, 0), 0),
}

writeFileSync(
  join(ROOT, 'formula-claims.json'),
  `${JSON.stringify({ version: 1, generated_at: new Date().toISOString(), totals, formulas: output }, null, 2)}\n`,
)
console.log(totals)
