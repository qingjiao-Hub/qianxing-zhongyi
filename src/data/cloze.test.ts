import { describe, expect, it } from 'vitest'
import rawCloze from '../../cloze-keywords.json'
import rawData from '../../data/shanghan.json'
import { clozeSetsFor } from './cloze'

const cloze = rawCloze as unknown as Record<string, string[][]>
const clauses = (rawData as { chapters: Array<{ items: Array<{ id: string; original: string }> }> }).chapters.flatMap(
  (chapter) => chapter.items,
)

const DISEASE_WORDS = ['太阳病', '阳明病', '少阳病', '太阴病', '少阴病', '厥阴病', '伤寒', '中风', '温病']

describe('伤寒论关键词挖空数据', () => {
  it('398 条都有两套不同的挖空', () => {
    expect(clauses).toHaveLength(398)
    for (const clause of clauses) {
      const sets = cloze[clause.id]
      expect(sets, clause.id).toBeTruthy()
      expect(sets).toHaveLength(2)
      expect(new Set(sets[0]).size, clause.id).toBe(sets[0].length)
      expect(sets[0].join('|'), clause.id).not.toBe(sets[1].join('|'))
    }
  })

  it('每个关键词都在原文里，且不超过 4 个', () => {
    for (const clause of clauses) {
      for (const set of cloze[clause.id]) {
        expect(set.length, clause.id).toBeLessThanOrEqual(4)
        expect(set.length, clause.id).toBeGreaterThanOrEqual(1)
        for (const word of set) {
          expect(clause.original.includes(word), `${clause.id} ${word}`).toBe(true)
        }
      }
    }
  })

  it('不挖病名、药名和剂量', () => {
    for (const clause of clauses) {
      for (const set of cloze[clause.id]) {
        for (const word of set) {
          expect(DISEASE_WORDS.includes(word), `${clause.id} ${word}`).toBe(false)
          expect(/^[\d一二三四五六七八九十]+(两|钱|铢|枚|个|升|合|斤|片|寸|把)$/.test(word)).toBe(false)
        }
      }
    }
  })

  it('第 21 条挖方名和症状，不挖太阳病', () => {
    const sets = cloze['sh-021']
    expect(sets.flat()).toContain('桂枝去芍药汤')
    expect(sets.flat()).not.toContain('太阳病')
    expect(sets[0]).toContain('胸满')
  })

  it('clozeSetsFor 只返回有数据的条文', () => {
    expect(clozeSetsFor('sh-001')?.length).toBe(2)
    expect(clozeSetsFor('不存在')).toBeNull()
    expect(clozeSetsFor('')).toBeNull()
  })
})
