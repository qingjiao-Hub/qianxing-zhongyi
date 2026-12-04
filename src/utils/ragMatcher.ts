export interface FormulaRecord {
  formula_id: string
  formula_name: string
  ingredients: string[]
  related_clauses: string[]
  core_pathogenesis: string
  key_symptoms: string[]
  confusable_formulas: Array<{ name: string; distinction: string }>
  applications: string
}

export interface FormulaMatch {
  formula: FormulaRecord
  score: number
  matchedSymptoms: string[]
  herbs: HerbMatch[]
}

export interface HerbEntry {
  name: string
  aliases: string[]
  original: string
  source: string
  number: string
}

export interface HerbMatch {
  requestedName: string
  herb: HerbEntry
}

export interface RagResult {
  matches: FormulaMatch[]
  formulas: FormulaRecord[]
  context: string
  matchedKeywords: string[]
}

const HERB_ALIASES: Record<string, string[]> = {
  桂枝: ['牡桂'],
  桂: ['牡桂'],
  生姜: ['干姜'],
  杏仁: ['杏核仁'],
  白术: ['术'],
  生地黄: ['干地黄'],
  干地黄: ['干地黄'],
  川芎: ['芎'],
}

export const SYMPTOM_SYNONYMS: Record<string, string> = {
  不出汗: '无汗',
  没有汗: '无汗',
  怕风: '恶风',
  畏风: '恶风',
  出汗: '汗出',
  有汗: '汗出',
  自汗: '汗出',
  盗汗: '汗出',
  发烧: '发热',
  高热: '发热',
  身热: '发热',
  怕冷: '恶寒',
  畏寒: '恶寒',
  拉肚子: '下利',
  腹泻: '下利',
  泄泻: '下利',
  痢疾: '下利',
  气喘: '喘',
  喘不上气: '喘',
  喘息: '喘',
  头疼: '头痛',
  头晕: '眩晕',
  心慌: '心悸',
  失眠: '不得眠',
  睡不着: '不得眠',
  肚子胀: '腹胀',
  腹胀满: '腹胀',
  恶心: '呕',
  想吐: '呕',
  呕吐: '呕',
  便秘: '大便不通',
  大便不通: '大便不通',
  大便硬: '大便硬',
  口渴: '渴',
  口苦: '口苦',
  小便黄: '小便黄',
  小便不利: '小便不利',
  手脚冷: '手足厥冷',
  四肢冷: '四肢厥冷',
  四肢厥逆: '四肢厥逆',
  没力气: '少气',
  咳嗽: '咳',
  心烦: '心烦',
  烦躁: '烦躁',
  腹痛: '腹痛',
  肚子痛: '腹痛',
  胸胁苦满: '胸胁苦满',
  往来寒热: '往来寒热',
}

const STOPWORDS = [
  '我',
  '你',
  '他',
  '她',
  '最近',
  '经常',
  '一直',
  '总是',
  '感觉',
  '有点',
  '有些',
  '现在',
  '就是',
  '而且',
  '还有',
  '这个',
  '那个',
  '怎么',
  '为什么',
  '请问',
  '吗',
  '呢',
  '啊',
  '了',
  '的',
]

function normalize(text: string): string {
  let value = text.toLowerCase().replace(/[，。！？、；：,.!?;:\s"'“”‘’（）()《》]/g, '')
  const synonyms = Object.entries(SYMPTOM_SYNONYMS).sort((a, b) => b[0].length - a[0].length)
  for (const [from, to] of synonyms) value = value.split(from).join(to)
  for (const word of STOPWORDS) value = value.split(word).join('')
  return value.replace(/[而而且又兼并]/g, '')
}

/** 从提问中抽取可用于方剂检索的关键词。 */
export function extractKeywords(question: string): string[] {
  const normalized = normalize(question)
  if (!normalized) return []
  const keywords = new Set<string>()
  for (const symptom of Object.values(SYMPTOM_SYNONYMS)) {
    if (symptom.length >= 2 && normalized.includes(normalize(symptom))) keywords.add(normalize(symptom))
  }
  // 保留用户输入的连续短句作为补充关键词，交给方剂字段做包含匹配。
  if (normalized.length >= 2) keywords.add(normalized)
  return [...keywords]
}

function herbBaseName(ingredient: string): string {
  return ingredient
    .replace(/[（(].*?[）)]/g, '')
    .replace(/[一二三四五六七八九十百千万零〇0-9]+(?:两|斤|铢|枚|个|升|合|分|钱|片|条|茎|把|握|尺|斗|贴|具|颗|粒|只|对|壮|寸|许|半).*$/, '')
    .replace(/(?:去皮|去节|去核|去翅足|炙|切|擘|洗|炮|生用|碎|研|炒|熬|酒洗|姜汁).*$/, '')
    .trim()
}

/** 从方剂组成中提取药物，并匹配《神农本草经》条目。 */
export function matchFormulaHerbs(formula: FormulaRecord, herbs: HerbEntry[]): HerbMatch[] {
  const matches: HerbMatch[] = []
  const seen = new Set<string>()

  for (const ingredient of formula.ingredients) {
    const requestedName = herbBaseName(ingredient)
    if (!requestedName) continue
    const aliases = [requestedName, ...(HERB_ALIASES[requestedName] ?? [])]
    const herb = herbs.find(
      (entry) =>
        aliases.includes(entry.name) || aliases.some((alias) => entry.aliases.includes(alias)),
    )
    if (!herb || seen.has(herb.name)) continue
    seen.add(herb.name)
    matches.push({ requestedName, herb })
  }

  return matches
}

function buildContext(formulas: FormulaMatch[]): string {
  if (formulas.length === 0) return ''
  return formulas
    .map(({ formula, herbs }, index) => {
      const confusions =
        formula.confusable_formulas.length > 0
          ? formula.confusable_formulas
              .map((item) => `${item.name}：${item.distinction}`)
              .join('；')
          : '无'
      const herbText =
        herbs.length > 0
          ? herbs
              .map(
                ({ requestedName, herb }) =>
                  `- ${requestedName}（${herb.source}·${herb.name}）：${herb.original}`,
              )
              .join('\n')
          : '- 本草库暂未检索到对应条目，须明确说明未检索到，不得编造原文。'
      return [
        `【方剂 ${index + 1}】${formula.formula_name}`,
        `病机：${formula.core_pathogenesis}`,
        `关键症状：${formula.key_symptoms.join('、')}`,
        `鉴别点：${confusions}`,
        `应用扩展：${formula.applications}`,
        `相关条文：${formula.related_clauses.join('、') || '未标注'}`,
        '【组成药物本草原文】',
        herbText,
      ].join('\n')
    })
    .join('\n\n')
}

/**
 * 前端轻量 RAG：不引入向量库，先以方名 + 核心症状做可解释匹配。
 * 返回结构化方剂与可直接注入 System Prompt 的 context。
 */
export function retrieveFormulaContext(
  question: string,
  formulas: FormulaRecord[],
  herbs: HerbEntry[] = [],
): RagResult {
  const normalizedQuestion = normalize(question)
  const keywords = extractKeywords(question)
  const matches: FormulaMatch[] = []

  for (const formula of formulas) {
    const normalizedName = normalize(formula.formula_name)
    let score = normalizedQuestion.includes(normalizedName) && normalizedName.length >= 2 ? 100 : 0
    const matchedSymptoms: string[] = []

    for (const symptom of formula.key_symptoms) {
      const normalizedSymptom = normalize(symptom)
      if (normalizedSymptom.length >= 2 && normalizedQuestion.includes(normalizedSymptom)) {
        matchedSymptoms.push(symptom)
        score += 3 + Math.min(4, normalizedSymptom.length)
      }
    }

    // 症状短语本身的同义词命中，例如“出汗怕风”归一为“汗出恶风”。
    if (score >= 6) {
      matches.push({
        formula,
        score,
        matchedSymptoms,
        herbs: matchFormulaHerbs(formula, herbs),
      })
    }
  }

  matches.sort(
    (a, b) =>
      b.score - a.score ||
      a.formula.formula_id.localeCompare(b.formula.formula_id, 'zh-CN'),
  )
  const selected = matches.slice(0, 3)
  const selectedFormulas = selected.map((item) => item.formula)

  return {
    matches: selected,
    formulas: selectedFormulas,
    context: buildContext(selected),
    matchedKeywords: [...new Set(selected.flatMap((item) => item.matchedSymptoms).concat(keywords))],
  }
}

let formulaCache: Promise<FormulaRecord[]> | null = null
let herbCache: Promise<HerbEntry[]> | null = null

/** 运行时懒加载方剂表；不进入主 JS 包。 */
export async function loadFormulas(): Promise<FormulaRecord[]> {
  if (!formulaCache) {
    formulaCache = fetch(`${import.meta.env.BASE_URL}data/formulas.json`).then(async (response) => {
      if (!response.ok) throw new Error(`方剂库加载失败（${response.status}）`)
      return (await response.json()) as FormulaRecord[]
    })
  }
  return formulaCache
}

/** 运行时懒加载本草索引；不进入主 JS 包。 */
export async function loadHerbs(): Promise<HerbEntry[]> {
  if (!herbCache) {
    herbCache = fetch(`${import.meta.env.BASE_URL}data/herbs.json`).then(async (response) => {
      if (!response.ok) throw new Error(`本草库加载失败（${response.status}）`)
      const data = (await response.json()) as { herbs: HerbEntry[] }
      return data.herbs
    })
  }
  return herbCache
}
