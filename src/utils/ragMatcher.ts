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
}

export interface RagResult {
  matches: FormulaMatch[]
  formulas: FormulaRecord[]
  context: string
  matchedKeywords: string[]
}

const SYMPTOM_SYNONYMS: Record<string, string> = {
  不出汗: '无汗',
  没有汗: '无汗',
  怕风: '恶风',
  畏风: '恶风',
  出汗: '汗出',
  有汗: '汗出',
  自汗: '汗出',
  发烧: '发热',
  高热: '发热',
  身热: '发热',
  怕冷: '恶寒',
  畏寒: '恶寒',
  拉肚子: '下利',
  腹泻: '下利',
  泄泻: '下利',
  气喘: '喘',
  喘息: '喘',
  头疼: '头痛',
  大便不通: '大便不通',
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

function buildContext(formulas: FormulaRecord[]): string {
  if (formulas.length === 0) return ''
  return formulas
    .map((formula, index) => {
      const confusions =
        formula.confusable_formulas.length > 0
          ? formula.confusable_formulas
              .map((item) => `${item.name}：${item.distinction}`)
              .join('；')
          : '无'
      return [
        `【方剂 ${index + 1}】${formula.formula_name}`,
        `病机：${formula.core_pathogenesis}`,
        `关键症状：${formula.key_symptoms.join('、')}`,
        `鉴别点：${confusions}`,
        `应用扩展：${formula.applications}`,
        `相关条文：${formula.related_clauses.join('、') || '未标注'}`,
      ].join('\n')
    })
    .join('\n\n')
}

/**
 * 前端轻量 RAG：不引入向量库，先以方名 + 核心症状做可解释匹配。
 * 返回结构化方剂与可直接注入 System Prompt 的 context。
 */
export function retrieveFormulaContext(question: string, formulas: FormulaRecord[]): RagResult {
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
      matches.push({ formula, score, matchedSymptoms })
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
    context: buildContext(selectedFormulas),
    matchedKeywords: [...new Set(selected.flatMap((item) => item.matchedSymptoms).concat(keywords))],
  }
}

let formulaCache: Promise<FormulaRecord[]> | null = null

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
