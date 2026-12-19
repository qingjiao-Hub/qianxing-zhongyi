interface Env {
  DEEPSEEK_API_KEY?: string
  VITE_MEDICAL_MODULES?: string
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface ChatRequestBody {
  messages?: unknown
  systemPrompt?: unknown
  context?: unknown
  temperature?: unknown
  maxTokens?: unknown
  stream?: unknown
}

const DEEPSEEK_ENDPOINT = 'https://api.deepseek.com/chat/completions'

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
const MAX_MESSAGES = 24
const MAX_MESSAGE_CHARS = 12000
const MAX_SYSTEM_CHARS = 20000
const MAX_CONTEXT_CHARS = 12000

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

function normalizeMessages(value: unknown): ChatMessage[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(
      (item): item is ChatMessage =>
        Boolean(item) &&
        typeof item === 'object' &&
        ((item as ChatMessage).role === 'user' || (item as ChatMessage).role === 'assistant') &&
        typeof (item as ChatMessage).content === 'string',
    )
    .map((item) => ({
      role: item.role,
      content: item.content.slice(0, MAX_MESSAGE_CHARS),
    }))
    .filter((item) => item.content.trim().length > 0)
    .slice(-MAX_MESSAGES)
}

export async function onRequestPost(context: {
  request: Request
  env: Env
}): Promise<Response> {
  if (!isAiRequestAllowed(context.request, context.env)) {
    return jsonError('公开站不提供 AI 问答：请自行查阅《伤寒论》原文、教材或权威资料。', 403)
  }
  const nodeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
  const apiKey = context.env.DEEPSEEK_API_KEY || nodeEnv?.DEEPSEEK_API_KEY

  if (!apiKey) {
    return jsonError('服务端未配置 DEEPSEEK_API_KEY，请检查环境变量。', 500)
  }

  let body: ChatRequestBody
  try {
    body = (await context.request.json()) as ChatRequestBody
  } catch {
    return jsonError('请求体不是合法 JSON。', 400)
  }

  const messages = normalizeMessages(body.messages)
  if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
    return jsonError('messages 必须包含至少一条用户消息。', 400)
  }

  const systemPrompt =
    typeof body.systemPrompt === 'string' && body.systemPrompt.trim()
      ? body.systemPrompt.slice(0, MAX_SYSTEM_CHARS)
      : ''

  if (!systemPrompt) {
    return jsonError('缺少 systemPrompt。', 400)
  }

  const ragContext =
    typeof body.context === 'string' && body.context.trim()
      ? body.context.slice(0, MAX_CONTEXT_CHARS)
      : ''

  const temperature =
    typeof body.temperature === 'number' && Number.isFinite(body.temperature)
      ? Math.min(1, Math.max(0, body.temperature))
      : 0.4
  const wantStream = body.stream !== false
  const maxTokens =
    typeof body.maxTokens === 'number' && Number.isFinite(body.maxTokens)
      ? Math.min(8000, Math.max(512, Math.round(body.maxTokens)))
      : 1800

  const finalSystemPrompt = ragContext
    ? `${systemPrompt}\n\n【检索上下文】\n以下是系统提供的上下文片段（已按来源标注）：${ragContext}。引用时保留其【本地检索】或【网络检索】标记；没有原文支撑的内容可用【通行认识】回答，但必须明确标注，不得冒充【经典】。`
    : systemPrompt

  const upstream = await fetch(DEEPSEEK_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: wantStream ? 'text/event-stream' : 'application/json',
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [{ role: 'system', content: finalSystemPrompt }, ...messages],
      temperature,
      max_tokens: maxTokens,
      stream: wantStream,
    }),
  })

  if (!upstream.ok) {
    // 不把上游响应体原样返回给浏览器，避免泄露服务端细节。
    return jsonError(`AI 服务暂时不可用（上游状态 ${upstream.status}）。`, 502)
  }

  if (!wantStream) {
    const payload = await upstream.json()
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    })
  }

  if (!upstream.body) {
    return jsonError('AI 服务没有返回可读取的数据流。', 502)
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  })
}
