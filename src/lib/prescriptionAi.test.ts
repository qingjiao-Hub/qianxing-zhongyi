import { describe, expect, it } from 'vitest'
import { analyzePrescriptionLocal } from './prescriptionAnalysis'
import {
  PRESCRIPTION_AI_CHUNKS,
  PRESCRIPTION_AI_CONCURRENCY,
  PRESCRIPTION_AI_ENABLED,
  buildChunkSystemPrompt,
  buildChunkUserMessage,
  buildPrescriptionContext,
  buildPrescriptionSystemPrompt,
  buildPrescriptionUserMessage,
  normalizePrescriptionAnswer,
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

  it('十二节拆成十段并发调用，每段只写指定章节且篇幅写足', () => {
    expect(PRESCRIPTION_AI_CHUNKS).toHaveLength(10)
    const sections = PRESCRIPTION_AI_CHUNKS.map((chunk) => chunk.sections).join(' ')
    for (const section of ['一、二', '三', '四', '五', '六', '七', '八', '九、十', '十一', '十二']) {
      expect(sections).toContain(section)
    }
    // 每段容量接近单次上限，避免被压薄
    for (const chunk of PRESCRIPTION_AI_CHUNKS) {
      expect(chunk.maxChars).toBeGreaterThanOrEqual(800)
      expect(chunk.maxChars).toBeLessThanOrEqual(1200)
    }
    expect(PRESCRIPTION_AI_CONCURRENCY).toBeGreaterThan(1)

    const message = buildChunkUserMessage(
      PRESCRIPTION_AI_CHUNKS[0],
      '桂枝 9g',
      '恶风',
    )
    expect(message).toContain('本次只写')
    expect(message).toContain('桂枝 9g')
    expect(message).toContain('恶风')

    const prompt = buildChunkSystemPrompt(PRESCRIPTION_AI_CHUNKS[0])
    expect(prompt).toContain('分批模式')
    expect(prompt).toContain('只允许写')
    // 不再是「宁可压缩」，这句曾让后几段明显变薄
    expect(prompt).not.toContain('宁可压缩')
    expect(prompt).toContain('写足')
  })

  it('提前出现的出处清单会被删掉，只保留最后一块', () => {
    const answer = [
      '## 一、病机推断',
      '正文',
      '## 十二、出处清单',
      '- 提前的出处',
      '## 十、学习总结',
      '总结',
      '## 十二、出处清单',
      '- 最后的出处',
    ].join('\n')
    const normalized = normalizePrescriptionAnswer(answer)
    expect(normalized).not.toContain('提前的出处')
    expect(normalized).toContain('最后的出处')
    expect(normalized.indexOf('## 十、')).toBeLessThan(
      normalized.indexOf('## 十二、'),
    )
  })
})
