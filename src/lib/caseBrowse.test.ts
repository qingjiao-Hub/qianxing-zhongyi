import { describe, expect, it } from 'vitest'
import {
  contextSnippet,
  findHits,
  groupBookVolumes,
  highlightParts,
  listBooks,
  searchCases,
} from './caseBrowse'
import type { TrainingCase } from './training'

function makeCase(overrides: Partial<TrainingCase> = {}): TrainingCase {
  return {
    case_id: 'case-1',
    source_book: '书甲',
    source_volume: '卷一',
    source_chapter: '章一',
    category_l1: '伤寒',
    source_locator: 'x#1',
    six_channel: '太阳',
    chief_complaint: '发热',
    four_diagnoses: { inspection: '', auscultation_olfaction: '', inquiry: '', palpation: '' },
    pattern: '太阳病',
    formula: '桂枝汤',
    formula_primary: '桂枝汤',
    original_text: '发热恶寒，头痛。',
    clause_refs: [],
    confidence: 'A',
    symptoms_text: '发热恶寒',
    pulse: '脉浮',
    low_info: false,
    ...overrides,
  }
}

describe('医案原文库', () => {
  it('书列表按条数降序', () => {
    const cases = [
      makeCase({ case_id: 'a1', source_book: '甲书' }),
      makeCase({ case_id: 'b1', source_book: '乙书' }),
      makeCase({ case_id: 'b2', source_book: '乙书' }),
      makeCase({ case_id: 'b3', source_book: '乙书', physician: '张三' }),
    ]
    const books = listBooks(cases)
    expect(books[0]).toMatchObject({ book: '乙书', count: 3 })
    expect(books[1]).toMatchObject({ book: '甲书', count: 1 })
  })

  it('按卷、章分组并保留条数', () => {
    const cases = [
      makeCase({ case_id: 'a1' }),
      makeCase({ case_id: 'a2', source_chapter: '章二' }),
      makeCase({ case_id: 'a3', source_volume: '卷二', source_chapter: '章一' }),
      makeCase({ case_id: 'a4', source_volume: '卷十', source_chapter: '章一' }),
      makeCase({ case_id: 'a5', source_volume: '卷三', source_chapter: '章一' }),
    ]
    const volumes = groupBookVolumes(cases, '书甲')
    expect(volumes).toHaveLength(4)
    expect(volumes.map((volume) => volume.volume)).toEqual(['卷一', '卷二', '卷三', '卷十'])
    expect(volumes[0]).toMatchObject({ volume: '卷一', count: 2 })
    expect(volumes[0].chapters.map((chapter) => chapter.chapter)).toEqual(['章一', '章二'])
  })

  it('单字、双字和方名都能命中', () => {
    const cases = [
      makeCase({ case_id: 'a1', original_text: '头痛发热，服桂枝汤而愈。' }),
      makeCase({ case_id: 'a2', original_text: '腹痛下利。' }),
    ]
    expect(searchCases(cases, '痛').caseCount).toBe(2)
    expect(searchCases(cases, '发热').caseCount).toBe(1)
    expect(searchCases(cases, '桂枝汤').matchCount).toBe(1)
    expect(searchCases(cases, '不存在')).toEqual({ results: [], caseCount: 0, matchCount: 0 })
  })

  it('上下文前后各 30 字，并统计同条命中次数', () => {
    const text = `${'前'.repeat(40)}关键词${'后'.repeat(40)}关键词${'末'.repeat(10)}`
    const hits = findHits(text, '关键词')
    expect(hits).toHaveLength(2)
    const context = contextSnippet(text, '关键词', hits[0].index)
    expect(context.snippet.startsWith('…')).toBe(true)
    expect(context.snippet.endsWith('…')).toBe(true)
    expect(context.snippet).toContain('关键词')
    expect(context.snippet.length).toBe(30 + 3 + 30 + 2)
  })

  it('高亮切片重组后与原文完全一致', () => {
    const text = '发热恶寒，头痛，发热。'
    const parts = highlightParts(text, '发热')
    expect(parts.filter((part) => part.mark).map((part) => part.text)).toEqual(['发热', '发热'])
    expect(parts.map((part) => part.text).join('')).toBe(text)
  })
})
