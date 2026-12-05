interface Env {
  DEEPSEEK_API_KEY?: string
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
