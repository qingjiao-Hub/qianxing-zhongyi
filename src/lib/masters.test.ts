import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearMastersCache, loadMasters } from './masters'
import {
  clearMasterSearchCache,
  loadAuthorIndex,
  masterNoMentionText,
  searchByAuthor,
} from './masterSearch'

const authors = {
  authors: [
    {
      id: 'keqin',
      name: '柯琴',
      dynasty: '清',
      group: '伤寒注家',
      positioning: null,
      works: [{ id: 'keqin-shanghan', title: '伤寒来苏集', file: 'keqin.json', characters: 1000 }],
    },
    {
      id: 'huangyuanyu',
      name: '黄元御',
      dynasty: '清',
      group: '伤寒注家',
      positioning: '重一气周流',
      works: [{ id: 'huang-shanghan', title: '伤寒悬解', file: 'huang.json', characters: 2000 }],
    },
  ],
}

const keqinIndex = {
  title: '伤寒来苏集',
  segments: [
    { anchor: 'keqin-shanghan#1', ref: '卷一', text: '桂枝汤为群方之冠。' },
    { anchor: 'keqin-shanghan#2', ref: '卷二', text: '麻黄汤治无汗。' },
  ],
}
const huangIndex = {
  title: '伤寒悬解',
  segments: [
    { anchor: 'huang-shanghan#1', ref: '卷一', text: '桂枝汤本于营卫。' },
    { anchor: 'huang-shanghan#2', ref: '卷二', text: '四逆汤温少阴。' },
  ],
}

const indexCalls = new Map<string, number>()

function fakeFetch(input: RequestInfo | URL): Promise<Response> {
  const url = String(input)
  const json = (payload: unknown) =>
    Promise.resolve(new Response(JSON.stringify(payload), { status: 200 }))
  if (url.includes('authors.json')) return json(authors)
  for (const [file, payload] of [
    ['keqin.json', keqinIndex],
    ['huang.json', huangIndex],
  ] as const) {
    if (url.endsWith(file)) {
      indexCalls.set(file, (indexCalls.get(file) ?? 0) + 1)
      return json(payload)
    }
  }
  return Promise.resolve(new Response('', { status: 404 }))
}

beforeEach(() => {
  clearMastersCache()
  clearMasterSearchCache()
  indexCalls.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('医家目录', () => {
  it('authors.json 缺失时返回空列表，不抛错', async () => {
    const missing = (() => Promise.resolve(new Response('', { status: 404 }))) as typeof fetch
    clearMastersCache()
    await expect(loadMasters(missing)).resolves.toEqual([])
  })

  it('positioning 为 null 时保留 null，不生成占位文案', async () => {
    const masters = await loadMasters(fakeFetch as typeof fetch)
    const keqin = masters.find((item) => item.id === 'keqin')
    expect(keqin?.positioning).toBeNull()
    expect(masters.find((item) => item.id === 'huangyuanyu')?.positioning).toBe('重一气周流')
  })
})

describe('单家视角检索', () => {
  it('只返回该作者书里的片段', async () => {
    const hits = await searchByAuthor('keqin', '桂枝汤', 10, { fetcher: fakeFetch as typeof fetch })
    expect(hits).toHaveLength(1)
    expect(hits[0].bookTitle).toBe('伤寒来苏集')
    expect(hits.every((hit) => hit.anchor.startsWith('keqin-shanghan#'))).toBe(true)
  })

  it('未命中返回空数组并给出未论及文案', async () => {
    const hits = await searchByAuthor('keqin', '不存在的方', 10, { fetcher: fakeFetch as typeof fetch })
    expect(hits).toEqual([])
    expect(masterNoMentionText('柯琴')).toBe('柯琴未论及此方')
  })

  it('切换医家不重复请求，缓存命中', async () => {
    await searchByAuthor('keqin', '桂枝汤', 10, { fetcher: fakeFetch as typeof fetch })
    await searchByAuthor('keqin', '麻黄汤', 10, { fetcher: fakeFetch as typeof fetch })
    expect(indexCalls.get('keqin.json')).toBe(1)
    await searchByAuthor('huangyuanyu', '桂枝汤', 10, { fetcher: fakeFetch as typeof fetch })
    expect(indexCalls.get('huang.json')).toBe(1)
  })

  it('加载后索引只含该家片段', async () => {
    const index = await loadAuthorIndex('keqin', { fetcher: fakeFetch as typeof fetch })
    expect(index?.segments.every((segment) => segment.bookId === 'keqin-shanghan')).toBe(true)
  })
})
