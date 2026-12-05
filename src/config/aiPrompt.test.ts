import { describe, expect, it } from 'vitest'
import {
  buildTutorSystemPrompt,
  TCM_TUTOR_SYSTEM_PROMPT,
  TUTOR_PERSPECTIVES,
} from './aiPrompt'

describe('AI 导师 System Prompt', () => {
  it('包含核心知识库与输出格式紧箍咒', () => {
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('一气周流（左升右降，中气枢轴）')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('《黄帝内经》《伤寒论》《神农本草经》《四圣心源》')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('### 【经典本源】')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('### 【名家争鸣】')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('### 【象数借喻】')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('### 【方义拆解】')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('君臣佐使')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('本草原文')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('【通行认识】')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('【网络】')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('允许在没有 ① 的情况下')
    expect(TCM_TUTOR_SYSTEM_PROMPT).not.toContain('严禁瞎编')
    expect(TCM_TUTOR_SYSTEM_PROMPT).not.toContain('绝不能编造')
  })

  it('三种视角生成不同的 System Prompt', () => {
    expect(TUTOR_PERSPECTIVES).toHaveLength(3)
    const integrated = buildTutorSystemPrompt('integrated')
    const huang = buildTutorSystemPrompt('huangyuanyu')
    const modern = buildTutorSystemPrompt('modern')
    expect(integrated).toContain('综合导师')
    expect(huang).toContain('黄元御')
    expect(huang).toContain('四圣心源')
    expect(modern).toContain('现代生理学')
    expect(huang).not.toBe(modern)
  })
})
