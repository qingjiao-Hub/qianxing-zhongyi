#!/usr/bin/env node
/**
 * 将数据线补采的 extra CSV 合并进现有药物/方剂索引。
 * 保留现有内容，只追加来源；不改 public/data。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))
const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()

function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          quoted = false
        }
      } else {
        field += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (char !== '\r') {
      field += char
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  const [header, ...body] = rows.filter((entry) => entry.some((value) => value.trim()))
  return body.map((entry) =>
    Object.fromEntries(header.map((key, index) => [key.replace(/^\uFEFF/, ''), entry[index] ?? ''])),
  )
}

function targetKey(value) {
  return clean(value).replace(/[\s，。！？；：、,.!?;:]/g, '').replace(/也$/, '')
}

const manifest = readJson('public/classics/manifest.json')
const bookMap = new Map(manifest.books.map((book) => [book.book_name, book]))
const caseIndex = new Map(
  readJson('public/data/cases/index.json').cases.map((entry) => [entry.id, entry]),
)

function sourceFromRow(row, herbName) {
  const caseId = clean(row.case_id)
  if (caseId) {
    return {
      type: 'case',
      book: clean(row.book),
      author: clean(row.author),
      caseId,
      formula: clean(row.formula_name),
      variant: clean(row.variant_text),
      quote: clean(row.quote),
    }
  }
  const meta = bookMap.get(clean(row.book))
  return {
    type: meta ? 'classic' : 'book',
    book: clean(row.book),
    author: clean(row.author),
    sourceId: meta?.source_id,
    sectionId: meta
      ? encodeURIComponent(`${clean(row.volume || '正文')}__${clean(row.section || '正文')}`)
      : undefined,
    formula: herbName ? undefined : clean(row.formula_name),
    variant: herbName ? undefined : clean(row.variant_text),
    quote: clean(row.quote),
  }
}

function addSource(claimMap, targetValue, source) {
  const target = clean(targetValue).slice(0, 160)
  if (!target) return
  const key = targetKey(target)
  if (!key) return
  const claim = claimMap.get(key) ?? { target, targetType: '主治', sources: [] }
  const sourceKey = [
    source.type,
    source.book ?? '',
    source.author ?? '',
    source.caseId ?? '',
    source.sourceId ?? '',
    source.sectionId ?? '',
    source.formula ?? '',
    source.variant ?? '',
    clean(source.quote ?? '').slice(0, 70),
  ].join('|')
  if (!claim.sources.some((entry) => entry.__key === sourceKey)) {
    claim.sources.push({ ...source, __key: sourceKey })
  }
  claimMap.set(key, claim)
}

// 药物补采：只追加来源，不改原有主治文本。
const herbData = readJson('herb-claims.json')
const herbMap = new Map(herbData.herbs.map((herb) => [herb.name, herb]))
for (const row of parseCsv(readFileSync(join(ROOT, 'herb_claims_extra.csv'), 'utf8'))) {
  const herbName = clean(row.herb_name)
  if (!herbName) continue
  let herb = herbMap.get(herbName)
  if (!herb) {
    herb = { id: herbName, name: herbName, aliases: [], claims: [] }
    herbData.herbs.push(herb)
    herbMap.set(herbName, herb)
  }
  const target = clean(row.claim_text || row.quote)
  const source = sourceFromRow(row, herbName)
  const claims = new Map(herb.claims.map((claim) => [targetKey(claim.target), claim]))
  addSource(claims, target, source)
  herb.claims = [...claims.values()].map((claim) => ({
    ...claim,
    sources: claim.sources
      .slice()
      .sort((a, b) => (a.type === 'formula' ? 1 : 0) - (b.type === 'formula' ? 1 : 0))
      .slice(0, 120),
  }))
}
herbData.herbs.sort((a, b) => b.claims.length - a.claims.length || a.name.localeCompare(b.name, 'zh-CN'))
herbData.generated_at = new Date().toISOString()
herbData.totals = {
  ...herbData.totals,
  herbs: herbData.herbs.length,
  herbsWithClaims: herbData.herbs.filter((herb) => herb.claims.length > 0).length,
  claims: herbData.herbs.reduce((sum, herb) => sum + herb.claims.length, 0),
  sources: herbData.herbs.reduce((sum, herb) => sum + herb.claims.reduce((n, claim) => n + claim.sources.length, 0), 0),
}
writeFileSync(join(ROOT, 'herb-claims.json'), `${JSON.stringify(herbData, null, 2)}\n`)

// 方剂补采：优先把精确方名归入 113 首，精确名不存在时用 base_formula，再不行才新建。
const formulaData = readJson('formula-claims.json')
const formulaById = new Map(formulaData.formulas.map((formula) => [formula.id, formula]))
const formulaByName = new Map(formulaData.formulas.map((formula) => [formula.name, formula]))
for (const row of parseCsv(readFileSync(join(ROOT, 'formula_claims_extra.csv'), 'utf8'))) {
  const exact = clean(row.formula_name)
  const normalized = exact.replace(/^(用|以|更以|朝用|拟进|如|与|服|遂用|仍用|先用|后用|投|进)/, '').trim()
  const base = clean(row.base_formula)
  const known =
    formulaByName.get(exact) ??
    formulaByName.get(normalized) ??
    formulaByName.get(base)
  const rowIngredients = clean(row.ingredients)
    ? clean(row.ingredients).split(/\s+/).filter(Boolean)
    : []
  // 已有方名但组成缺失时，用补采行的组成补齐；不覆盖已有组成。
  if (known && known.ingredients.length === 0 && rowIngredients.length > 0) {
    known.ingredients = rowIngredients
  }
  // 新方只接收明确的加减/合方/自拟；纯“存疑”且原本不存在的不铺进列表。
  if (!known && clean(row.relation_type) === '存疑') continue
  const name = known?.name ?? normalized ?? exact ?? base
  if (!name) continue
  let formula = known ?? formulaById.get(name)
  if (!formula) {
    formula = {
      id: name,
      name,
      ingredients: rowIngredients,
      claims: [],
    }
    formulaData.formulas.push(formula)
    formulaById.set(name, formula)
    formulaByName.set(name, formula)
  }
  const target =
    clean(row.case_id) && caseIndex.get(clean(row.case_id))
      ? clean(caseIndex.get(clean(row.case_id)).cc || '').split(/[、，,]/)[0]
      : clean(row.target_text || row.quote)
  const source = sourceFromRow(row, '')
  const claims = new Map(formula.claims.map((claim) => [targetKey(claim.target), claim]))
  addSource(claims, target, source)
  formula.claims = [...claims.values()].map((claim) => ({
    ...claim,
    sources: claim.sources
      .slice()
      .sort((a, b) => (a.type === 'formula' ? 0 : 1) - (b.type === 'formula' ? 0 : 1))
      .slice(0, 120),
  }))
}
formulaData.formulas.sort((a, b) => b.claims.length - a.claims.length || a.name.localeCompare(b.name, 'zh-CN'))
formulaData.generated_at = new Date().toISOString()
formulaData.totals = {
  ...formulaData.totals,
  formulas: formulaData.formulas.length,
  formulasWithClaims: formulaData.formulas.filter((formula) => formula.claims.length > 0).length,
  claims: formulaData.formulas.reduce((sum, formula) => sum + formula.claims.length, 0),
  sources: formulaData.formulas.reduce((sum, formula) => sum + formula.claims.reduce((n, claim) => n + claim.sources.length, 0), 0),
}
writeFileSync(join(ROOT, 'formula-claims.json'), `${JSON.stringify(formulaData, null, 2)}\n`)

console.log({ herb: herbData.totals, formula: formulaData.totals })
