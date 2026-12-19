interface Env {
  TAVILY_API_KEY?: string
  VITE_MEDICAL_MODULES?: string
}

interface WebSearchRequestBody {
  query?: unknown
}

interface TavilyResult {
  title?: unknown
  url?: unknown
  content?: unknown
  score?: unknown
}

const TAVILY_ENDPOINT = 'https://api.tavily.com/search'

/**
 * 公开站关闭 AI：只有个人版域名（及本地调试）允许调用。
 * 与 src/lib/compliance.ts 里的 isAiHostAllowed 保持一致。
 */
const ALLOWED_AI_HOSTS = ['qianxing-personal.cn']
function isAiRequestAllowed(request: Request, env: Env): boolean {
  // 个人版项目配了 VITE_MEDICAL_MODULES=on 时也放行，避免换了域名就误伤个人版。
  if (env.VITE_MEDICAL_MODULES === 'on') return true
  try {
    const host = new URL(request.url).hostname.toLowerCase()
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]') return true
    return ALLOWED_AI_HOSTS.some((domain) => host === domain || host.endsWith(`.${domain}`))
  } catch {
    return false
  }
}
const TIMEOUT_MS = 8000
const MAX_RESULTS = 5
const MAX_CONTENT_CHARS = 400

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

function trimResults(raw: unknown): Array<{ title: string; url: string; content: string; score: number }> {
  if (!Array.isArray(raw)) return []
  return raw
    .slice(0, MAX_RESULTS)
    .map((item) => {
      const result = (item ?? {}) as TavilyResult
      return {
        title: typeof result.title === 'string' ? result.title : '',
        url: typeof result.url === 'string' ? result.url : '',
        content:
          typeof result.content === 'string'
            ? result.content.slice(0, MAX_CONTENT_CHARS)
            : '',
        score: typeof result.score === 'number' && Number.isFinite(result.score) ? result.score : 0,
      }
    })
    .filter((result) => result.url)
}

export async function onRequestPost(context: {
  request: Request
  env: Env
}): Promise<Response> {
  if (!isAiRequestAllowed(context.request, context.env)) {
    return json({ error: '公开站不提供 AI 问答与联网检索：请自行查阅《伤寒论》原文、教材或权威资料。' }, 403)
  }
  const nodeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
  const apiKey = context.env.TAVILY_API_KEY || nodeEnv?.TAVILY_API_KEY
  if (!apiKey) {
    return json({ error: '服务端未配置 TAVILY_API_KEY' }, 500)
  }

  let body: WebSearchRequestBody
  try {
    body = (await context.request.json()) as WebSearchRequestBody
  } catch {
    return json({ error: '请求体不是合法 JSON' }, 400)
  }
  const query = typeof body.query === 'string' ? body.query.trim() : ''
  if (!query) return json({ error: 'query 不能为空' }, 400)
  if (query.length > 500) return json({ error: 'query 过长' }, 400)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetch(TAVILY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        search_depth: 'basic',
        max_results: MAX_RESULTS,
        include_answer: false,
      }),
      signal: controller.signal,
    })
    if (!response.ok) {
      return json({ results: [], error: '检索失败' }, 502)
    }
    const payload = (await response.json()) as { results?: unknown }
    return json({ results: trimResults(payload.results) })
  } catch (reason) {
    if (controller.signal.aborted) {
      return json({ results: [], error: '检索超时' })
    }
    return json({ results: [], error: '检索失败' }, 502)
  } finally {
    clearTimeout(timer)
  }
}
