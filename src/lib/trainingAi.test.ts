import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { compareHerbs } from './herbComparison'
import {
  TRAIN_AI_CACHE_PREFIX,
  TRAIN_AI_SYSTEM_PROMPT,
  getCachedCritique,
  parseCritiqueResponse,
  requestTrainingCritique,
  saveCachedCritique,
  type TrainingCritique,
} from './trainingAi'
import type { TrainingCase } from './training'

class MemoryStorage {
  data = new Map<string, string>()
  getItem(key: string) {
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.data.set(key, value)
  }
}

const item: TrainingCase = {
  case_id: 'ai-case',
  source_book: '临证指南医案',
  source_volume: '卷一',
  source_chapter: '中风',
  category_l1: '中风',
  source_locator: 'x#1',
  six_channel: '太阳',
  chief_complaint: '头痛发热汗出',
  four_diagnoses: {
    inspection: '面赤',
    auscultation_olfaction: '原文未载',
    inquiry: '恶风',
    palpation: '脉浮缓',
  },
  pattern: '营卫不和',
  formula: '桂枝汤',
  formula_primary: '桂枝汤',
  original_text: '太阳病，头痛发热，汗出恶风，桂枝汤主之。',
  clause_refs: ['shanghan#13'],
  confidence: 'A',
  symptoms_text: '头痛发热汗出恶风',
  pulse: '脉浮缓',
  low_info: false,
}

const comparison = compareHerbs('桂枝 9 白芍 9 甘草 6 生姜 9 大枣 4', [
  '桂枝三两',
  '芍药三两',
  '甘草二两',
  '生姜三两',
  '大枣十二枚',
])

const feedback = [
  '[KEEP|病机] 营卫不和 ||| 你抓住了汗出恶风这一层，营卫失和的链条成立。',
  '[PROBLEM|推理跳|方剂] 桂枝 9 白芍 9 ||| 从营卫不和直接跳到方药，缺少“为何不用麻黄”的一步。',
  '[SHALLOW|剂量] 甘草 6 ||| 方向对，但还没有说明甘草在方中的调和位置。',
  '[MISSED|主证] 脉浮缓 ||| 这是区别桂枝汤与麻黄汤的关键脉象。',
  '[NEXT] 你会先用哪一个症状把表虚与表实分开？',
].join('\n')

const validCritique = (): TrainingCritique => ({
  feedback: parseCritiqueResponse(feedback, {
    formulaNames: ['桂枝汤', '麻黄汤'],
  }).feedback,
  raw: feedback,
})

let storage: MemoryStorage

beforeEach(() => {
  storage = new MemoryStorage()
  vi.stubGlobal('window', { localStorage: storage })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('训练 AI 双轴点评', () => {
  it('prompt 允许通行认识，但要求标注来源层级', () => {
    expect(TRAIN_AI_SYSTEM_PROMPT).toContain('【通行认识】')
    expect(TRAIN_AI_SYSTEM_PROMPT).toContain('允许在没有 ① 的情况下')
    expect(TRAIN_AI_SYSTEM_PROMPT).not.toContain('严禁瞎编')
    expect(TRAIN_AI_SYSTEM_PROMPT).not.toContain('绝不能编造')
  })

  it('解析纯文本双轴反馈，不再生成分数', () => {
    const critique = parseCritiqueResponse(feedback)
    expect(critique.feedback.valid).toBe(true)
    expect(critique.feedback.keep).toHaveLength(1)
    expect(critique.feedback.problems[0].nature).toBe('推理跳')
    expect(critique.feedback.shallow[0].dimension).toBe('剂量')
    expect(critique.feedback.missed[0].quote).toBe('脉浮缓')
    expect(critique.feedback.next[0].quote).toContain('？')
    expect('scores' in critique).toBe(false)
  })

  it('缓存命中时不重复请求', async () => {
    const cached = validCritique()
    saveCachedCritique(item.case_id, cached, storage)
    expect(getCachedCritique(item.case_id, storage)?.feedback.keep).toHaveLength(1)
    let calls = 0
    const stream = (async () => {
      calls += 1
      return feedback
    }) as unknown as typeof import('./tutorApi').streamTutorChat
    const result = await requestTrainingCritique(
      {
        item,
        answers: { 位置: '太阳', 病性: '发热', 病机: '营卫不和', 方药: '桂枝 9', 思路: '解表' },
        comparison,
        formulaNames: ['桂枝汤', '麻黄汤'],
      },
      stream,
    )
    expect(result.feedback.keep).toHaveLength(1)
    expect(calls).toBe(0)
    expect(storage.getItem(`${TRAIN_AI_CACHE_PREFIX}${item.case_id}`)).not.toBeNull()
  })

  it('非法输出落回 KEEP 原文，不抛错', () => {
    const critique = parseCritiqueResponse('只有一段没有标记的文字，但也要能保留。')
    expect(critique.feedback.valid).toBe(false)
    expect(critique.feedback.keep[0].why).toContain('没有标记')
  })
})
