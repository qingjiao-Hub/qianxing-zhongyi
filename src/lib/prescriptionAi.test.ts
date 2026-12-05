import { describe, expect, it } from 'vitest'
import { analyzePrescriptionLocal } from './prescriptionAnalysis'
import {
  PRESCRIPTION_AI_ENABLED,
  buildPrescriptionContext,
  buildPrescriptionSystemPrompt,
  buildPrescriptionUserMessage,
} from './prescriptionAi'

const analysis = analyzePrescriptionLocal(
  '桂枝 9g\n白芍 9g\n甘草 6g\n生姜 9g\n大枣 12枚',
)

describe('跟师方 AI 层提示词', () => {
  it('AI 层默认开启，关闭开关只影响 AI', () => {
    expect(PRESCRIPTION_AI_ENABLED).toBe(true)
  })

  it('系统提示包含十二节结构和辨证复核要求', () => {
    const prompt = buildPrescriptionSystemPrompt()
    expect(prompt).toContain('病机推断')
    expect(prompt).toContain('辨证复核')
    expect(prompt).toContain('学习总结')
    expect(prompt).toContain('病案记录')
    expect(prompt).toContain('### 思考')
    expect(prompt).toContain('### 鉴别诊断')
    expect(prompt).toContain('严禁编造条文号')
  })

  it('上下文带上原方出处、原方比例、学生实际用量与症状', () => {
    const context = buildPrescriptionContext(analysis, '恶风、汗出、脉缓')
    expect(context).toContain('桂枝汤')
    expect(context).toContain('伤寒论')
    expect(context).toContain('原方组成')
    expect(context).toContain('原方比例')
    expect(context).toContain('桂枝 9克')
    expect(context).toContain('恶风、汗出、脉缓')
    expect(context).toContain('本经')
  })

  it('用户消息要求回答对证与否、辨错可能、替代方', () => {
    const message = buildPrescriptionUserMessage('桂枝 9g', '恶风')
    expect(message).toContain('对不对症')
    expect(message).toContain('辨错')
    expect(message).toContain('其他方')
    expect(message).toContain('剂量')
  })
})
