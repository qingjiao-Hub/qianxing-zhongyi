import { describe, expect, it } from 'vitest'
import formulasJson from '../../public/data/formulas.json'
import { parseFeedback, validateFeedback } from './trainingFeedback'

const formulaNames = (formulasJson as Array<{ formula_name: string }>).map(
  (formula) => formula.formula_name,
)

const valid = [
  '[KEEP|病机] 营卫不和 ||| 抓住了汗出恶风这一层。',
  '[PROBLEM|依据不足|方剂] 桂枝 9 ||| 没有给出为何不用麻黄。',
  '[PROBLEM|概念混|鉴别] 表虚就是阳虚 ||| 表虚与阳虚不是同一个概念。',
  '[PROBLEM|推理跳|主证] 所以用桂枝汤 ||| 中间缺少脉象判断。',
  '[SHALLOW|剂量] 甘草 6 ||| 方向对，但未说清调和之意。',
  '[MISSED|主证] 脉浮缓 ||| 这是分辨表虚表实的关键。',
  '[NEXT] 你会先用哪一个症状把表虚与表实分开？',
].join('\n')

const studentText = [
  '营卫不和',
  '桂枝 9',
  '表虚就是阳虚',
  '所以用桂枝汤',
  '甘草 6',
  '脉浮缓',
].join('\n')

describe('双轴点评解析', () => {
  it('完整解析 KEEP/PROBLEM/SHALLOW/MISSED/NEXT', () => {
    const feedback = parseFeedback(valid, { studentText })
    expect(feedback.valid).toBe(true)
    expect(feedback.keep).toHaveLength(1)
    expect(feedback.problems).toHaveLength(3)
    expect(feedback.problems[0].nature).toBe('依据不足')
    expect(feedback.problems[1].nature).toBe('概念混')
    expect(feedback.shallow[0].dimension).toBe('剂量')
    expect(feedback.missed[0].quote).toBe('脉浮缓')
    expect(feedback.next[0].quote).toContain('？')
  })

  it('缺 KEEP 或 NEXT 判不合格，并整段落回 KEEP 的 why', () => {
    const noKeep = parseFeedback('[NEXT] 你会先辨什么？')
    expect(noKeep.valid).toBe(false)
    expect(noKeep.keep[0].why).toContain('你会先辨什么')
    const noNext = parseFeedback('[KEEP|病机] 营卫不和 ||| 有依据。')
    expect(noNext.valid).toBe(false)
    expect(validateFeedback(noNext.keep[0].why).ok).toBe(false)
  })

  it('维度或性质不在词表内判不合格', () => {
    expect(
      parseFeedback('[KEEP|病性] 营卫不和 ||| 有依据。\n[NEXT] 你怎么辨？').valid,
    ).toBe(false)
    expect(
      parseFeedback('[PROBLEM|语气弱|方剂] 桂枝 9 ||| 不够肯定。\n[KEEP|病机] 营卫不和 ||| 有依据。\n[NEXT] 你怎么辨？').valid,
    ).toBe(false)
  })

  it('NEXT 含方名判不合格', () => {
    const feedback = parseFeedback(
      '[KEEP|病机] 营卫不和 ||| 有依据。\n[NEXT] 为什么不用桂枝汤？',
      { formulaNames },
    )
    expect(feedback.valid).toBe(false)
    expect(feedback.error).toContain('方名')
  })

  it('超过320字判不合格', () => {
    const long = `[KEEP|病机] 营卫不和 ||| ${'说明'.repeat(170)}\n[NEXT] 你怎么辨？`
    expect(parseFeedback(long).valid).toBe(false)
  })

  it('解析失败不抛错，整段作为 KEEP 的 why', () => {
    const feedback = parseFeedback('模型这次没有按格式输出。')
    expect(feedback.valid).toBe(false)
    expect(feedback.keep[0].why).toBe('模型这次没有按格式输出。')
  })
})
