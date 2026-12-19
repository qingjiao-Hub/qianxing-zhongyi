import { describe, expect, it } from 'vitest'
import { onRequestPost } from '../../functions/api/chat'

function context(
  origin: string,
  env: Record<string, string> = {},
  body: unknown = { messages: [{ role: 'user', content: '解释第 12 条' }] },
) {
  return {
    request: new Request(`${origin}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    env,
  }
}

describe('AI 对话接口', () => {
  it('公开站域名直接返回 403，不读取 key', async () => {
    const response = await onRequestPost(
      context('https://www.qianxingtcm.cn', { DEEPSEEK_API_KEY: 'test-key' }),
    )
    expect(response.status).toBe(403)
    expect((await response.json()) as { error: string }).toMatchObject({
      error: expect.stringContaining('公开站不提供'),
    })
  })

  it('个人版域名放行，缺 key 时返回 500', async () => {
    const response = await onRequestPost(context('https://qianxing-personal.cn'))
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({
      error: '服务端未配置 DEEPSEEK_API_KEY，请检查环境变量。',
    })
  })
})
