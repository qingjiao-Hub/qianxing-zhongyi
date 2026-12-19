#!/usr/bin/env node
/**
 * 组成与用法：给背诵页「方剂组成」按钮用。
 * 输出结构：
 *   { "桂枝汤": { "composition": "桂枝（三两，去皮）…", "usage": "上五味，…", "source": "伤寒论条辨", "clauses": ["12", "13", …] } }
 * clauses 来自 formulas.json 的 related_clauses（方名 → 涉及条文）。
 *
 * 用法：node scripts/build-formula-original.mjs [--dry]
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DRY = process.argv.includes('--dry')
const read = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))

const formulas = read('public/data/formulas.json')
const cTiaobian = read('public/classics/SHSRC0036-伤寒论条辨.json').map((p) => p.paragraph.trim())
const cZhujie = read('public/classics/SHSRC0055-注解伤寒论.json').map((p) => p.paragraph.trim())
const cFangge = read('public/classics/TCM-031-长沙方歌括.json')

/** 现代方名 → 各注本里的写法 */
const ALIASES = {
  桂枝加厚朴杏子汤: ['桂枝加厚朴杏仁汤'],
  葛根黄芩黄连汤: ['葛根黄连黄芩汤'],
  厚朴生姜半夏甘草人参汤: ['厚朴生姜甘草半夏人参汤'],
  桂枝去芍药加蜀漆牡蛎龙骨救逆汤: ['桂枝去芍药加蜀漆龙骨牡蛎救逆汤'],
  三物小白散: ['白散'],
  柴胡桂枝汤: ['柴胡加桂枝汤'],
  旋覆代赭汤: ['旋覆代赭石汤'],
  茵陈蒿汤: ['茵陈蒿'],
  麻子仁丸: ['麻仁丸'],
  栀子檗皮汤: ['栀子柏皮汤'],
  去桂加白术汤: ['桂枝附子去桂加白术汤', '桂枝附子去桂枝加白术汤'],
  干姜黄芩黄连人参汤: ['干姜黄连黄芩人参汤'],
  当归四逆加吴茱萸生姜汤: ['当归四逆加吴茱萸生姜汤'],
  桂枝加大黄汤: ['桂枝加大黄汤'],
  葛根加半夏汤: ['葛根加半夏汤'],
  四逆加人参汤: ['四逆加人参汤'],
  通脉四逆加猪胆汁汤: ['通脉四逆加猪胆汁汤'],
  白通加猪胆汁汤: ['白通加猪胆汁汤'],
  禹余粮丸: ['禹余粮丸'],
  烧裈散: ['烧裈散', '烧裩散'],
  猪肤汤: ['猪肤汤'],
  黄连阿胶汤: ['黄连阿胶汤'],
  炙甘草汤: ['炙甘草汤'],
  栀子檗皮汤: ['栀子柏皮汤'],
  麻黄连轺赤小豆汤: ['麻黄连轺赤小豆汤', '麻黄连翘赤小豆汤'],
}

const cleanText = (value) =>
  String(value ?? '')
    .replace(/HT|KT/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([，。；：、！？])\s*/g, '$1')
    .replace(/。+/g, '。')
    .trim()

/** 去掉注文里的校勘夹注，如（赵本有「三味」二字）（医统本作…） */
function stripCollationNotes(text) {
  let result = text
  let previous = ''
  while (result !== previous) {
    previous = result
    result = result.replace(/（[^（）]*(?:赵本|医统|成本|玉函|千金|外台|全书|脉经|正宗|准绳|柯|汪|案)[^（）]*）/g, '')
  }
  // 处理未闭合的夹注：从（开始到结尾
  const open = result.indexOf('（')
  if (open >= 0 && result.indexOf('）', open) < 0) result = result.slice(0, open)
  return result.trim()
}

const USAGE_START = /^(?:上|以上|右)\s*[一二三四五六七八九十百]*\s*(?:味|咀)|^上为末|^上如法|^煎服同前|^上.{0,4}味/
const looksLikeUsage = (text) => USAGE_START.test(text)

/** 伤寒论条辨：找到「XX方」段，提取组成与用法 */
function fromTiaobian(names) {
  for (const name of names) {
    let index = cTiaobian.findIndex(
      (p) => p.startsWith(`${name}方`) || p.startsWith(`__${name}方__`) || p.startsWith(`${name}（`),
    )
    if (index < 0) {
      index = cTiaobian.findIndex((p) => p.startsWith(name) && p.includes('方') && p.length < 200)
    }
    if (index < 0) continue
    const head = cTiaobian[index]
    let composition = ''
    const headComp = head.replace(new RegExp(`^${name}方`), '').replace(/^：/, '')
    let usage = ''
    let startIndex = -1
    for (let cursor = index + 1; cursor < Math.min(index + 4, cTiaobian.length); cursor += 1) {
      if (looksLikeUsage(cTiaobian[cursor])) {
        startIndex = cursor
        break
      }
    }
    if (startIndex >= 0) {
      // 组成可能跨段（如柴胡加龙骨牡蛎汤），把标题段到用法段之间的段落都并进来。
      const compParts = [headComp, ...cTiaobian.slice(index + 1, startIndex)]
      const compText = cleanText(compParts.join(''))
      if (/[（(].*(两|枚|升|合|斤|铢|个|把|寸|尺)/.test(compText)) {
        composition = compText
      }
      // 条辨的方后注可能跨段，但段后常接方有执注文；只取第一段，避免把注文混进「用法」。
      usage = cleanText(cTiaobian[startIndex])
    } else if (/[（(].*(两|枚|升|合|斤|铢|个|把|寸|尺)/.test(headComp)) {
      composition = cleanText(headComp)
    }
    if (!usage && /余依|依前法|依.*法|余如.*法/.test(headComp)) {
      usage = cleanText(stripCollationNotes(headComp))
    }
    if (usage) return { composition, usage, source: '伤寒论条辨' }
  }
  return null
}

/** 注解伤寒论：标题段后找「上X味」用法段 */
function fromZhujie(names) {
  for (const name of names) {
    let index = cZhujie.findIndex((p) => p.replace(/[_：:]/g, '').startsWith(`${name}方`))
    if (index < 0) {
      index = cZhujie.findIndex((p) => p.includes(`${name}方`) && /^[_：\s]*.*方/.test(p) && p.length < 120)
    }
    if (index < 0) continue
    let usage = ''
    for (let cursor = index + 1; cursor < Math.min(index + 12, cZhujie.length); cursor += 1) {
      if (looksLikeUsage(cZhujie[cursor])) {
        usage = cleanText(stripCollationNotes(cZhujie[cursor]))
        break
      }
      // 遇到下一条条文就停
      if (/^[（(]?[一二三四五六七八九十百]+[）)]/.test(cZhujie[cursor]) && !looksLikeUsage(cZhujie[cursor])) break
    }
    if (usage) return { usage, source: '注解伤寒论' }
  }
  return null
}

/** 长沙方歌括：section 名对齐，取「上X味」到「歌曰」之间 */
function fromFangge(names) {
  for (const name of names) {
    const paragraphs = cFangge.filter((p) => p.section === name).map((p) => p.paragraph)
    if (paragraphs.length === 0) continue
    const text = paragraphs.join('\n').replace(/\s+/g, ' ')
    const start = text.search(/上\s*[一二三四五六七八九十百]*\s*味|上\s*咀|上为末|上如法|煎服同前/)
    if (start < 0) {
      // 原方加味型：如「四逆汤原方加人参（一两）」
      const simple = /([\u4e00-\u9fa5]{2,10}汤)原方加([^。]{2,60})/.exec(text)
      if (simple) return { usage: `${simple[1]}原方加${simple[2]}`, source: '长沙方歌括' }
      continue
    }
    const rest = text.slice(start)
    const ends = ['歌曰', '蔚按', '张令韶', '男元犀', '修园按', '陈修园', '附录']
      .map((marker) => rest.indexOf(marker))
      .filter((i) => i > 0)
    const end = ends.length > 0 ? Math.min(...ends) : rest.length
    const usage = cleanText(rest.slice(0, end))
    if (usage.length > 15) return { usage, source: '长沙方歌括' }
  }
  return null
}

const output = {}
/** 条辨缺方或残缺的，按原文手工补齐（来源注明） */
const manual = {
  禹余粮丸: {
    composition: '',
    usage: '原方阙（《伤寒论》原文：「与禹余粮丸。阙。」）',
    source: '伤寒论原文',
  },
  蜜煎导: {
    composition: '',
    usage: '蜜七合，一味内铜器中，微火煎之，稍凝似饴状，搅之勿令焦著，欲可丸，并手捻作梃子，令头锐，大如指，长二寸许，当热时急作，冷则硬，以内谷道中，以手急按，欲大便时乃去之。',
    source: '伤寒论条辨',
  },
  烧裈散: {
    composition: '',
    usage: '上取妇人中裈近隐处，剪，烧灰，以水和服方寸匕，日三服。小便即利，阴头微肿则愈。妇人病，取男子裈当烧灰。',
    source: '伤寒论条辨',
  },
}
const missing = []
const compositionFallback = (formula) => formula.ingredients.join('、')

for (const formula of formulas) {
  const names = [formula.formula_name, ...(ALIASES[formula.formula_name] ?? [])]
  const tiaobian = fromTiaobian(names)
  const zhujie = fromZhujie(names)
  const fangge = fromFangge(names)

  // 用法优先用注解伤寒论（一段完整、无注文混入），再用条辨，最后方歌括。
  const usagePart = zhujie ?? (tiaobian?.usage ? tiaobian : null) ?? fangge ?? null
  const override = manual[formula.formula_name]
  const composition =
    tiaobian?.composition ||
    override?.composition ||
    (formula.formula_name === '禹余粮丸' ? '' : compositionFallback(formula))
  const usage = override?.usage || usagePart?.usage || ''
  const source = override?.source || usagePart?.source || (composition !== compositionFallback(formula) ? '伤寒论条辨' : '')
  if (!usage) missing.push(formula.formula_name)
  output[formula.formula_name] = {
    composition,
    usage,
    source,
    clauses: (formula.related_clauses ?? []).map(String),
  }
}

console.log('缺用法的方:', missing.length, missing.join('、') || '（无）')
const sampleNames = ['桂枝汤', '麻黄汤', '小柴胡汤', '白虎汤', '桂枝加葛根汤', '柴胡加龙骨牡蛎汤', '理中丸', '炙甘草汤', '小建中汤', '大承气汤']
for (const name of sampleNames) {
  const entry = output[name]
  if (!entry) continue
  console.log(`\n=== ${name} [${entry.source}]`)
  console.log('  组成:', entry.composition.slice(0, 120))
  console.log('  用法:', entry.usage.slice(0, 160))
}
// 统计组成是否为原文提取
const fromOrigin = Object.values(output).filter((x) => x.composition !== '').length
console.log(`\n共 ${formulas.length} 首；有用法 ${formulas.length - missing.length} 首`)

if (!DRY) {
  writeFileSync(join(ROOT, 'formula-original.json'), `${JSON.stringify(output, null, 2)}\n`, 'utf8')
  console.log('已写入 formula-original.json')
}
