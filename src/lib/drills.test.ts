import { afterEach, describe, expect, it, vi } from 'vitest'
import formulasJson from '../../public/data/formulas.json'
import casesJson from '../../public/data/medical-cases-v2.json'
import {
  buildPatternDrills,
  buildSymptomDrills,
  classicPatternText,
  symptomClassicSummary,
  validateDrillJudgement,
} from './drills'
import { getCachedDrillJudgement, requestDrillJudgement } from './drillAi'
import type { FormulaRecord } from '../utils/ragMatcher'
import type { TrainingCase } from './training'

const formulas = formulasJson as FormulaRecord[]
const cases = casesJson as TrainingCase[]

class MemoryStorage {
  data = new Map<string, string>()
  getItem(key: string) {
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.data.set(key, value)
  }
}

const symptomJudgement = [
  '【成立在哪】你写「寒热错杂」，对应寒热并见的医理链条。',
  '【缺在哪】缺少病位在表里与脏腑的定位。',
  '【连锁可能】此为推测，非原案所有：可能兼有水饮。',
  '【追问】你要用哪一句原文证明寒热并见？',
].join('\n')

const patternJudgement = [
  '【标准答案】中焦虚寒（层）',
  '【你的答案】脾胃虚（层）',
  '【关系】更进一层，因为答案落到具体脏腑。',
  '【但要注意】若见热象，不可只按虚寒论治。',
  '【追问】你如何用脉象排除实热？',
].join('\n')

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('一症多机 / 一机多症题库', () => {
  it('只取出现于至少3首方的症状，数量为24', () => {
    const drills = buildSymptomDrills(formulas)
    expect(drills).toHaveLength(24)
    expect(drills.every((drill) => drill.formulas.length >= 3)).toBe(true)
  })

  it('只取A级案至少3条的方，每个可用方都入题', () => {
    const drills = buildPatternDrills(cases, formulas)
    expect(drills.length).toBeGreaterThanOrEqual(19)
    expect(drills.every((drill) => drill.cases.length > 0)).toBe(true)
    expect(classicPatternText(drills[0])).toContain(drills[0].formula.formula_name)
  })

  it('经典答案先展示3首，剩余折叠', () => {
    const drill = buildSymptomDrills(formulas).find((item) => item.formulas.length > 3)!
    const summary = symptomClassicSummary(drill)
    expect(summary.visible).toHaveLength(3)
    expect(summary.rest.length).toBe(drill.formulas.length - 3)
  })

  it('判定四行/五行结构与220字校验', () => {
    expect(validateDrillJudgement('one-symptom', symptomJudgement).ok).toBe(true)
    expect(validateDrillJudgement('one-pattern', patternJudgement).ok).toBe(true)
    expect(validateDrillJudgement('one-symptom', symptomJudgement.split('\n').slice(0, 3).join('\n')).ok).toBe(false)
    expect(validateDrillJudgement('one-symptom', symptomJudgement.replace('【缺在哪】', '【缺】')).ok).toBe(false)
    expect(validateDrillJudgement('one-symptom', `${symptomJudgement}${'补'.repeat(220)}`).ok).toBe(false)
  })

  it('同一答案缓存命中不重复请求', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('window', { localStorage: storage })
    const drill = buildSymptomDrills(formulas)[0]
    let calls = 0
    const stream = (async () => {
      calls += 1
      return symptomJudgement
    }) as unknown as typeof import('./tutorApi').streamTutorChat
    const first = await requestDrillJudgement('one-symptom', drill, '寒热错杂', { stream })
    expect(first).toContain('【成立在哪】')
    expect(calls).toBe(1)
    expect(getCachedDrillJudgement('one-symptom', drill.id, '寒热错杂', storage)).toBe(first)
    await requestDrillJudgement('one-symptom', drill, '寒热错杂', { stream })
    expect(calls).toBe(1)
  })

  it('流式分片拼装后结构校验仍通过', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('window', { localStorage: storage })
    const drill = buildSymptomDrills(formulas)[0]
    const chunks = ['【成立在哪】你写「寒热」。\n', '【缺在哪】缺表里定位。\n', '【连锁可能】此为推测，非原案所有。\n', '【追问】你依据哪一句？']
    const stream = (async (options: { onDelta?: (delta: string) => void }) => {
      for (const chunk of chunks) options.onDelta?.(chunk)
      return chunks.join('')
    }) as unknown as typeof import('./tutorApi').streamTutorChat
    const deltas: string[] = []
    const value = await requestDrillJudgement('one-symptom', drill, '流式答案', {
      stream,
      onDelta: (delta) => deltas.push(delta),
    })
    expect(deltas.join('')).toBe(value)
    expect(validateDrillJudgement('one-symptom', value).ok).toBe(true)
  })

  it('AI 失败时不写缓存，并保留可重试错误', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('window', { localStorage: storage })
    const drill = buildPatternDrills(cases, formulas)[0]
    const stream = (async () => {
      throw new Error('transport failed')
    }) as unknown as typeof import('./tutorApi').streamTutorChat
    await expect(requestDrillJudgement('one-pattern', drill, '虚', { stream })).rejects.toThrow(
      'transport failed',
    )
    expect(getCachedDrillJudgement('one-pattern', drill.id, '虚', storage)).toBeNull()
    expect(classicPatternText(drill)).toContain('：')
  })

  it('AI 超时降级，且不写缓存', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('window', { localStorage: storage })
    const drill = buildPatternDrills(cases, formulas)[0]
    const stream = (() => new Promise(() => {})) as unknown as typeof import('./tutorApi').streamTutorChat
    await expect(
      requestDrillJudgement('one-pattern', drill, '超时', { stream, timeoutMs: 20 }),
    ).rejects.toThrow('判定超时')
    expect(getCachedDrillJudgement('one-pattern', drill.id, '超时', storage)).toBeNull()
  })
})
