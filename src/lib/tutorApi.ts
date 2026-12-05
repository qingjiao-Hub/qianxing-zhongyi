export interface TutorChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface StreamTutorOptions {
  messages: TutorChatMessage[]
  systemPrompt: string
  context?: string
  temperature?: number
  /** 输出上限，缺省由服务端按 1800 处理 */
  maxTokens?: number
  stream?: boolean
  signal?: AbortSignal
  onDelta?: (delta: string) => void
}

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string }
    return data.error || `请求失败（${response.status}）`
  } catch {
    return `请求失败（${response.status}）`
  }
}

/** 调用 Cloudflare Pages Function 代理，读取 DeepSeek SSE 增量。 */
export async function streamTutorChat({
  messages,
  systemPrompt,
  context,
  temperature,
  maxTokens,
  stream,
  signal,
  onDelta,
}: StreamTutorOptions): Promise<string> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, systemPrompt, context, temperature, maxTokens, stream }),
    signal,
  })

  if (!response.ok) {
    throw new Error(await readError(response))
  }

  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const content = data.choices?.[0]?.message?.content ?? ''
    if (content) onDelta?.(content)
    return content
  }

  if (!response.body) throw new Error('接口没有返回可读取的文本流。')
  if (!contentType.includes('text/event-stream')) {
    throw new Error('接口没有返回流式响应，请检查 /api/chat 是否已部署。')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let answer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const events = buffer.split(/\r?\n\r?\n/)
    buffer = events.pop() ?? ''

    for (const event of events) {
      const data = event
        .split(/\r?\n/)
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim())
        .join('')
      if (!data || data === '[DONE]') continue

      try {
        const payload = JSON.parse(data) as {
          choices?: Array<{ delta?: { content?: string } }>
        }
        const delta = payload.choices?.[0]?.delta?.content
        if (delta) {
          answer += delta
          onDelta?.(delta)
        }
      } catch {
        // 忽略上游 keep-alive 等非 JSON 事件。
      }
    }
  }

  return answer
}
