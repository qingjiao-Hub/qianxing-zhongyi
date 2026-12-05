import { describe, expect, it } from 'vitest'
import {
  loadResearchNotes,
  markResearchRead,
  RESEARCH_QUESTIONS,
  saveResearchNotes,
  splitVisitText,
} from './research'
import { caseTypeLabel, visibleCases } from './training'
import type { TrainingCase } from './training'

function makeCase(overrides: Partial<TrainingCase> = {}): TrainingCase {
  return {
    case_id: 'case-1',
    source_book: '续名医类案',
    source_volume: '卷一',
    source_chapter: '伤寒',
    category_l1: '伤寒',
    source_locator: 'x#1',
    six_channel: '太阳',
    chief_complaint: '发热',
    four_diagnoses: { inspection: '', auscultation_olfaction: '', inquiry: '', palpation: '' },
    pattern: '太阳病',
    formula: '',
    formula_primary: '',
    original_text: '发热恶寒。',
    clause_refs: [],
    confidence: 'A',
    symptoms_text: '发热恶寒',
    pulse: '脉浮',
    low_info: false,
    ...overrides,
  }
}

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  }
}

describe('多诊研读', () => {
  it('按翌日/复诊/数日后切分并标一诊二诊', () => {
    const sections = splitVisitText(
      '初诊发热恶寒。翌日热退。复诊脉静。三日后痊愈。',
    )
    expect(sections.map((section) => section.title)).toEqual(['一诊', '二诊', '三诊', '四诊'])
    expect(sections[0].text).toBe('初诊发热恶寒。')
    expect(sections[1].text).toBe('翌日热退。')
  })

  it('没有时间词时保留一整段一诊', () => {
    expect(splitVisitText('只有一段原文。')).toEqual([{ title: '一诊', text: '只有一段原文。' }])
  })

  it('三个问题固定，笔记可留空并保存到本地', () => {
    expect(RESEARCH_QUESTIONS).toHaveLength(3)
    const storage = memoryStorage()
    expect(loadResearchNotes('case-1', storage)).toEqual(['', '', ''])
    saveResearchNotes('case-1', ['初诊抓发热', '', ''], storage)
    expect(loadResearchNotes('case-1', storage)).toEqual(['初诊抓发热', '', ''])
  })

  it('打开研读会记录已研读篇数', () => {
    const storage = memoryStorage()
    markResearchRead('case-1', storage)
    markResearchRead('case-2', storage)
    markResearchRead('case-1', storage)
    const parsed = JSON.parse(storage.getItem('shanghan.research.read.v1') ?? '[]')
    expect(parsed).toEqual(['case-1', 'case-2'])
  })

  it('默认排除多诊案，打开开关才纳入', () => {
    const normal = makeCase()
    const multi = makeCase({ case_id: 'multi-1', multi_visit: true })
    expect(visibleCases([normal, multi], true, true)).toEqual([normal])
    expect(visibleCases([normal, multi], true, true, true)).toEqual([normal, multi])
  })

  it('真实/虚拟/存疑标签', () => {
    expect(caseTypeLabel(makeCase({ case_type: 'real' }))).toBe('真实')
    expect(caseTypeLabel(makeCase({ case_type: 'virtual' }))).toBe('虚拟')
    expect(caseTypeLabel(makeCase({ case_type: 'uncertain' }))).toBe('存疑')
  })
})
