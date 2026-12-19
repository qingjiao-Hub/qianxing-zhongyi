import { describe, expect, it } from 'vitest'
import {
  AI_DISABLED_NOTICE,
  AI_ENABLED,
  COMPLIANCE_NOTICE,
  MEDICAL_BLOCK_MESSAGE,
  SITE_NAME,
  checkMedicalRequest,
  isAiHostAllowed,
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

  it('本地开发/个人版保留 AI，公开站的引导语是自行查阅资料', () => {
    // vitest 里 import.meta.env.DEV 为 true，因此 AI_ENABLED 为 true；
    // 线上公开站未配置 VITE_MEDICAL_MODULES=on，REVIEW_MODE 为 true，AI_ENABLED 为 false。
    expect(AI_ENABLED).toBe(true)
    expect(AI_DISABLED_NOTICE).toContain('自行查阅')
    expect(AI_DISABLED_NOTICE).toContain('公开学习网站')
    expect(AI_DISABLED_NOTICE).toContain('不收集用户信息')
    expect(AI_DISABLED_NOTICE).toContain('后续需要的人多了再考虑开放')
    expect(AI_DISABLED_NOTICE).not.toContain('诊断')
    expect(AI_DISABLED_NOTICE).not.toContain('治')
  })

  it('只有个人版域名和本地调试允许调用 AI 接口', () => {
    expect(isAiHostAllowed('qianxing-personal.cn')).toBe(true)
    expect(isAiHostAllowed('www.qianxing-personal.cn')).toBe(true)
    expect(isAiHostAllowed('localhost')).toBe(true)
    expect(isAiHostAllowed('127.0.0.1')).toBe(true)
    expect(isAiHostAllowed('www.qianxingtcm.cn')).toBe(false)
    expect(isAiHostAllowed('app.qianxingtcm.cn')).toBe(false)
    expect(isAiHostAllowed('qianxing-zhongyigd-grqjyfh.edgeone.dev')).toBe(false)
    expect(isAiHostAllowed('evilqianxing-personal.cn')).toBe(false)
    expect(isAiHostAllowed('')).toBe(false)
  })
})
