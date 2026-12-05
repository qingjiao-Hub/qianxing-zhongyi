import { beforeEach, describe, expect, it } from 'vitest'
import {
  buildCrossTable,
  buildFormulaLexicon,
  citedOriginalSymptom,
  filterTrainingCases,
  loadTrainingData,
  normalizeFallbackCases,
  normalizeV2Cases,
  resetTrainingDataCache,
  stepOneView,
  validateAnswers,
  visibleCases,
  type TrainingCase,
} from './training'
import { resetCaseDataCache } from './caseData'
import formulasJson from '../../public/data/formulas.json'
import casesJson from '../../public/data/medical-cases-v2.json'

function makeCase(overrides: Partial<TrainingCase> = {}): TrainingCase {
  return {
    case_id: 'case-1',
    source_book: '临证指南医案',
    source_volume: '卷一',
    source_chapter: '中风',
    category_l1: '中风',
    source_locator: 'x#1',
    six_channel: '太阳',
    chief_complaint: '头痛，发热，汗出',
    four_diagnoses: {
      inspection: '面赤',
      auscultation_olfaction: '语声低微',
      inquiry: '恶风',
      palpation: '脉浮缓',
    },
    pattern: '营卫不和',
    formula: '桂枝汤',
    formula_primary: '桂枝汤',
    original_text: '太阳中风，头痛发热汗出恶风。',
    clause_refs: ['shanghan#12'],
    confidence: 'A',
    symptoms_text: '发热汗出恶风，脉浮缓',
    pulse: '脉浮缓',
    low_info: false,
    ...overrides,
  }
}

function rawCase(overrides: Record<string, unknown> = {}) {
  return { ...makeCase(), ...overrides }
}

beforeEach(() => {
  resetTrainingDataCache()
  resetCaseDataCache()
})

describe('训练题库与筛选', () => {
  it('v2 缺任一字段直接报错，不用默认值', () => {
    const raw = rawCase({ source_locator: undefined })
    expect(() => normalizeV2Cases([raw])).toThrow(/source_locator/)
  })

  it('无主方的医案允许 formula/formula_primary 为空', () => {
    const { cases } = normalizeV2Cases([
      rawCase({ case_id: 'no-formula', formula: '', formula_primary: '' }),
    ])
    expect(cases).toHaveLength(1)
    expect(cases[0].formula_primary).toBe('')
    expect(cases[0].formula).toBe('')
  })

  it('正式 v2 题库可以完整解析，不再因空方整体回退', () => {
    const { cases } = normalizeV2Cases(casesJson)
    expect(cases.length).toBe(casesJson.length)
    expect(cases.length).toBeGreaterThan(700)
    expect(cases.some((item) => item.formula_primary === '')).toBe(true)
  })

  it('单条坏数据只跳过，不中断整批', () => {
    const input = Array.from({ length: 100 }, (_, index) =>
      rawCase({ case_id: `bulk-${index}` }),
    )
    for (const index of [7, 42, 88]) {
      input[index] = { ...input[index], chief_complaint: '' }
    }
    const result = normalizeV2Cases(input)
    expect(result.cases).toHaveLength(97)
    expect(result.skipped).toHaveLength(3)
    expect(result.skipped.map((item) => item.caseId)).toEqual(['bulk-7', 'bulk-42', 'bulk-88'])
    expect(result.skipped[0].reason).toContain('chief_complaint')
  })

  it('全部合格时 skipped 为空', () => {
    const input = Array.from({ length: 100 }, (_, index) =>
      rawCase({ case_id: `ok-${index}` }),
    )
    const result = normalizeV2Cases(input)
    expect(result.cases).toHaveLength(100)
    expect(result.skipped).toEqual([])
  })

  it('0 条合格时才抛错', () => {
    const input = Array.from({ length: 3 }, (_, index) =>
      rawCase({ case_id: `bad-${index}`, chief_complaint: '' }),
    )
    expect(() => normalizeV2Cases(input)).toThrow(/没有可用记录/)
  })

  it('classic-cases 降级映射保留旧字段', () => {
    const cases = normalizeFallbackCases(
      [
        {
          case_id: 'old-1',
          source_book: '名医类案',
          source_chapter: '伤寒',
          six_channel: '太阳',
          chief_complaint: '发热恶风',
          four_diagnoses: {
            inspection: '',
            auscultation_olfaction: '',
            inquiry: '发热',
            palpation: '',
          },
          pattern: '营卫不和',
          formula: '桂枝汤',
          outcome: '愈',
          source_excerpt: '原文',
        },
      ],
      { 伤寒: '伤寒' },
    )
    expect(cases[0].case_id).toBe('old-1')
    expect(cases[0].category_l1).toBe('伤寒')
    expect(cases[0].clause_refs).toEqual([])
    expect(cases[0].formula_primary).toBe('桂枝汤')
  })

  it('index.json 存在时只加载轻量索引，不请求分片', async () => {
    const calls: string[] = []
    const fetcher = (async (url: string) => {
      calls.push(url)
      if (url.includes('cases/index.json')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            version: 1,
            totals: { cases: 1, shards: 1 },
            cases: [
              {
                id: 'case-1',
                cc: '头痛',
                book: '书',
                vol: '卷一',
                chap: '章',
                cat: '伤寒',
                chan: '太阳',
                conf: 'A',
                trainable: true,
                class: 'single',
                shard: 's001',
              },
            ],
          }),
        }
      }
      if (url.includes('category-map')) return { ok: true, status: 200, json: async () => ({}) }
      return { ok: true, status: 200, json: async () => [] }
    }) as unknown as typeof fetch
    const result = await loadTrainingData(fetcher)
    expect(result.source).toBe('index')
    expect(result.cases[0]).toMatchObject({ case_id: 'case-1', shard: 's001', original_text: '' })
    expect(calls.some((url) => url.includes('/shards/'))).toBe(false)
  })

  it('index.json 缺失时回退 medical-cases-v2.json', async () => {
    const fetcher = (async (url: string) => {
      if (url.includes('cases/index.json')) return { ok: false, status: 404, json: async () => ({}) }
      if (url.includes('medical-cases-v2')) return { ok: true, status: 200, json: async () => [rawCase()] }
      if (url.includes('category-map')) return { ok: true, status: 200, json: async () => ({}) }
      return { ok: true, status: 200, json: async () => [] }
    }) as unknown as typeof fetch
    const result = await loadTrainingData(fetcher)
    expect(result.source).toBe('v2')
    expect(result.cases).toHaveLength(1)
  })

  it('v2 不存在时回退 classic-cases；门类表缺失时 categoryMap 为 null', async () => {
    const fetal = await (async () => {
      const fetcher = (async (url: string) => {
        if (url.includes('medical-cases-v2')) return { ok: false, status: 404, json: async () => ({}) }
        if (url.includes('category-map')) return { ok: false, status: 404, json: async () => ({}) }
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              case_id: 'old-1',
              source_book: '名医类案',
              source_chapter: '伤寒',
              six_channel: '太阳',
              chief_complaint: '发热恶风',
              four_diagnoses: {},
              pattern: '营卫不和',
              formula: '桂枝汤',
              outcome: '愈',
              source_excerpt: '原文',
            },
          ],
        }
      }) as unknown as typeof fetch
      return loadTrainingData(fetcher)
    })()
    expect(fetal.source).toBe('fallback')
    expect(fetal.fallbackReason).toContain('HTTP 404')
    expect(fetal.categoryMap).toBeNull()
    expect(fetal.cases[0].original_text).toBe('原文')
  })

  it('默认只算 A 级，打开开关算全部', () => {
    const cases = [makeCase(), makeCase({ case_id: 'case-2', confidence: 'B' })]
    expect(visibleCases(cases, false)).toHaveLength(1)
    expect(visibleCases(cases, true)).toHaveLength(2)
  })

  it('六经「未归」可以筛选与统计', () => {
    const cases = [
      makeCase({ case_id: 'a', six_channel: '未归' }),
      makeCase({ case_id: 'b', six_channel: '太阳' }),
    ]
    const filtered = filterTrainingCases(cases, { channel: '未归', includeB: false })
    expect(filtered.cases.map((item) => item.case_id)).toEqual(['a'])
    const table = buildCrossTable(filtered.cases)
    expect(table.totals['未归']).toBe(1)
  })

  it('空结果自动放宽一个条件并给出提示', () => {
    const cases = [makeCase({ category_l1: '中风' })]
    const result = filterTrainingCases(cases, {
      category: '伤寒',
      channel: '太阳',
      includeB: false,
    })
    expect(result.relaxed).toContain('放宽')
    expect(result.cases.length).toBeGreaterThan(0)
  })

  it('交叉表默认只算 A，单元格和合计正确', () => {
    const cases = [
      makeCase({ case_id: 'a', category_l1: '中风', six_channel: '太阳', confidence: 'A' }),
      makeCase({ case_id: 'b', category_l1: '中风', six_channel: '未归', confidence: 'A' }),
      makeCase({ case_id: 'c', category_l1: '温病', six_channel: '阳明', confidence: 'B' }),
    ]
    const table = buildCrossTable(visibleCases(cases, false))
    expect(table.grandTotal).toBe(2)
    expect(table.channels).toEqual(['太阳', '阳明', '少阳', '太阴', '少阴', '厥阴', '未归'])
    expect(table.rows.find((row) => row.category === '中风')?.cells['未归']).toBe(1)
  })

  it('数据请求带版本参数，重试请求 cache no-store', async () => {
    const calls: Array<{ url: string; cache?: string }> = []
    const fetcher = (async (url: string, init?: RequestInit) => {
      calls.push({ url, cache: init?.cache })
      if (url.includes('medical-cases-v2')) {
        return { ok: true, status: 200, json: async () => [rawCase()] }
      }
      if (url.includes('category-map')) {
        return { ok: true, status: 200, json: async () => ({ 中风: '中风' }) }
      }
      if (url.includes('formulas')) {
        return { ok: true, status: 200, json: async () => [] }
      }
      return { ok: true, status: 200, json: async () => [] }
    }) as unknown as typeof fetch
    await loadTrainingData(fetcher)
    expect(calls.some((call) => call.url.includes('medical-cases-v2.json?v='))).toBe(true)

    resetTrainingDataCache()
    calls.length = 0
    await loadTrainingData(fetcher, { noStore: true })
    expect(calls.every((call) => call.cache === 'no-store')).toBe(true)
  })

  it('必填校验与原文症状引用', () => {
    const item = makeCase()
    const empty = { 位置: '', 病性: '', 病机: '', 方药: '', 思路: '' }
    expect(validateAnswers(empty)).not.toBeNull()
    const full = {
      位置: '太阳',
      病性: '发热汗出',
      病机: '营卫不和',
      方药: '桂枝 9',
      思路: '先解表',
    }
    expect(validateAnswers(full)).toBeNull()
    expect(citedOriginalSymptom('发热汗出', item)).toBe(true)
    expect(citedOriginalSymptom('我觉得是虚', item)).toBe(false)
  })

  it('第 1 步不出现任何方剂药名、病机或方名', () => {
    const lexicon = buildFormulaLexicon(formulasJson)!
    const allCases = normalizeV2Cases(casesJson).cases
    for (const item of allCases) {
      const view = stepOneView(item, lexicon)
      const rendered = [view.chief, view.symptoms, view.pulse].filter(Boolean).join('\n')
      for (const herb of lexicon.herbNames) {
        expect(rendered, `${item.case_id} 泄漏药名 ${herb}`).not.toContain(herb)
      }
    }

    const synthetic = makeCase({
      pattern: 'UNIQUE_PATTERN_TEXT',
      formula_primary: 'UNIQUE_FORMULA_TEXT',
      outcome: 'UNIQUE_OUTCOME_TEXT',
      symptoms_text: '发热汗出恶风',
    })
    const view = stepOneView(synthetic, lexicon)
    const rendered = [view.chief, view.symptoms, view.pulse].filter(Boolean).join('\n')
    expect(rendered).not.toContain(synthetic.pattern)
    expect(rendered).not.toContain(synthetic.formula_primary)
    expect(rendered).not.toContain(synthetic.outcome ?? '')
  })

  it('脉象为原文未载时不生成脉象行', () => {
    const view = stepOneView(makeCase({ pulse: '原文未载' }), null)
    expect(view.pulse).toBeNull()
  })

  it('低信息量样本默认不进入列表，开关后才出现', () => {
    const low = makeCase({ case_id: 'low', low_info: true, symptoms_text: '发热。' })
    const normal = makeCase({ case_id: 'normal', low_info: false, symptoms_text: '发热汗出恶风' })
    expect(visibleCases([low, normal], false).map((item) => item.case_id)).toEqual(['normal'])
    expect(visibleCases([low, normal], false, true).map((item) => item.case_id)).toEqual([
      'low',
      'normal',
    ])
    const filtered = filterTrainingCases([low, normal], { includeB: false })
    expect(filtered.cases.map((item) => item.case_id)).toEqual(['normal'])
  })
})
