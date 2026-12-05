import { describe, expect, it } from 'vitest'
import {
  buildTutorSystemPrompt,
  TCM_TUTOR_SYSTEM_PROMPT,
  TUTOR_PERSPECTIVES,
} from './aiPrompt'

describe('AI 导师 System Prompt', () => {
  it('默认自由对话，不强制固定章节与固定模型', () => {
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('像网页版 DeepSeek 一样自然对话')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('不要套固定章节')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('不要强行把任何话题拉回')
    expect(TCM_TUTOR_SYSTEM_PROMPT).not.toContain('### 【经典本源】')
    expect(TCM_TUTOR_SYSTEM_PROMPT).not.toContain('### 【名家争鸣】')
    expect(TCM_TUTOR_SYSTEM_PROMPT).not.toContain('### 【象数借喻】')
    expect(TCM_TUTOR_SYSTEM_PROMPT).not.toContain('### 【方义拆解】')
    expect(TCM_TUTOR_SYSTEM_PROMPT).not.toContain('必须带入')
  })

  it('支持自由角色扮演', () => {
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('扮演任何角色')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('直接进入该角色')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('精通相学')
  })

  it('允许通行认识，不再用严禁瞎编压制回答', () => {
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('你可以使用自身')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('只是参考')
    expect(TCM_TUTOR_SYSTEM_PROMPT).toContain('不要把通行认识冒充')
    expect(TCM_TUTOR_SYSTEM_PROMPT).not.toContain('严禁瞎编')
    expect(TCM_TUTOR_SYSTEM_PROMPT).not.toContain('绝不能编造')
  })

  it('自由对话为默认，三种快捷视角可选', () => {
    expect(TUTOR_PERSPECTIVES).toHaveLength(4)
    expect(TUTOR_PERSPECTIVES[0].id).toBe('free')
    expect(buildTutorSystemPrompt('free')).toBe(TCM_TUTOR_SYSTEM_PROMPT)
    expect(buildTutorSystemPrompt('huangyuanyu')).toContain('黄元御')
    expect(buildTutorSystemPrompt('modern')).toContain('现代生理学')
    expect(buildTutorSystemPrompt('huangyuanyu')).not.toBe(
      buildTutorSystemPrompt('modern'),
    )
  })
})
