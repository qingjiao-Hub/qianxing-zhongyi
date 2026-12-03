import { describe, expect, it } from 'vitest'
import {
  categoryForBook,
  CLASSIC_CATEGORIES,
  dynastyForAuthor,
  formatCharacters,
  groupClassicVolumes,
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

  it('分类标签与来源映射', () => {
    const book = {
      source_id: 'TCM-001',
      book_name: '温病条辨',
      category: undefined,
    } as ClassicBookMeta
    expect(CLASSIC_CATEGORIES).toContain(categoryForBook(book))
    expect(categoryForBook(book)).toBe('温病类')

    const formula = {
      source_id: 'TCM-002',
      book_name: '汤头歌诀',
      category: '本草方剂',
    } as ClassicBookMeta
    expect(categoryForBook(formula)).toBe('本草方剂')
  })

  it('作者朝代映射', () => {
    expect(dynastyForAuthor('李时珍')).toBe('明')
    expect(dynastyForAuthor('皇甫谧')).toBe('西晋')
    expect(dynastyForAuthor('未知作者')).toBe('古代')
  })

  it('字数格式化', () => {
    expect(formatCharacters(115825)).toBe('115,825 字')
  })
})
