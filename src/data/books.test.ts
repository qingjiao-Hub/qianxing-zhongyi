import { describe, expect, it } from 'vitest'
import rawHuangdi from '../../data/huangdi.json'
import rawJingui from '../../data/jingui.json'
import rawShanghan from '../../data/shanghan.json'
import rawShennong from '../../data/shennong.json'
import { bookById, books as bookRuntimes, getBook } from './books'

interface RawItem {
  id: string
  number: string
  original: string
  keywords?: string[]
  note?: string
  translation?: string
}

interface RawChapter {
  id: string
  title: string
  shortTitle: string
  items: RawItem[]
}

interface RawBook {
  version: string
  source: string
  editionNote: string
  chapters: RawChapter[]
}

const books: Array<[string, RawBook]> = [
  ['伤寒论', rawShanghan as unknown as RawBook],
  ['金匮要略', rawJingui as unknown as RawBook],
  ['黄帝内经', rawHuangdi as unknown as RawBook],
  ['神农本草经', rawShennong as unknown as RawBook],
]

function clauses(book: RawBook): RawItem[] {
  return book.chapters.flatMap((chapter) => chapter.items)
}

describe('书库数据', () => {
  it('四本书都是完整正文，不再是示例条目', () => {
    const expected: Record<string, number> = {
      伤寒论: 398,
      金匮要略: 520,
      黄帝内经: 290,
      神农本草经: 355,
    }
    for (const [title, book] of books) {
      expect(clauses(book).length, `${title} 条数`).toBe(expected[title])
    }
  })

  it('经文 id 全局唯一，跨书不会串进度', () => {
    const seen = new Set<string>()
    for (const [title, book] of books) {
      for (const clause of clauses(book)) {
        expect(seen.has(clause.id), `${title} 重复 id ${clause.id}`).toBe(false)
        seen.add(clause.id)
      }
    }
    expect(seen.size).toBe(398 + 520 + 290 + 355)
  })

  it('每本书的篇与条字段齐备，且与伤寒论同构', () => {
    const requiredKeys = ['id', 'number', 'original', 'keywords', 'note', 'translation']
    // 伤寒论部分条目额外带 pinyin（读音提示）与 annotations（历代注文），均为可选字段
    const allowedKeys = [...requiredKeys, 'pinyin', 'annotations']

    for (const [title, book] of books) {
      expect(book.version, `${title} version`).toBeTruthy()
      expect(book.source, `${title} source`).toBeTruthy()
      expect(book.editionNote, `${title} editionNote`).toBeTruthy()

      const chapterIds = new Set<string>()
      for (const chapter of book.chapters) {
        expect(chapter.id, `${title} 篇 id`).toBeTruthy()
        expect(chapter.title, `${title} 篇名`).toBeTruthy()
        expect(chapter.shortTitle, `${title} 简称`).toBeTruthy()
        expect(chapterIds.has(chapter.id), `${title} 篇 id 重复 ${chapter.id}`).toBe(false)
        chapterIds.add(chapter.id)
        expect(chapter.items.length, `${title} 空篇 ${chapter.title}`).toBeGreaterThan(0)
      }

      for (const clause of clauses(book)) {
        expect(clause.number, `${title} 条号`).toBeTruthy()
        expect(clause.original.trim(), `${title} ${clause.id} 原文`).not.toBe('')
        const keys = Object.keys(clause)
        for (const key of requiredKeys) {
          expect(keys, `${title} ${clause.id} 缺字段 ${key}`).toContain(key)
        }
        expect(
          keys.filter((key) => !allowedKeys.includes(key)),
          `${title} ${clause.id} 多出未知字段`,
        ).toEqual([])
        for (const keyword of clause.keywords ?? []) {
          expect(clause.original.includes(keyword), `${title} 关键词未出现在原文`).toBe(true)
        }
      }
    }
  })

  it('黄帝内经拆成素问、灵枢各八十一篇', () => {
    const book = rawHuangdi as unknown as RawBook
    const suwen = book.chapters.filter((chapter) => chapter.id.startsWith('sw-'))
    const lingshu = book.chapters.filter((chapter) => chapter.id.startsWith('ls-'))
    expect(suwen).toHaveLength(81)
    expect(lingshu).toHaveLength(81)
    expect(suwen[0].title).toBe('素问·上古天真论篇第一')
    expect(lingshu[0].title).toBe('灵枢·九针十二原第一')
  })

  it('神农本草经按三品收篇，药名回填在条文开头', () => {
    const book = rawShennong as unknown as RawBook
    expect(book.chapters.map((chapter) => chapter.title)).toEqual(['上品', '中品', '下品'])
    const firstHerb = book.chapters[0].items[1]
    expect(firstHerb.original.startsWith('丹沙 ')).toBe(true)
  })
})

describe('书库路由', () => {
  it('按 id 能取到对应书的真实数据，而不是占位示例', () => {
    expect(bookRuntimes).toHaveLength(4)
    for (const book of bookRuntimes) {
      expect(bookById.get(book.id)).toBe(book)
      expect(book.isMock, `${book.title} 仍是示例`).toBe(false)
      expect(book.totalClauses).toBeGreaterThan(100)
      expect(book.clauseById.size).toBe(book.totalClauses)
    }

    expect(getBook('jingui').totalClauses).toBe(520)
    expect(getBook('jingui').chapters).toHaveLength(25)

    expect(getBook('huangdi').totalClauses).toBe(290)
    expect(getBook('huangdi').chapters).toHaveLength(162)

    expect(getBook('shennong').totalClauses).toBe(355)
    expect(getBook('shennong').clauses[1].original.startsWith('丹沙 ')).toBe(true)

    // 未知 id 回退到默认书，避免路由拿到空数据
    expect(getBook('nope' as never).id).toBe('shanghan')
  })

  it('条文携带所属篇名，切书后章节信息不串', () => {
    const jingui = getBook('jingui')
    const clause = jingui.clauses.find((item) => item.id === 'jg-001')
    expect(clause?.chapterTitle).toBe('脏腑经络先后病脉证第一')
    expect(clause?.chapterShortTitle).toBe('脏腑经络先后')

    const huangdi = getBook('huangdi')
    expect(huangdi.clauses[0].chapterTitle).toBe('素问·上古天真论篇第一')
    expect(huangdi.clauses.find((item) => item.id === 'hd-001')).toBeDefined()
  })
})
