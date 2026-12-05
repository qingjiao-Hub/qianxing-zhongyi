import { beforeEach, describe, expect, it } from 'vitest'
import {
  indexEntryToCase,
  loadCaseIndex,
  loadCaseShard,
  loadFullText,
  resetCaseDataCache,
} from './caseData'
import { visibleCases } from './training'

const index = {
  version: 1,
  generated_at: '2026-01-01',
  totals: { cases: 1, shards: 1 },
  cases: [
    {
      id: 'case-1',
      cc: '发热',
      book: '书',
      vol: '卷一',
      chap: '章',
      cat: '伤寒',
      conf: 'A',
      trainable: true,
      class: 'single',
      shard: 's001',
    },
  ],
}

const shard = {
  id: 's001',
  book: '书',
  volume: '卷一',
  cases: [{ id: 'case-1', original_text: '原文全文。', pattern: '太阳病' }],
}

const fulltext = {
  version: 1,
  cases: [{ id: 'case-1', book: '书', vol: '卷一', chap: '章', text: '原文全文。' }],
}

function makeFetcher(payloads: Record<string, unknown>) {
  const calls: string[] = []
  const fetcher = (async (url: string) => {
    calls.push(String(url))
    const key = String(url).split('/').pop()?.split('?')[0] ?? ''
    if (!(key in payloads)) return { ok: false, status: 404, json: async () => ({}) }
    return { ok: true, status: 200, json: async () => payloads[key] }
  }) as unknown as typeof fetch
  return { fetcher, calls }
}

beforeEach(() => {
  resetCaseDataCache()
})

describe('医案索引与分片', () => {
  it('索引只请求一次', async () => {
    const { fetcher, calls } = makeFetcher({ 'index.json': index })
    expect((await loadCaseIndex(fetcher)).cases).toHaveLength(1)
    await loadCaseIndex(fetcher)
    expect(calls.filter((url) => url.includes('index.json'))).toHaveLength(1)
  })

  it('同一分片不重复请求', async () => {
    const { fetcher, calls } = makeFetcher({ 's001.json': shard })
    await loadCaseShard('s001', fetcher)
    await loadCaseShard('s001', fetcher)
    expect(calls.filter((url) => url.includes('s001.json'))).toHaveLength(1)
  })

  it('全文库只请求一次并缓存', async () => {
    const { fetcher, calls } = makeFetcher({ 'fulltext.json': fulltext })
    expect(await loadFullText(fetcher)).toHaveLength(1)
    await loadFullText(fetcher)
    expect(calls.filter((url) => url.includes('fulltext.json'))).toHaveLength(1)
  })

  it('正常字符串书名正常显示', () => {
    const item = indexEntryToCase(index.cases[0] as never)
    expect(item.source_book).toBe('书')
    expect(item.data_invalid).toBe(false)
  })

  it('book 为数字时降级为未标书名，并从列表跳过', () => {
    const item = indexEntryToCase({ ...index.cases[0], book: 123 } as never)
    expect(item.source_book).toBe('未标书名')
    expect(item.data_invalid).toBe(true)
    expect(visibleCases([item], true, true)).toEqual([])
  })
})
