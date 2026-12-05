export interface WebSearchResult {
  title: string
  url: string
  content: string
  score: number
}

export interface WebSearchResponse {
  results: WebSearchResult[]
  error?: string
}

export const WEBSEARCH_CACHE_PREFIX = 'shanghan.websearch.v1.'
const CACHE_TTL_MS = 24 * 60 * 60 * 1000

function hashQuery(query: string): string {
  let hash = 2166136261
  for (let index = 0; index < query.length; index += 1) {
    hash ^= query.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

export function webSearchCacheKey(query: string): string {
  return `${WEBSEARCH_CACHE_PREFIX}${hashQuery(query.trim())}`
}

interface CachedPayload {
  at: number
  results: WebSearchResult[]
}

export function getCachedWebSearch(
  query: string,
  storage: Pick<Storage, 'getItem'> = window.localStorage,
  now = Date.now(),
): WebSearchResult[] | null {
  if (!query.trim()) return null
  try {
    const raw = storage.getItem(webSearchCacheKey(query))
    if (!raw) return null
    const payload = JSON.parse(raw) as Partial<CachedPayload>
    if (
      !payload ||
      typeof payload.at !== 'number' ||
      now - payload.at > CACHE_TTL_MS ||
      !Array.isArray(payload.results)
    ) {
      return null
    }
    return payload.results.filter(
      (item): item is WebSearchResult =>
        Boolean(item) &&
        typeof item.title === 'string' &&
        typeof item.url === 'string' &&
        typeof item.content === 'string',
    )
  } catch {
    return null
  }
}

export function saveWebSearchCache(
  query: string,
  results: WebSearchResult[],
  storage: Pick<Storage, 'setItem'> = window.localStorage,
  now = Date.now(),
): void {
  if (!query.trim()) return
  try {
    storage.setItem(webSearchCacheKey(query), JSON.stringify({ at: now, results }))
  } catch {
    // 缓存失败不影响本次回答。
  }
}

/** 前端调服务端 Tavily 代理；失败返回空结果与错误，不抛给回答 UI。 */
export async function fetchWebSearch(
  query: string,
  fetcher: typeof fetch = fetch,
): Promise<WebSearchResponse> {
  try {
    const response = await fetcher('/api/websearch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    })
    const payload = (await response.json()) as WebSearchResponse
    if (!response.ok) {
      return { results: [], error: payload?.error ?? '检索失败' }
    }
    return {
      results: Array.isArray(payload.results) ? payload.results.slice(0, 5) : [],
      ...(payload.error ? { error: payload.error } : {}),
    }
  } catch {
    return { results: [], error: '检索失败' }
  }
}

export function buildWebSearchContext(results: WebSearchResult[]): string {
  return results
    .map(
      (result, index) =>
        `【网络检索 ${index + 1}】${result.title}\nURL：${result.url}\n${result.content.slice(0, 400)}`,
    )
    .join('\n\n')
    .slice(0, 8000)
}
