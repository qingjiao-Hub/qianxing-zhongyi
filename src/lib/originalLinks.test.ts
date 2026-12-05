import { describe, expect, it } from 'vitest'
import {
  formulasInClassicSection,
  herbAtShennongParagraph,
  huangdiLibraryLink,
  isOriginalBook,
  jinguiClauseLink,
  ORIGINAL_LINKS,
  originalBookMeta,
  shanghanClauseLabel,
  shanghanClauseLink,
  shennongHerbLink,
} from './originalLinks'

describe('原典定位索引', () => {
  it('四部原典都在索引里，且指向典籍库', () => {
    for (const id of [
      'ORIGINAL-HUANGDI',
      'ORIGINAL-SHANGHAN',
      'ORIGINAL-JINGUI',
      'ORIGINAL-SHENNONG',
    ]) {
      expect(isOriginalBook(id)).toBe(true)
      expect(originalBookMeta(id)?.name).toBeTruthy()
    }
    expect(ORIGINAL_LINKS.books['ORIGINAL-SHANGHAN'].paragraphs).toBe(398)
    expect(ORIGINAL_LINKS.books['ORIGINAL-SHENNONG'].paragraphs).toBe(355)
    expect(ORIGINAL_LINKS.books['ORIGINAL-JINGUI'].paragraphs).toBe(520)
    expect(ORIGINAL_LINKS.books['ORIGINAL-HUANGDI'].paragraphs).toBe(290)
  })

  it('伤寒论方剂落到主方条文，并带条号与篇内定位', () => {
    expect(shanghanClauseLabel('桂枝汤')).toContain('条')
    const href = shanghanClauseLink('桂枝汤')
    expect(href).toBeTruthy()
    expect(href!).toContain('/classics/ORIGINAL-SHANGHAN/')
    expect(href!).toContain(encodeURIComponent('辨太阳病脉证并治上'))
    expect(href!).toContain('q=%E6%A1%82%E6%9E%9D%E6%B1%A4')
    expect(href!).toContain('p=')
    expect(ORIGINAL_LINKS.shanghan['桂枝汤'].n).toBeTruthy()
  })

  it('异体字方名用原文写法高亮', () => {
    const href = shanghanClauseLink('柴胡加芒硝汤')
    expect(href).toBeTruthy()
    expect(href!).toContain(encodeURIComponent('柴胡加芒消汤'))
  })

  it('神农本草经药条按品归类定位', () => {
    expect(ORIGINAL_LINKS.shennong['麻黄'].s).toBe('中品')
    expect(ORIGINAL_LINKS.shennong['丹沙'].s).toBe('上品')
    const href = shennongHerbLink('麻黄')
    expect(href).toBeTruthy()
    expect(href!).toContain('/classics/ORIGINAL-SHENNONG/')
    expect(href!).toContain('p=')
    expect(shennongHerbLink('本草经里没有的药')).toBeNull()
  })

  it('金匮要略方剂能定位', () => {
    const href = jinguiClauseLink('小建中汤')
    expect(href).toBeTruthy()
    expect(href!).toContain('/classics/ORIGINAL-JINGUI/')
    expect(jinguiClauseLink('烧裈散')).toBeNull()
  })

  it('本篇出现的方剂可反向回跳', () => {
    const names = formulasInClassicSection('ORIGINAL-SHANGHAN', '辨太阳病脉证并治上').map(
      (entry) => entry.name,
    )
    expect(names).toContain('桂枝汤')
    expect(names.length).toBeGreaterThan(1)
    expect(formulasInClassicSection('ORIGINAL-SHENNONG', '上品')).toHaveLength(0)
  })

  it('神农药条段落能反查到药物名', () => {
    const anchor = ORIGINAL_LINKS.shennong['麻黄']
    expect(herbAtShennongParagraph(anchor.s, anchor.p)).toBe('麻黄')
    expect(herbAtShennongParagraph('上品', 9999)).toBeNull()
  })

  it('内经篇目能跳回背诵库', () => {
    const href = huangdiLibraryLink('素问', '上古天真论篇第一')
    expect(href).toBe('/library?book=huangdi&clause=hd-001')
    expect(huangdiLibraryLink('素问', '不存在的篇')).toBeNull()
  })
})
