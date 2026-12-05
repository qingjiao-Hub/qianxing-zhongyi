import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearMastersCache,
  extraMastersByGroup,
  loadMasters,
  MAIN_COMMENTATOR_NAMES,
  selectMainCommentators,
  type Master,
  type MasterGroup,
} from './masters'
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
  it('主 chip 数量与顺序符合固定名单', () => {
    const main = [...MAIN_COMMENTATOR_NAMES]
      .reverse()
      .map((name, index): Master => ({
        id: `main-${index}`,
        name,
        dynasty: '古',
        group: '伤寒注家',
        tags: ['经方注家'],
        positioning: null,
        works: [],
        bookCount: 0,
        characters: 0,
      }))
    expect(selectMainCommentators(main).map((master) => master.name)).toEqual([
      ...MAIN_COMMENTATOR_NAMES,
    ])
  })

  it('tags 缺失时走固定名单兜底，不报错', () => {
    const masters = MAIN_COMMENTATOR_NAMES.map((name, index): Master => ({
      id: `fallback-${index}`,
      name,
      dynasty: '古',
      group: '其他',
      tags: [],
      positioning: null,
      works: [],
      bookCount: 0,
      characters: 0,
    }))
    expect(selectMainCommentators(masters)).toHaveLength(13)
    expect(selectMainCommentators(masters)[0].name).toBe('成无己')
  })

  it('折叠区默认不包含主名单，展开后剩余为13位', () => {
    const main = MAIN_COMMENTATOR_NAMES.map((name, index): Master => ({
      id: `main-${index}`,
      name,
      dynasty: '古',
      group: '伤寒注家',
      tags: ['经方注家'],
      positioning: null,
      works: [],
      bookCount: 0,
      characters: 0,
    }))
    const groups: Array<[string, MasterGroup, string[]]> = [
      ['李时珍', '本草', ['本草']],
      ['邹澍', '本草', ['本草']],
      ['叶天士', '温病', ['温病']],
      ['吴鞠通', '温病', ['温病']],
      ['魏之琇', '杂病', ['杂病']],
      ['沈金鳌', '杂病', ['杂病']],
      ['巢元方', '杂病', ['杂病']],
      ['李东垣', '金元', ['脾胃']],
      ['孙思邈', '其他', []],
      ['陈士铎', '其他', []],
      ['张锡纯', '其他', []],
      ['皇甫谧', '其他', []],
      ['汪昂', '其他', []],
    ]
    const extra = groups.map(([name, group, tags], index): Master => ({
      id: `extra-${index}`,
      name,
      dynasty: '古',
      group,
      tags,
      positioning: null,
      works: [],
      bookCount: 0,
      characters: 0,
    }))
    const result = extraMastersByGroup([...main, ...extra], main)
    expect(result.reduce((sum, entry) => sum + entry.authors.length, 0)).toBe(13)
    expect(result.map((entry) => entry.group)).toContain('脾胃')
    expect(result.flatMap((entry) => entry.authors).some((master) => master.name === '柯琴')).toBe(false)
  })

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

  it('繁体查询也按简体索引命中', async () => {
    const hits = await searchByAuthor('keqin', '桂枝湯', 10, { fetcher: fakeFetch as typeof fetch })
    expect(hits).toHaveLength(1)
    expect(hits[0].bookTitle).toBe('伤寒来苏集')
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
