#!/usr/bin/env node
/**
 * 生成《伤寒论》关键词挖空：只做方名、关键症状、动作词三类。
 *
 * 规则（2026-12-19 用户确认）：
 * - 只处理《伤寒论》398 条。
 * - 挖：方名（含加减方）、关键症状、动作词（发汗/下之/温针/灸/刺…）。
 * - 不挖：六经病名与病名（太阳病、阳明病、伤寒、中风、温病…）、药名、剂量、虚词。
 * - 每条 3–4 个空，最多 4 个；所有条文都生成两套不同的挖空（可切换）。
 *
 * 用法：
 *   node scripts/build-cloze-keywords.mjs          写入 cloze-keywords.json
 *   node scripts/build-cloze-keywords.mjs --dry    只打印样例，不写文件
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DRY = process.argv.includes('--dry')
const read = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))

const data = read('data/shanghan.json')
const items = data.chapters.flatMap((chapter) => chapter.items)
const formulas = read('public/data/formulas.json')
const formulaClaims = read('formula-claims.json')

// ---------- 词表 ----------

/** 病名/证名单字与词组，任何情况下都不挖。 */
const EXCLUDED = [
  '太阳病', '阳明病', '少阳病', '太阴病', '少阴病', '厥阴病',
  '太阳', '阳明', '少阳', '太阴', '少阴', '厥阴',
  '伤寒', '中风', '温病', '风温', '湿温', '霍乱', '阴阳易', '劳复',
]

/** 方名：来自方剂库、补充来源、以及底本异体字写法。 */
const FORMULA_ALIASES = {
  栀子檗皮汤: ['栀子蘗皮汤'],
  柴胡加芒硝汤: ['柴胡加芒消汤'],
  枳实栀子豉汤: ['枳实栀子汤'],
}
const formulaNames = new Map()
const FORMULA_PREFIX =
  /^(不可更与|不可与|可与|宜服|先宜服|先宜|先与|先与小|更与|更作|更服|更饮|却与|后以|凡服|凡用|因与|复与|当以|当服|救表宜|救里宜|攻痞宜|攻表宜|少少与|少与|与|以|服|宜|可|作|为|用|进|先|更|复|却|后|凡|得|当|攻|救|少|微|和|下|煮|取|属)/
const cleanFormulaName = (name) => {
  let value = String(name ?? '').trim()
  let changed = true
  while (changed) {
    changed = false
    const match = value.match(FORMULA_PREFIX)
    if (match && value.length - match[0].length >= 2) {
      value = value.slice(match[0].length)
      changed = true
    }
  }
  return value
}
const addFormula = (name) => {
  const value = cleanFormulaName(name)
  if (!/^[\u4e00-\u9fa5]{1,14}(?:汤|丸|散|膏|丹|饮)$/.test(value)) return
  formulaNames.set(value, true)
}
for (const formula of formulas) addFormula(formula.formula_name)
for (const formula of formulaClaims.formulas ?? []) {
  addFormula(formula.name)
  for (const claim of formula.claims ?? []) {
    for (const source of claim.sources ?? []) {
      addFormula(source.formula)
      addFormula(source.variant)
    }
  }
}
for (const [name, aliases] of Object.entries(FORMULA_ALIASES)) {
  addFormula(name)
  for (const alias of aliases) addFormula(alias)
}
const sortedFormulaNames = [...formulaNames.keys()].sort((a, b) => b.length - a.length)

/** 关键症状：方剂库里的关键症状 + 伤寒论常见症状补充。 */
const extraSymptoms = [
  '发热', '恶寒', '恶风', '微恶寒', '寒热', '潮热', '往来寒热', '寒热往来',
  '无汗', '汗出', '大汗出', '自汗', '盗汗', '微汗', '不汗出',
  '头项强痛', '头痛', '头眩', '眩晕', '眩冒', '身痛', '身疼', '身体痛', '身重',
  '腰痛', '骨节疼痛', '骨节疼', '项背强几几', '项背强', '项强', '拘急', '筋惕肉瞤', '瘛疭',
  '口渴', '口苦', '口干', '咽干', '咽痛', '喉痹', '目眩', '目赤', '鼻衄', '耳聋', '耳鸣',
  '胸满', '胸胁苦满', '胸痛', '胁痛', '心下痞', '心下悸', '心下逆满', '心下满', '心下痛',
  '腹满', '腹痛', '腹胀满', '少腹满', '少腹急结', '小腹满', '小腹急',
  '不大便', '大便难', '便秘', '下利', '下利清谷', '腹泻', '自利', '大便反溏',
  '便脓血', '里急后重', '小便不利', '小便难', '小便数', '小便清', '小便黄', '小便赤', '遗尿',
  '呕吐', '干呕', '呕逆', '呕不止', '吐逆', '食不下', '不能食', '欲呕', '嗳气', '噫气', '呃逆',
  '短气', '喘', '咳嗽', '咳喘', '气喘', '心烦', '烦躁', '躁烦', '不得眠', '失眠',
  '但欲寐', '谵语', '发狂', '如狂', '喜忘', '发黄', '身黄', '黄疸', '水肿',
  '厥', '手足厥冷', '四逆', '手足逆冷', '手足温', '手足心热',
  '脉浮', '脉沉', '脉迟', '脉数', '脉紧', '脉缓', '脉微', '脉弱', '脉细', '脉弦', '脉滑',
  '脉涩', '脉促', '脉结代', '脉洪大', '脉浮紧', '脉浮缓', '脉沉迟', '脉沉紧', '脉微细',
  '脉微欲绝', '脉阴阳俱紧', '脉静', '身热', '灼热', '身灼热', '微热', '烦热', '大热',
  '不恶寒', '不渴', '不呕', '欲饮水', '消渴', '消谷善饥', '气上冲', '气上冲胸', '脐下悸',
  '奔豚', '恍惚', '大渴', '大汗出', '蓄血', '结胸', '脏结', '痞', '下重', '咽中干',
  '脚挛急', '四肢微急', '难以屈伸', '面有热色', '身痒', '如疟状', '目瞑', '目不了了',
  '睛不和', '不了了', '日中不了了', '直视', '循衣摸床', '惕而不安', '微喘', '但头汗出',
  '头汗出', '手足漐漐汗出', '手足温而渴', '下重', '便血', '尿血', '吐血', '衄血',
  // 补漏：短条与特殊表述
  '欲得衣', '不欲近衣', '身大寒', '热在皮肤', '寒在骨髓', '寒在皮肤', '热在骨髓',
  '胃家实', '脉大', '脉小', '阳微阴涩', '脉阳微阴浮', '烦疼', '息高', '口燥', '欲漱水',
  '不欲咽', '必衄', '胁下素有痞', '痛引少腹', '阴筋', '时一止复来', '动而中止',
  '不能自还', '因而复动', '旧微溏', '微溏', '呕多', '寒多热少', '阳气退', '欲愈', '欲已',
  '表解', '不了', '证不见', '欲吐', '难治', '脉若静', '脉来动而中止',
  '身目为黄', '身必黄', '胃气生热', '吐后', '腹胀满', '脉浮大', '脉弱', '脉细沉数',
  '恶寒而踡', '时自烦', '欲去衣被', '手足不逆冷', '反发热', '可治', '不治', '不死',
  '手足尽热', '热在膀胱', '身踡而利', '口中和', '背恶寒', '当灸之', '可刺', '急温之',
  '先厥后发热', '见厥复利', '复厥', '不厥', '手足尽热', '内有久寒', '腹中痛', '自利',
  '转气下趣少腹', '欲自利', '寸脉反浮数', '尺中自涩', '必清脓血', '日十余行', '脉反实',
  '更烦', '心下濡', '为虚烦', '痈脓', '不可治呕', '脓尽', '哕', '胃中寒冷', '哕而腹满',
  '视其前后', '利之即愈', '呕吐而利', '小烦', '不胜谷气', '微烦', '日暮微烦', '损谷则愈',
  '身目为黄', '寒湿在里', '瘀热在里',
  // 常见描述
  '鼻鸣', '汗自出', '啬啬恶寒', '淅淅恶风', '翕翕发热', '阳浮而阴弱', '热自发',
  '脉阴阳俱浮', '多眠睡', '鼻息必鼾', '语言难出', '失溲', '发黄色', '如惊痫',
  '恶风', '恶寒', '发热', '干呕', '郁郁微烦', '但头汗出', '头汗出', '手足濈然汗出',
  '身必发黄', '两目悉黄', '一身悉黄', '谷疸', '女劳疸', '酒疸', '黑疸',
  // 补漏：只有单个候选词的短条
  '喘家', '吐脓血', '微寒', '咽喉干燥', '不可发汗', '胃中冷', '吐蛔', '复发汗',
  '不得汗', '必躁', '清血', '小便利', '饮水多', '小便少', '里急', '自罢', '无所复传',
  '二日自止', '阳明居中', '微汗出', '濈然微汗出', '能食', '多汗', '如虫行皮中状', '久虚',
  '汗出少', '自和', '汗出多', '太过', '阳脉实', '发其汗', '亡津液', '大便因硬',
  '两耳无所闻', '胸中满而烦', '不可吐下', '悸而惊', '脉浮大', '但欲眠睡', '目合则汗',
  '上关上', '能食而不呕', '不受邪', '自便利', '胃气弱', '易动', '呕吐而利', '吐利',
  '大病差后', '差后', '衄', '芤', '哕', '死', '三日', '六七日', '脉阴阳俱紧',
  '反烦', '不解', '必惊',
]
/** 只在条文实在凑不出两个候选词时兜底使用（目前只有第 180 条）。 */
const fallbackTerms = ['之为病']
// 允许挖的单字（只在上面列出的词表里没有更长的写法时才会用到）
const singleCharTerms = ['衄', '厥', '痞', '死', '芤', '哕', '刺', '灸']
const symptomSet = new Set()
for (const formula of formulas) {
  for (const symptom of formula.key_symptoms ?? []) {
    const value = String(symptom ?? '').trim()
    if (value.length >= 2) symptomSet.add(value)
  }
}
for (const symptom of extraSymptoms) symptomSet.add(symptom)
for (const excluded of EXCLUDED) symptomSet.delete(excluded)

/** 动作词：治法、操作、服药动作。 */
const actionWords = [
  '发汗', '汗之', '下之', '攻下', '泻下', '润下', '温下', '吐下', '吐之', '催吐',
  '温针', '烧针', '火针', '刺', '灸', '火熏', '火劫', '被火', '熨', '熏', '洗',
  '顿服', '温服', '分服', '分温再服', '分温三服', '啜热稀粥', '覆取微汗', '取微汗',
  '利小便', '和胃气', '和之', '和胃', '调胃', '和解', '清热', '泻热', '温中', '温里',
  '健脾', '补中', '益气', '养血', '生津', '滋阴', '回阳', '救逆', '解表', '解肌',
  '发表', '攻表', '解外', '汗解', '自愈', '不传', '更服', '更与',
  // 时间/转归类短语，用来覆盖「欲解时」「从X至Y上」这种条文
  '欲解时', '从巳至未上', '从申至戌上', '从寅至辰上', '从亥至丑上', '从子至寅上', '从丑至卯上',
  '不可攻', '攻之', '不可与', '与服',
]
for (const excluded of EXCLUDED) {
  const index = actionWords.indexOf(excluded)
  if (index >= 0) actionWords.splice(index, 1)
}

// ---------- 候选匹配 ----------

/** 返回 [start,end) 的所有匹配（同一词可多次出现）。 */
function occurrences(text, word) {
  const result = []
  let from = 0
  while (from <= text.length - word.length) {
    const at = text.indexOf(word, from)
    if (at < 0) break
    result.push(at)
    from = at + 1
  }
  return result
}

function overlaps(a, b) {
  return a.start < b.end && b.start < a.end
}

const CATEGORY_RANK = { formula: 0, symptom: 1, action: 2 }

function candidatesFor(text) {
  const candidates = []
  const seen = new Set()

  const push = (word, category, priority) => {
    if (!word) return
    if (word.length < 2 && !singleCharTerms.includes(word)) return
    if (EXCLUDED.includes(word)) return
    for (const at of occurrences(text, word)) {
      const start = at
      const end = at + word.length
      const key = `${start}|${end}|${word}`
      if (seen.has(key)) continue
      seen.add(key)
      candidates.push({ word, category, priority, start, end, rank: CATEGORY_RANK[category] })
    }
  }

  for (const name of sortedFormulaNames) {
    if (!text.includes(name)) continue
    push(name, 'formula', sortedFormulaNames.length - name.length)
  }
  ;[...symptomSet].forEach((symptom, index) => push(symptom, 'symptom', index))
  actionWords.forEach((action, index) => push(action, 'action', index))

  // 去掉被更长方名包含的短方名（例如「葛根黄芩黄连汤」里的「黄连汤」）。
  const formulaRanges = candidates.filter((item) => item.category === 'formula')
  const kept = candidates.filter((item) => {
    if (item.category === 'formula') {
      return !formulaRanges.some(
        (other) =>
          other !== item &&
          other.start <= item.start &&
          other.end >= item.end &&
          other.end - other.start > item.end - item.start,
      )
    }
    // 症状/动作词落在方名内部时也不挖（避免把方名拆开）。
    return !formulaRanges.some((formula) => item.start >= formula.start && item.end <= formula.end)
  })

  kept.sort((a, b) => a.rank - b.rank || a.priority - b.priority || a.start - b.start)
  const distinctWords = new Set(kept.map((item) => item.word))
  if (distinctWords.size < 2) {
    fallbackTerms.forEach((word, index) => {
      if (word.length < 2 && !singleCharTerms.includes(word)) return
      for (const at of occurrences(text, word)) {
        const start = at
        const end = at + word.length
        const key = `${start}|${end}|${word}`
        if (seen.has(key)) continue
        seen.add(key)
        kept.push({ word, category: 'action', priority: 10_000 + index, start, end, rank: 3 })
      }
    })
    kept.sort((a, b) => a.rank - b.rank || a.priority - b.priority || a.start - b.start)
  }
  return kept
}

/** 贪心选一组互不重叠的关键词，最多 4 个。 */
function pickSet(candidates, usedWords, usedRanges, max = 4) {
  const picked = []
  for (const candidate of candidates) {
    if (picked.length >= max) break
    if (usedWords.has(candidate.word)) continue
    if (usedRanges.some((range) => overlaps(range, candidate))) continue
    picked.push(candidate)
    usedWords.add(candidate.word)
    usedRanges.push({ start: candidate.start, end: candidate.end })
  }
  return picked.sort((a, b) => a.start - b.start)
}

function buildSets(text) {
  const candidates = candidatesFor(text)
  // 一套：方名优先，再症状，再动作词，最多 4 个空。
  const usedWords = new Set()
  const setA = pickSet(candidates, usedWords, [], 4)
  const wordsA = setA.map((item) => item.word)

  // 二套：优先挑第一套没挖过、且不落在第一套空格位置上的词，保证两套考点不同。
  const remaining = candidates.filter((candidate) => !wordsA.includes(candidate.word))
  const freeB = remaining.filter(
    (candidate) => !setA.some((picked) => overlaps(picked, candidate)),
  )
  const setB = pickSet(freeB, new Set(), [], 4)
  let wordsB = setB.map((item) => item.word)

  // 第一套的空里还套着别的候选（如「汗出」里套着「微汗出」）时，用这些词做第二套。
  if (wordsB.length < 2) {
    const looseB = pickSet(remaining, new Set(), [], 4).map((item) => item.word)
    if (looseB.length > wordsB.length) wordsB = looseB
  }

  // 候选词实在太少（一个新词都没有）时，用第一套去掉第一个词作为第二套。
  if (wordsB.length === 0 || wordsB.join('|') === wordsA.join('|')) {
    const fallback = wordsA.slice(1)
    if (fallback.length > 0) wordsB = fallback
  }
  wordsB.sort((a, b) => text.indexOf(a) - text.indexOf(b))

  return [wordsA, wordsB]
}

// ---------- 校验 ----------

const problems = []
function validate(item, sets) {
  for (const set of sets) {
    if (set.length > 4) throw new Error(`第 ${item.number} 条关键词超过 4 个：${set.join('、')}`)
    for (const word of set) {
      if (!item.original.includes(word)) {
        throw new Error(`第 ${item.number} 条关键词不在原文中：${word}`)
      }
      if (EXCLUDED.includes(word)) {
        throw new Error(`第 ${item.number} 条挖到了病名：${word}`)
      }
    }
  }
  if (sets.length === 2 && sets[0].join('|') === sets[1].join('|')) {
    problems.push(`第 ${item.number} 条两套挖空相同：${sets[0].join('、') || '（空）'} | ${item.original}`)
  }
}

// ---------- 主流程 ----------

let twoSets = 0
let totalBlanksA = 0
let totalBlanksB = 0
const output = {}
const samples = []
for (const item of items) {
  const sets = buildSets(item.original)
  validate(item, sets)
  output[item.id] = sets
  if (sets.length === 2) twoSets += 1
  totalBlanksA += sets[0].length
  totalBlanksB += sets[1]?.length ?? 0
  if (samples.length < 12 || ['1', '2', '3', '21', '31', '34', '96', '261'].includes(item.number)) {
    samples.push(
      `第${item.number}条：${item.original.slice(0, 46)}${item.original.length > 46 ? '…' : ''}\n    套1[${sets[0].join('、')}] 套2[${(sets[1] ?? []).join('、')}]`,
    )
  }
}

console.log(samples.join('\n'))
console.log(`\n共 ${items.length} 条；两套 ${twoSets} 条；套1 平均 ${(totalBlanksA / items.length).toFixed(2)} 空，套2 平均 ${(totalBlanksB / items.length).toFixed(2)} 空`)
if (problems.length > 0) {
  console.log(`\n需要处理的条文 ${problems.length} 条：`)
  for (const problem of problems) console.log('  ' + problem)
}

if (!DRY) {
  writeFileSync(join(ROOT, 'cloze-keywords.json'), `${JSON.stringify(output, null, 2)}\n`, 'utf8')
  console.log('已写入 cloze-keywords.json')
}
