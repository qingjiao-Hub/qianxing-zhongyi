import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildImportedCorpus,
  CorpusImportError,
  decodeCorpusBuffer,
  mergeCorpora,
  parseCsvText,
  parseJsonText,
} from './corpusImport'
import {
  CUSTOM_CORPUS_KEY,
  clearCustomCorpus,
  loadCustomCorpus,
  saveCustomCorpus,
} from './corpusStorage'

const memory = new Map<string, string>()

const storage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memory.set(key, value)
  },
  removeItem: (key: string) => {
    memory.delete(key)
  },
}

beforeEach(() => {
  memory.clear()
  vi.stubGlobal('window', {
    localStorage: storage,
    sessionStorage: storage,
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CSV / JSON 解析', () => {
  it('解析带 BOM 的 CSV 并保留原文', () => {
    const csv =
      '\uFEFF篇章名称,条文序号,条文内容\r\n' +
      '辨太阳病脉证并治上,1,"太阳之为病，脉浮，头项强痛而恶寒。"\r\n' +
      '辨太阳病脉证并治上,2,太阳病，发热，汗出，恶风，脉缓者，名为中风。'
    const rows = parseCsvText(csv)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      chapter: '辨太阳病脉证并治上',
      number: '1',
      original: '太阳之为病，脉浮，头项强痛而恶寒。',
    })
  })

  it('缺少表头时抛出格式错误', () => {
    expect(() => parseCsvText('篇章名称,条文序号\n太阳篇,1')).toThrow(CorpusImportError)
  })

  it('解析 JSON 数组，数字序号自动转成字符串', () => {
    const rows = parseJsonText(
      '[{"chapter":"太阳篇","number":1,"original":"太阳之为病，脉浮。"}]',
    )
    expect(rows[0].number).toBe('1')
    expect(rows[0].original).toBe('太阳之为病，脉浮。')
  })

  it('拒绝重复的篇章 + 条文号', () => {
    expect(() =>
      parseJsonText(
        '[{"chapter":"太阳篇","number":"1","original":"甲"},{"chapter":"太阳篇","number":"1","original":"乙"}]',
      ),
    ).toThrow(/重复条文号/)
  })

  it('从 GBK 字节解码中文，兼容 Excel 导出的 CSV', () => {
    const gbk = new Uint8Array([0xd6, 0xd0, 0xce, 0xc4])
    expect(decodeCorpusBuffer(gbk.buffer as ArrayBuffer)).toBe('中文')
  })
})

describe('词库构建与合并', () => {
  it('自动生成关键词，并生成稳定 id', () => {
    const rows = parseJsonText(
      '[{"chapter":"太阳篇","number":"1","original":"太阳之为病，脉浮，头项强痛而恶寒。"}]',
    )
    const corpus = buildImportedCorpus(rows)
    const item = corpus.chapters[0].items[0]
    expect(item.id.startsWith('imp-')).toBe(true)
    expect(item.keywords.length).toBeGreaterThan(0)
    expect(item.original).toBe('太阳之为病，脉浮，头项强痛而恶寒。')
  })

  it('JSON 可选 pinyin 字段会保留到词条', () => {
    const rows = parseJsonText(
      '[{"chapter":"太阳篇","number":"14","original":"项背强几几，反汗出恶风。","pinyin":{"几几":"shū shū / jǐ jǐ"}}]',
    )
    const corpus = buildImportedCorpus(rows)
    expect(corpus.chapters[0].items[0].pinyin).toEqual({ 几几: 'shū shū / jǐ jǐ' })
  })

  it('追加同篇章同条文号时保留原 id 并更新原文', () => {
    const base = buildImportedCorpus(
      parseJsonText('[{"chapter":"太阳篇","number":"1","original":"旧原文"}]'),
    )
    const imported = buildImportedCorpus(
      parseJsonText(
        '[{"chapter":"太阳篇","number":"1","original":"新原文"},{"chapter":"阳明篇","number":"1","original":"阳明原文"}]',
      ),
    )
    const merged = mergeCorpora(base, imported)
    const oldId = base.chapters[0].items[0].id
    expect(merged.chapters).toHaveLength(2)
    expect(merged.chapters[0].items[0].id).toBe(oldId)
    expect(merged.chapters[0].items[0].original).toBe('新原文')
    expect(merged.chapters[1].title).toBe('阳明篇')
  })
})

describe('词库 localStorage 持久化', () => {
  it('保存后能重新读取完整词库', () => {
    const corpus = buildImportedCorpus(
      parseJsonText('[{"chapter":"太阳篇","number":"1","original":"太阳之为病，脉浮。"}]'),
    )
    saveCustomCorpus(corpus)
    expect(memory.has(CUSTOM_CORPUS_KEY)).toBe(true)
    const loaded = loadCustomCorpus()
    expect(loaded?.source).toBe('用户导入词库')
    expect(loaded?.chapters[0].items[0].original).toBe('太阳之为病，脉浮。')
  })

  it('损坏的本地词库自动回退为默认数据', () => {
    memory.set(CUSTOM_CORPUS_KEY, '{not-json')
    expect(loadCustomCorpus()).toBeNull()
    expect(memory.has(CUSTOM_CORPUS_KEY)).toBe(false)
  })

  it('清除后读取为空', () => {
    const corpus = buildImportedCorpus(
      parseJsonText('[{"chapter":"太阳篇","number":"1","original":"太阳之为病。"}]'),
    )
    saveCustomCorpus(corpus)
    clearCustomCorpus()
    expect(loadCustomCorpus()).toBeNull()
  })
})
