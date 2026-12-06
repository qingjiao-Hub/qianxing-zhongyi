import { describe, expect, it } from 'vitest'
import {
  COMPLIANCE_NOTICE,
  MEDICAL_BLOCK_MESSAGE,
  SITE_NAME,
  checkMedicalRequest,
} from './compliance'

describe('checkMedicalRequest', () => {
  it('拦截带症状的直接求药', () => {
    expect(checkMedicalRequest('我感冒了，该吃什么药？').blocked).toBe(true)
    expect(checkMedicalRequest('头痛吃什么药').blocked).toBe(true)
    expect(checkMedicalRequest('帮我开个方子').blocked).toBe(true)
    expect(checkMedicalRequest('我妈血压高，怎么调理').blocked).toBe(true)
  })

  it('拦截第一人称的求治', () => {
    expect(checkMedicalRequest('最近老是失眠怎么办').blocked).toBe(true)
    expect(checkMedicalRequest('我发烧两天了，要去医院吗').blocked).toBe(true)
  })

  it('放行学术提问', () => {
    expect(checkMedicalRequest('解释本条').blocked).toBe(false)
    expect(checkMedicalRequest('桂枝汤的方义怎么拆解').blocked).toBe(false)
    expect(checkMedicalRequest('《伤寒论》第 12 条讲的是什么').blocked).toBe(false)
    expect(checkMedicalRequest('太阳病怎么治').blocked).toBe(false)
    expect(checkMedicalRequest('桂枝汤治头痛吗').blocked).toBe(false)
    expect(checkMedicalRequest('历代医家争议').blocked).toBe(false)
    expect(checkMedicalRequest('').blocked).toBe(false)
  })

  it('拦截提示语包含免责与就医引导', () => {
    const result = checkMedicalRequest('吃什么药')
    expect(result.message).toBe(MEDICAL_BLOCK_MESSAGE)
    expect(result.message).toContain('正规医疗机构')
  })

  it('常驻文案与站点名可直接复用', () => {
    expect(SITE_NAME).toBe('千星经典学习')
    expect(COMPLIANCE_NOTICE).toContain('不构成任何医疗诊断')
  })
})
