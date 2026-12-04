import { describe, expect, it, vi } from 'vitest'
import {
  buildClassicContext,
  locateClassicAnchor,
  loadClassicIndex,
  parseClassicAnchor,
  searchClassics,
  type ClassicIndex,
  type ClassicSegment,
} from './classicSearch'
import { groupClassicVolumes, type ClassicParagraph } from './classics'

const segment = (overrides: Partial<ClassicSegment> & { anchor: string }): ClassicSegment => ({
  ref: '',
  volume: '',
  section: '',
  text: '',
  ...overrides,
})

const SAMPLE_INDEX: ClassicIndex = {
  version: 1,
  generatedAt: '2026-12-04',
  books: [
    {
      id: 'shanghan',
      title: '伤寒论',
      segments: [
        segment({
          anchor: 'shanghan#12',
          ref: '第 12 条',
          volume: '辨太阳病脉证并治上',
          text: '太阳中风，阳浮而阴弱，阳浮者热自发，阴弱者汗自出，啬啬恶寒，淅淅恶风，翕翕发热，鼻鸣干呕者，桂枝汤主之。',
        }),
        segment({
          anchor: 'shanghan#96',
          ref: '第 96 条',
          volume: '辨太阳病脉证并治中',
          text: '伤寒五六日，中风，往来寒热，胸胁苦满，嘿嘿不欲饮食，心烦喜呕，或胸中烦而不呕，或渴，或腹中痛，或胁下痞硬，或心下悸、小便不利，或不渴、身有微热，或咳者，小柴胡汤主之。',
        }),
        segment({
          anchor: 'shanghan#97',
          ref: '第 97 条',
          volume: '辨太阳病脉证并治中',
          text: '血弱气尽，腠理开，邪气因入，与正气相搏，结于胁下。正邪分争，往来寒热，休作有时，嘿嘿不欲饮食。脏腑相连，其痛必下，邪高痛下，故使呕也。小柴胡汤主之。服柴胡汤已，渴者，属阳明，以法治之。',
        }),
        segment({
          anchor: 'shanghan#99',
          ref: '第 99 条',
          volume: '辨太阳病脉证并治中',
          text: '伤寒四五日，身热恶风，颈项强，胁下满，手足温而渴者，小柴胡汤主之。',
        }),
        segment({
          anchor: 'shanghan#263',
          ref: '第 263 条',
          volume: '辨少阳病脉证并治',
          text: '少阳之为病，口苦，咽干，目眩也。',
        }),
        segment({
          anchor: 'shanghan#317',
          ref: '第 317 条',
          volume: '辨少阴病脉证并治',
          text: '少阴病，下利清谷，里寒外热，手足厥逆，脉微欲绝，身反不恶寒，其人面色赤，或腹痛，或干呕，或咽痛，或利止脉不出者，通脉四逆汤主之。',
        }),
      ],
    },
    {
      id: 'jingui',
      title: '金匮要略',
      segments: [
        segment({
          anchor: 'jingui#1',
          ref: '脏腑经络先后病脉证第一',
          volume: '脏腑经络先后病脉证第一',
          text: '问曰：上工治未病，何也？师曰：夫治未病者，见肝之病，知肝传脾，当先实脾。',
        }),
        segment({
          anchor: 'jingui#2',
          ref: '妇人杂病脉证并治第二十二',
          volume: '妇人杂病脉证并治第二十二',
          text: '妇人中风，七八日续来寒热，发作有时，经水适断，此为热入血室，其血必结，故使如疟状，发作有时，小柴胡汤主之。',
        }),
      ],
    },
  ],
}

describe('典籍 n-gram 检索', () => {
  it('按中文 n-gram 重叠命中，并能区分长命中与散命中', () => {
    const hits = searchClassics('少阳枢机不利为什么用小柴胡汤', SAMPLE_INDEX)
    expect(hits.length).toBeGreaterThanOrEqual(2)
    expect(hits[0].bookId).toBe('shanghan')
    expect(hits[0].bookTitle).toBe('伤寒论')
    expect(hits[0].segment.anchor).toBe('shanghan#96')
    expect(hits.map((hit) => hit.segment.anchor)).toEqual(
      expect.arrayContaining(['shanghan#96', 'shanghan#97']),
    )
    expect(hits.every((hit) => hit.score > 0)).toBe(true)
  })

  it('噪声短语与过短提问返回空数组', () => {
    expect(searchClassics('今天中午吃什么好', SAMPLE_INDEX)).toEqual([])
    expect(searchClassics('今天心情不太好', SAMPLE_INDEX)).toEqual([])
    expect(searchClassics('的了吗呢', SAMPLE_INDEX)).toEqual([])
  })

  it('命中不足 2 条时返回空数组，limit 与每书上限生效', () => {
    // 只有第 12 条含“太阳中风”，不足 2 条命中，按约定返回空数组，避免噪声硬塞给模型。
    expect(searchClassics('太阳中风', SAMPLE_INDEX)).toEqual([])
    const hits = searchClassics('小柴胡汤', SAMPLE_INDEX, 4)
    expect(hits.length).toBeLessThanOrEqual(4)
    // 同一本书最多 2 条，其它书的同分命中不会被挤掉。
    expect(hits.filter((hit) => hit.bookId === 'shanghan')).toHaveLength(2)
    expect(hits.some((hit) => hit.bookId === 'jingui')).toBe(true)
  })
})

describe('典籍上下文拼装', () => {
  it('输出包含书名与 ref，且长度不超过 4000 字', () => {
    const hits = searchClassics('少阳枢机不利为什么用小柴胡汤', SAMPLE_INDEX)
    const context = buildClassicContext(hits)
    expect(context).toContain('《伤寒论》第 96 条')
    expect(context).toContain('小柴胡汤')
    expect(context.length).toBeLessThanOrEqual(4000)
    expect(buildClassicContext([])).toBe('')
  })

  it('超长片段会被截断而不是整体返回', () => {
    const longHits = Array.from({ length: 6 }, (_, index) => ({
      bookId: 'shanghan',
      bookTitle: '伤寒论',
      score: 10,
      segment: segment({
        anchor: `shanghan#${index}`,
        ref: `第 ${index} 条`,
        volume: '卷一',
        text: '太阳中风，阳浮而阴弱。'.repeat(60),
      }),
    }))
    const context = buildClassicContext(longHits)
    expect(context.length).toBeLessThanOrEqual(4000)
    expect(context.length).toBeGreaterThan(1000)
    expect(context).toContain('《伤寒论》')
  })
})

describe('典籍索引加载容错', () => {
  it('索引缺失（manifest 404）时 loadClassicIndex 返回 null 而不是抛错', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        calls.push(String(input))
        return { ok: false, status: 404 } as Response
      }),
    )
    try {
      await expect(loadClassicIndex()).resolves.toBeNull()
      expect(calls.some((url) => url.includes('data/index/manifest.json'))).toBe(true)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('索引请求异常时也安静降级为 null', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network down')
      }),
    )
    try {
      await expect(loadClassicIndex()).resolves.toBeNull()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('阅读器锚点定位', () => {
  const paragraph = (overrides: Partial<ClassicParagraph>): ClassicParagraph => ({
    book_name: '注解伤寒论',
    author: '成无己',
    volume: '卷二',
    section: '辨太阳病脉证并治法上第五',
    paragraph: '太阳中风，阳浮而阴弱。阳浮者，热自发；阴弱者，汗自出。',
    no_punctuation: false,
    ...overrides,
  })

  it('解析 anchor 并用正文前缀定位到具体段落', () => {
    expect(parseClassicAnchor('shanghan#12')).toEqual({ bookId: 'shanghan', ref: '12' })
    expect(parseClassicAnchor('shanghan#第 12 条')).toEqual({ bookId: 'shanghan', ref: '第 12 条' })
    expect(parseClassicAnchor('没有井号')).toBeNull()

    const volumes = groupClassicVolumes([
      paragraph({}),
      paragraph({ paragraph: '太阳病，发热，汗出，恶风，脉缓者，名为中风。' }),
      paragraph({ volume: '卷三', section: '辨阳明病脉证并治第八', paragraph: '阳明之为病，胃家实是也。' }),
    ])
    const target = locateClassicAnchor(
      volumes,
      segment({
        anchor: 'shanghan#12',
        ref: '第 12 条',
        volume: '辨太阳病脉证并治上',
        text: '太阳中风，阳浮而阴弱，阳浮者热自发，阴弱者汗自出',
      }),
    )
    expect(target).toEqual({ volumeIndex: 0, sectionIndex: 0, paragraphIndex: 0 })
  })

  it('正文对不上时退回卷名 / 章节名，完全找不到返回 null', () => {
    const volumes = groupClassicVolumes([
      paragraph({ volume: '卷一', section: '上品', paragraph: '丹沙，味甘，微寒。' }),
      paragraph({ volume: '卷二', section: '中品', paragraph: '甘草，味甘，平。' }),
    ])
    const bySection = locateClassicAnchor(
      volumes,
      segment({ anchor: 'shennong#1', ref: '上品·丹沙', volume: '上品', text: '另一本书的正文，完全对不上。' }),
    )
    expect(bySection?.volumeIndex).toBe(0)

    const byVolume = locateClassicAnchor(
      volumes,
      segment({ anchor: 'x#1', ref: '第 1 条', volume: '卷二', text: '对不上的正文内容' }),
    )
    expect(byVolume?.volumeIndex).toBe(1)

    expect(
      locateClassicAnchor(volumes, segment({ anchor: 'y#1', ref: '', volume: '', text: '对不上的正文内容' })),
    ).toBeNull()
  })
})
