import { describe, expect, it, vi } from 'vitest'
import { onRequestPost } from '../../functions/api/websearch'
import {
  fetchWebSearch,
  getCachedWebSearch,
  saveWebSearchCache,
  webSearchCacheKey,
} from './websearch'

class MemoryStorage {
  data = new Map<string, string>()
  getItem(key: string) {
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.data.set(key, value)
  }
}

function context(
  body: unknown,
  env: Record<string, string> = { TAVILY_API_KEY: 'test-key' },
  origin = 'https://qianxing-personal.cn',
) {
  return {
    request: new Request(`${origin}/api/websearch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    env,
  }
}

describe('联网检索接口', () => {
  it('公开站域名直接返回 403，不读取 key 也不联网', async () => {
    const response = await onRequestPost(
      context({ query: '桂枝汤' }, {}, 'https://www.qianxingtcm.cn'),
    )
    expect(response.status).toBe(403)
    expect((await response.json()) as { error: string }).toMatchObject({
      error: expect.stringContaining('公开站不提供'),
    })
  })

  it('个人版域名正常放行', async () => {
    const response = await onRequestPost(context({ query: '桂枝汤' }, {}))
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: '服务端未配置 TAVILY_API_KEY' })
  })

  it('缺少 TAVILY_API_KEY 返回 500', async () => {
    const response = await onRequestPost(context({ query: '桂枝汤' }, {}))
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: '服务端未配置 TAVILY_API_KEY' })
  })

  it('正常返回最多5条并裁剪到400字', async () => {
    const results = Array.from({ length: 7 }, (_, index) => ({
      title: `结果${index + 1}`,
      url: `https://example.com/${index + 1}`,
      content: '字'.repeat(500),
      score: 0.9 - index * 0.01,
    }))
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ results }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    )
    const response = await onRequestPost(context({ query: '桂枝汤' }))
    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    const payload = (await response.json()) as {
      results: Array<{ content: string; title: string }>
    }
    expect(payload.results).toHaveLength(5)
    expect(payload.results[0].content).toHaveLength(400)
    expect(payload.results[0].title).toBe('结果1')
    vi.unstubAllGlobals()
  })
})

describe('联网检索前端缓存', () => {
  it('24小时内命中缓存，过期后失效', () => {
    const storage = new MemoryStorage()
    const now = Date.UTC(2026, 11, 5, 10)
    const results = [
      { title: '桂枝汤', url: 'https://example.com/a', content: '资料', score: 1 },
    ]
    saveWebSearchCache('桂枝汤', results, storage, now)
    expect(getCachedWebSearch('桂枝汤', storage, now + 60_000)).toEqual(results)
    expect(getCachedWebSearch('桂枝汤', storage, now + 25 * 60 * 60 * 1000)).toBeNull()
    expect(webSearchCacheKey('桂枝汤')).toContain('shanghan.websearch.v1.')
  })

  it('空结果也可缓存，避免同一 query 反复请求', () => {
    const storage = new MemoryStorage()
    saveWebSearchCache('无结果', [], storage, Date.now())
    expect(getCachedWebSearch('无结果', storage)).toEqual([])
  })

  it('接口失败返回空结果，不抛错', async () => {
    const fetcher = (async () => new Response('', { status: 500 })) as typeof fetch
    await expect(fetchWebSearch('桂枝汤', fetcher)).resolves.toEqual({
      results: [],
      error: '检索失败',
    })
  })
})
