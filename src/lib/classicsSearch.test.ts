import { describe, expect, it } from 'vitest'
import { groupClassicVolumes, type ClassicBookMeta, type ClassicParagraph } from './classics'
import { searchClassicBook } from './classicsSearch'

const book: ClassicBookMeta = {
  source_id: 'TCM-999',
  book_name: '测试典籍',
  author: '测试作者',
  file: 'test.json',
  paragraphs: 2,
  characters: 20,
  volumes: 1,
  punctuation_density: 0,
  no_punctuation: false,
  license: 'public-domain',
  source: 'test',
  is_public_domain: true,
}

const paragraph = (overrides: Partial<ClassicParagraph> = {}): ClassicParagraph => ({
  book_name: '测试典籍',
  author: '测试作者',
  volume: '卷一',
  section: '第一节',
  paragraph: '发热恶寒，头痛。',
  no_punctuation: false,
  ...overrides,
})

describe('典籍全文检索', () => {
  it('单字、双字、书名都能命中', () => {
    const paragraphs = [
      paragraph({ paragraph: '发热恶寒，头痛。' }),
      paragraph({ paragraph: '测试典籍记载发热。' }),
    ]
    expect(searchClassicBook(book, paragraphs, '痛')).toHaveLength(1)
    expect(searchClassicBook(book, paragraphs, '发热')[0].count).toBe(2)
    expect(searchClassicBook(book, paragraphs, '测试典籍')).toHaveLength(1)
  })

  it('上下文与命中次数正确', () => {
    const paragraphs = [
      paragraph({ paragraph: `${'前'.repeat(40)}发热${'后'.repeat(40)}发热` }),
      paragraph({ section: '第二节', paragraph: '发热' }),
    ]
    const results = searchClassicBook(book, paragraphs, '发热')
    expect(results).toHaveLength(2)
    expect(results[0].count).toBe(2)
    expect(results[0].snippet).toContain('发热')
    expect(results[0].snippet.startsWith('…')).toBe(true)
    expect(results[1].sectionTitle).toBe('第二节')
  })

  it('无命中返回空数组', () => {
    expect(searchClassicBook(book, [paragraph()], '不存在')).toEqual([])
  })

  it('空 section 降级为正文一节', () => {
    const volumes = groupClassicVolumes([paragraph({ section: '' })])
    expect(volumes).toHaveLength(1)
    expect(volumes[0].sections).toHaveLength(1)
    expect(volumes[0].sections[0].title).toBe('正文')
    expect(volumes[0].sections[0].id).toBe(encodeURIComponent('卷一__正文'))
  })
})
