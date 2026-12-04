import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { compareHerbs } from './herbComparison'
import { isSixChannelVerified, type TrainingCase } from './training'
import {
  TRAIN_AI_CACHE_PREFIX,
  getCachedCritique,
  parseCritiqueResponse,
  requestTrainingCritique,
  saveCachedCritique,
  type TrainingCritique,
} from './trainingAi'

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
  original_text: '太阳中风，头痛发热，汗出恶风。',
  clause_refs: ['shanghan#12'],
  confidence: 'A',
  symptoms_text: '头痛发热汗出恶风',
  pulse: '脉浮缓',
  low_info: false,
}

const comparison = compareHerbs('桂枝 9', ['桂枝三两'])

function validCritique(): TrainingCritique {
  return {
    scores: {
      位置: 0,
      病性: 2,
      病机: 2,
      方药: 3,
      思路: 1,
      total: 8,
    },
    reasons: {
      位置: '你写了太阳',
      病性: '你引用发热',
      病机: '营卫不和',
      方药: '药味齐',
      思路: '先解表',
    },
    weakest: '病性',
    question: '你为什么把病性定为寒？',
    raw: '{}',
  }
}

let storage: MemoryStorage

beforeEach(() => {
  storage = new MemoryStorage()
  vi.stubGlobal('window', { localStorage: storage })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('训练 AI 点评', () => {
  it('病位不计分时总分为8', () => {
    const parsed = parseCritiqueResponse(
      JSON.stringify({
        scores: { 位置: 2, 病性: 2, 病机: 2, 方药: 1, 思路: 1 },
        reasons: {
          位置: '你写了太阳',
          病性: '你引用发热',
          病机: '营卫不和',
          方药: '药味齐',
          思路: '先解表',
        },
        weakest: '病性',
        question: '你为什么把病性定为寒？',
      }),
      comparison,
    )
    expect(parsed.scores.位置).toBe(0)
    expect(parsed.scores.方药).toBe(3)
    expect(parsed.scores.total).toBe(8)
    expect(parsed.weakest).toBe('病性')
  })

  it('六经已校验时病位计分，总分为10', () => {
    const parsed = parseCritiqueResponse(
      JSON.stringify({
        scores: { 位置: 2, 病性: 2, 病机: 2, 方药: 3, 思路: 1 },
        reasons: {
          位置: '六经归属明确',
          病性: '你引用了原文症状',
          病机: '病机方向正确',
          方药: '药味与比例正确',
          思路: '思路完整',
        },
        weakest: '位置',
        question: '你依据哪一句定六经？',
      }),
      comparison,
      true,
    )
    expect(parsed.scores.位置).toBe(2)
    expect(parsed.scores.total).toBe(10)
    expect(parsed.positionScored).toBe(true)
  })

  it('六经校验标记跟随数据，缺失时视为未校验', () => {
    expect(isSixChannelVerified([{ ...item, six_channel_verified: true }])).toBe(true)
    expect(isSixChannelVerified([item])).toBe(false)
  })

  it('病位即使拿满分也不进入八分总分', () => {
    const parsed = parseCritiqueResponse(
      JSON.stringify({
        scores: { 位置: 2, 病性: 2, 病机: 2, 方药: 3, 思路: 1 },
        reasons: {
          位置: '六经归属有讨论空间',
          病性: '你引用了原文症状',
          病机: '病机方向正确',
          方药: '药味与比例正确',
          思路: '思路完整',
        },
        weakest: '思路',
        question: '你的思路依据是哪一句原文？',
      }),
      comparison,
    )
    expect(parsed.scores.位置).toBe(0)
    expect(parsed.scores.total).toBe(8)
  })

  it('缓存命中时不重复请求', async () => {
    const cached = validCritique()
    saveCachedCritique(item.case_id, cached, storage)
    expect(getCachedCritique(item.case_id, storage)?.scores.total).toBe(8)
    let calls = 0
    const stream = (async () => {
      calls += 1
      return JSON.stringify(cached)
    }) as unknown as typeof import('./tutorApi').streamTutorChat
    const result = await requestTrainingCritique(
      { item, answers: { 位置: '太阳', 病性: '发热', 病机: '营卫不和', 方药: '桂枝 9', 思路: '解表' }, comparison },
      stream,
    )
    expect(result).toEqual(cached)
    expect(calls).toBe(0)
    expect(storage.getItem(`${TRAIN_AI_CACHE_PREFIX}${item.case_id}`)).not.toBeNull()
  })
})
