/**
 * 把古籍清洗工作区产出的「扁平条文数组」转换成本应用的书库数据格式，
 * 并在导入时做最后一层去噪：剔除音注、后世注释，只留经文白文。
 *
 * 输入：data/classics-raw/{jingui,neijing,shennong}.json
 *   [{ "id": "jingui-001", "chapter": "脏腑经络先后病脉证第一", "number": "1", "original": "…" }, …]
 *
 * 输出：data/{jingui,huangdi,shennong}.json
 *   { version, source, editionNote, chapters: [{ id, title, shortTitle, items: [...] }] }
 *
 * 清洗规则：
 *   - 黄帝内经：剔除篇末「音释」块与正文中的反切/音注括注（（音某）（某某切）（上声）等），
 *               只留经文；清理后无正文的条目（纯音释条）整条丢弃。
 *   - 神农本草经：只保留《本经》白文。截断《吴普》《名医》引文与辑者「案」语，
 *               去除所有小字夹注（校勘、引书、异文），药名回填到条文开头。
 *   - 金匮要略：正文不动（含宋本原有夹注），只校验篇目。
 *
 * 用法：node scripts/import-classics.mjs [--check]
 */

import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const rawDir = resolve(root, 'data/classics-raw')

const CN_ORDINAL = /第[一二三四五六七八九十百]+$/
const JINGUI_TAIL =
  /(?:病脉证并治|病脉证治|病脉证|脉证并治|病证治|禁忌并治|并治)$/

function readRaw(name) {
  return readFile(resolve(rawDir, `${name}.json`), 'utf8').then(JSON.parse)
}

function pad(value, size) {
  return String(value).padStart(size, '0')
}

/** 校验源数据是预期的扁平结构，避免脏数据静默进入书库。 */
function assertFlat(rows, label) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(`${label}: 源数据不是非空数组`)
  }
  for (const row of rows) {
    for (const key of ['id', 'chapter', 'number', 'original']) {
      if (typeof row[key] !== 'string' || row[key].trim() === '') {
        throw new Error(`${label}: 字段 ${key} 缺失或为空（${JSON.stringify(row).slice(0, 80)}）`)
      }
    }
  }
  return rows
}

function makeItem(id, number, original) {
  return {
    id,
    number: String(number),
    original: original.trim(),
    keywords: [],
    note: '',
    translation: '',
  }
}

function groupBy(rows, key) {
  const map = new Map()
  for (const row of rows) {
    const value = row[key]
    if (!map.has(value)) map.set(value, [])
    map.get(value).push(row)
  }
  return map
}

// ------------------------------------------------------------ 通用文本处理
/** 由内向外剥掉所有全角括号夹注（含嵌套）。 */
function stripParentheticals(text) {
  let out = text
  let previous
  do {
    previous = out
    out = out.replace(/（[^（）]*）/g, '')
  } while (out !== previous)
  return out.replace(/[（）]/g, '')
}

/** 去重标点、清理断句，保证句子收尾。 */
function tidyText(text) {
  let out = text
    .replace(/\s+/g, ' ')
    .replace(/([，、；：。！？])\1+/g, '$1')
    .replace(/([。！？])[，、；：]/g, '$1')
    .replace(/^[，、；：。！？\s]+/, '')
    .trim()
  if (out && !/[。！？…]$/.test(out)) out += '。'
  return out
}

// -------------------------------------------------------------- 黄帝内经
/** 反切/音注括注：（音某）（某某切）（上声）（音喘，腓肠也）等。 */
const PHONETIC_PAREN = /（[^（）]*[切音反声][^（）]*）/g
/** 篇末音释块的起始标签，例如「经脉别论：跌仆（音赴）……」 */
const YINSHU_LABEL = /(?:^|。)([\u4e00-\u9fff]{2,10})：(?=[^。]{0,8}（[^）]*[切音])/g

/** 砍掉篇末音释块：从「篇名：词（音…）」开始，直到条目末尾。 */
function cutPhoneticAppendix(text) {
  YINSHU_LABEL.lastIndex = 0
  let match
  while ((match = YINSHU_LABEL.exec(text)) !== null) {
    const tail = text.slice(match.index)
    if ((tail.match(PHONETIC_PAREN) ?? []).length >= 2) {
      // match[0] 以句号开头时保留该句号
      return text.slice(0, match.index + (text[match.index] === '。' ? 1 : 0))
    }
  }
  return text
}

function cleanNeijing(text) {
  return tidyText(stripParentheticals(cutPhoneticAppendix(text)))
}

/** 纯音释条：整条都是「篇名：词（音某）」的音注表，没有经文，直接丢弃。 */
function isPhoneticAppendix(text, cleaned) {
  const parens = (text.match(PHONETIC_PAREN) ?? []).length
  const sentences = (cleaned.match(/。/g) ?? []).length
  return parens >= 2 && sentences <= 1
}

// ------------------------------------------------------------ 神农本草经
/** 《吴普》《名医》引文与辑者案语，均为后世注释。 */
const SHENNONG_NOTE = /《吴普|《名医|案[：:]/

function cleanShennong(text) {
  const noParens = stripParentheticals(text)
  const cut = noParens.search(SHENNONG_NOTE)
  let body = cut >= 0 ? noParens.slice(0, cut) : noParens
  // 源文里偶有未闭合的夹注（如「（《御览》引云：石流」），把残留引文一并截断
  const leftover = body.search(/《|引云|引作|旧作|一作/)
  if (leftover >= 0) body = body.slice(0, leftover)
  return tidyText(body)
}

// ---------------------------------------------------------------- 金匮要略
async function buildJingui() {
  const rows = assertFlat(await readRaw('jingui'), '金匮要略')
  const grouped = groupBy(rows, 'chapter')

  const chapters = [...grouped.entries()].map(([title, items], index) => ({
    id: `jg-${pad(index + 1, 2)}`,
    title,
    shortTitle: title.replace(CN_ORDINAL, '').replace(JINGUI_TAIL, '') || title,
    items: items.map((item) =>
      makeItem(`jg-${pad(rows.indexOf(item) + 1, 3)}`, item.number, item.original),
    ),
  }))

  assertChapterTitles(chapters, 25, '金匮要略')
  return {
    version: `jingui-25p-${rows.length}t-v2`,
    source: '《金匮要略方论》',
    editionNote:
      `二十五篇白文校录本，共 ${rows.length} 条；条文序号沿用原书分条。` +
      '原文无注，罕用字在源文本中缺失处保留空格。',
    chapters,
  }
}

// -------------------------------------------------------------- 黄帝内经
function splitNeijingChapter(chapter) {
  const [, prefix, rest] = /^(素问|灵枢)·(.+)$/.exec(chapter) ?? []
  const isSuwen = prefix === '素问'
  return {
    book: isSuwen ? 'sw' : 'ls',
    shortTitle: (rest ?? chapter).replace(/篇?第[一二三四五六七八九十百]+$/, ''),
  }
}

async function buildHuangdi() {
  const rows = assertFlat(await readRaw('neijing'), '黄帝内经')
  const before = rows.reduce((sum, row) => sum + row.original.length, 0)

  let dropped = 0
  let after = 0
  const cleaned = rows
    .map((row, index) => {
      const original = cleanNeijing(row.original)
      return {
        ...row,
        srcIndex: index,
        original,
        phoneticAppendix: isPhoneticAppendix(row.original, original),
      }
    })
    .filter((row) => {
      if (row.original.length >= 8 && !row.phoneticAppendix) {
        after += row.original.length
        return true
      }
      dropped += 1
      return false
    })

  const grouped = groupBy(cleaned, 'chapter')
  let suwenIndex = 0
  let lingshuIndex = 0
  const chapters = [...grouped.entries()].map(([title, items]) => {
    const { book, shortTitle } = splitNeijingChapter(title)
    const chapterIndex = book === 'sw' ? ++suwenIndex : ++lingshuIndex
    return {
      id: `${book}-${pad(chapterIndex, 2)}`,
      title,
      shortTitle,
      items: items.map((item) =>
        makeItem(`hd-${pad(item.srcIndex + 1, 3)}`, item.number, item.original),
      ),
    }
  })

  const suwen = chapters.filter((chapter) => chapter.id.startsWith('sw-'))
  const lingshu = chapters.filter((chapter) => chapter.id.startsWith('ls-'))
  if (suwen.length !== 81 || lingshu.length !== 81) {
    throw new Error(`黄帝内经篇数异常：素问 ${suwen.length}、灵枢 ${lingshu.length}`)
  }
  assertChapterTitles(chapters, 162, '黄帝内经', { groupOf: (chapter) => chapter.id.slice(0, 2) })

  const total = chapters.reduce((sum, chapter) => sum + chapter.items.length, 0)
  return {
    version: `huangdi-162p-${total}t-v2`,
    source: '《黄帝内经》素问 · 灵枢',
    editionNote:
      `《素问》八十一篇、《灵枢》八十一篇，共 ${chapters.length} 篇 ${total} 段；` +
      `已剔除篇末音释与反切音注（原 ${before} 字 → ${after} 字，` +
      `丢弃纯音释条 ${dropped} 条）。罕用字在源文本中缺失处保留空格。`,
    chapters,
  }
}

// ------------------------------------------------------------ 神农本草经
const SHENNONG_GRADE = ['上品', '中品', '下品']

async function buildShennong() {
  const rows = assertFlat(await readRaw('shennong'), '神农本草经')
  const before = rows.reduce((sum, row) => sum + row.original.length, 0)
  let after = 0

  const grouped = SHENNONG_GRADE.map((grade) => ({
    grade,
    items: rows.filter((row) => row.chapter.startsWith(`${grade}·`)),
  }))

  const chapters = grouped.map(({ grade, items }, index) => ({
    id: `sn-${pad(index + 1, 2)}`,
    title: grade,
    shortTitle: grade,
    items: items.map((row, itemIndex) => {
      const name = row.chapter.slice(grade.length + 1)
      const body = name === '总论' ? tidyText(row.original) : cleanShennong(row.original)
      after += body.length
      // 药名回填到条文开头：《本经》每条本就以药名为词头
      const original = name === '总论' ? body : `${name} ${body}`
      return makeItem(`sn-${pad(rows.indexOf(row) + 1, 3)}`, itemIndex + 1, original)
    }),
  }))

  assertChapterTitles(chapters, 3, '神农本草经', { requireOrdinal: false })

  const total = chapters.reduce((sum, chapter) => sum + chapter.items.length, 0)
  return {
    version: `shennong-3p-${total}t-v2`,
    source: '《神农本草经》孙星衍辑本',
    editionNote:
      `上、中、下三品共 ${total} 条（三品总论 3 条 + 药条 ${total - 3} 条），只保留《本经》白文：` +
      `已剔除《吴普》《名医》引文、辑者案语与小字夹注（原 ${before} 字 → ${after} 字）。` +
      '药名残缺者标为「佚名」。',
    chapters,
  }
}

/** 篇目自检：数量、空篇、重名、次第连续（可按素问/灵枢分组各算各的第 X 篇）。 */
function assertChapterTitles(
  chapters,
  expectedCount,
  label,
  { requireOrdinal = true, groupOf = () => 'all' } = {},
) {
  if (chapters.length !== expectedCount) {
    throw new Error(`${label}: 应为 ${expectedCount} 篇，实际 ${chapters.length} 篇`)
  }
  const seen = new Set()
  const counters = new Map()
  for (const chapter of chapters) {
    if (!chapter.title || !chapter.shortTitle) {
      throw new Error(`${label}: 存在空篇名`)
    }
    if (seen.has(chapter.title)) throw new Error(`${label}: 篇名重复 ${chapter.title}`)
    seen.add(chapter.title)
    if (chapter.items.length === 0) {
      throw new Error(`${label}: 空篇 ${chapter.title}`)
    }
    if (!requireOrdinal) continue
    const match = /第([一二三四五六七八九十百]+)$/.exec(chapter.title)
    if (!match) throw new Error(`${label}: 篇名缺少次第 ${chapter.title}`)
    const group = groupOf(chapter)
    const expected = (counters.get(group) ?? 0) + 1
    counters.set(group, expected)
    if (chineseNumeral(match[1]) !== expected) {
      throw new Error(`${label}: 篇序错位 ${chapter.title}（应为第 ${expected}）`)
    }
  }
}

const CN_DIGITS = '零一二三四五六七八九'
function chineseNumeral(text) {
  if (text === '十') return 10
  if (!text.includes('十')) return CN_DIGITS.indexOf(text)
  const [tens, ones] = text.split('十')
  const tensValue = tens ? CN_DIGITS.indexOf(tens) : 1
  const onesValue = ones ? CN_DIGITS.indexOf(ones) : 0
  return tensValue * 10 + onesValue
}

// ------------------------------------------------------------------ main
const check = process.argv.includes('--check')

async function main() {
  const books = [
    ['jingui', await buildJingui()],
    ['huangdi', await buildHuangdi()],
    ['shennong', await buildShennong()],
  ]

  let failed = false
  for (const [name, data] of books) {
    const clauses = data.chapters.flatMap((chapter) => chapter.items)
    const ids = new Set()
    for (const clause of clauses) {
      if (ids.has(clause.id)) {
        console.error(`✗ ${name}: 条文 id 重复 ${clause.id}`)
        failed = true
      }
      ids.add(clause.id)
      if (!clause.original) {
        console.error(`✗ ${name}: ${clause.id} 原文为空`)
        failed = true
      }
      if (name !== 'jingui' && /[（）]/.test(clause.original)) {
        console.error(`✗ ${name}: ${clause.id} 仍含括注 ${clause.original.slice(0, 30)}`)
        failed = true
      }
    }
    console.log(
      `  ${name}.json → ${data.chapters.length} 篇 / ${clauses.length} 条 ` +
        `（每篇 ${Math.min(...data.chapters.map((c) => c.items.length))}–` +
        `${Math.max(...data.chapters.map((c) => c.items.length))} 条）`,
    )
    if (check) continue
    await writeFile(resolve(root, 'data', `${name}.json`), `${JSON.stringify(data, null, 2)}\n`)
  }

  if (failed) process.exit(1)
  console.log(check ? '仅检查，未写入。' : '已写入 data/{jingui,huangdi,shennong}.json')
}

await main()
