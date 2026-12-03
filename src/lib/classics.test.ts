import { describe, expect, it } from 'vitest'
import {
  authorsFor,
  categoryForBook,
  CLASSIC_MAIN_CATEGORIES,
  dynastyForAuthor,
  dynastyForBook,
  dynastiesFor,
  formatCharacters,
  groupClassicVolumes,
  indexBooksByAuthor,
  mainCategoriesFor,
  sortBooksByDynasty,
  subCategoriesFor,
  type ClassicBookMeta,
  type ClassicParagraph,
} from './classics'

const paragraph = (overrides: Partial<ClassicParagraph>): ClassicParagraph => ({
  book_name: '测试书',
  author: '测试作者',
  volume: '卷一',
  section: '第一节',
  paragraph: '正文',
  no_punctuation: false,
  ...overrides,
})

const book = (overrides: Partial<ClassicBookMeta>): ClassicBookMeta =>
  ({
    source_id: 'TCM-001',
    book_name: '测试书',
    author: '测试作者',
    file: 'test.json',
    paragraphs: 1,
    characters: 2,
    volumes: 1,
    punctuation_density: 0,
    no_punctuation: false,
    license: 'CC BY 4.0',
    source: 'Tao-Shanghan-Corpus',
    is_public_domain: true,
    ...overrides,
  }) as ClassicBookMeta

describe('医家典籍数据', () => {
  it('按 volume 和 section 顺序归组', () => {
    const volumes = groupClassicVolumes([
      paragraph({ paragraph: '甲' }),
      paragraph({ section: '第二节', paragraph: '乙' }),
      paragraph({ volume: '卷二', section: '第三节', paragraph: '丙' }),
    ])
    expect(volumes).toHaveLength(2)
    expect(volumes[0].title).toBe('卷一')
    expect(volumes[0].sections.map((section) => section.title)).toEqual(['第一节', '第二节'])
    expect(volumes[0].paragraphCount).toBe(2)
    expect(volumes[1].title).toBe('卷二')
  })

  it('内容大分类与子分类', () => {
    const books = [
      book({ source_id: 'TCM-001', book_name: '温病条辨', main_category: '医理类', sub_category: '温病' }),
      book({ source_id: 'TCM-002', book_name: '汤头歌诀', main_category: '本草方剂', sub_category: '方剂歌诀' }),
      book({ source_id: 'TCM-013', book_name: '本草纲目', main_category: '本草方剂', sub_category: '本草' }),
    ]
    expect(CLASSIC_MAIN_CATEGORIES).toContain('医理类')
    expect(categoryForBook(books[0])).toBe('医理类')
    expect(mainCategoriesFor(books)).toEqual(['医理类', '本草方剂'])
    expect(subCategoriesFor(books, '本草方剂')).toEqual(['本草', '方剂歌诀'])
    expect(categoryForBook({ source_id: 'TCM-001' } as ClassicBookMeta)).toBe('医理类')
  })

  it('朝代从早到晚排序并使用 manifest 的 dynasty', () => {
    const books = [
      book({ book_name: '清书', dynasty: '清' }),
      book({ book_name: '明书', dynasty: '明' }),
      book({ book_name: '唐书', dynasty: '唐' }),
      book({ book_name: '金元书', dynasty: '金元' }),
    ]
    expect(sortBooksByDynasty(books).map((entry) => entry.book_name)).toEqual([
      '唐书',
      '金元书',
      '明书',
      '清书',
    ])
    expect(dynastyForBook(books[0])).toBe('清')
  })

  it('作者去重并按朝代排序', () => {
    const books = [
      book({ author: '李时珍', dynasty: '明' }),
      book({ author: '孙思邈', dynasty: '唐' }),
      book({ author: '李时珍', dynasty: '明' }),
    ]
    expect(authorsFor(books)).toEqual(['孙思邈', '李时珍'])
    expect(dynastiesFor(books)).toEqual(['唐', '明'])
  })

  it('按 author 建立 RAG 检索索引', () => {
    const books = [
      book({ author: '黄元御', book_name: '四圣心源' }),
      book({ author: '黄元御', book_name: '长沙药解' }),
      book({ author: '李时珍', book_name: '本草纲目' }),
    ]
    const index = indexBooksByAuthor(books)
    expect(Object.keys(index)).toEqual(['黄元御', '李时珍'])
    expect(index['黄元御']).toHaveLength(2)
    expect(index['黄元御'].map((entry) => entry.book_name)).toEqual(
      expect.arrayContaining(['四圣心源', '长沙药解']),
    )
  })

  it('作者朝代回退与字数格式化', () => {
    expect(dynastyForAuthor('李时珍')).toBe('明')
    expect(dynastyForAuthor('皇甫谧')).toBe('西晋')
    expect(dynastyForAuthor('未知作者')).toBe('古代')
    expect(formatCharacters(115825)).toBe('115,825 字')
  })
})
