import { describe, expect, it } from 'vitest'
import type { Clause } from '../types'
import { getClausePinyin } from './pinyin'
import { normalizeReadings } from './pinyinStorage'

const clause: Clause = {
  id: 'sh-014',
  number: '14',
  original: '太阳病，项背强几几，反汗出恶风者，桂枝加葛根汤主之。',
  keywords: ['项背强', '几几'],
  note: '',
  translation: '',
  pinyin: { 几几: 'shū shū / jǐ jǐ', 恶风: 'wù fēng / è fēng' },
}

describe('读音词典', () => {
  it('多个读音用斜杠分隔并规范空格', () => {
    expect(normalizeReadings('shū shū/jǐ jǐ')).toBe('shū shū / jǐ jǐ')
  })

  it('显示词库内置读音并按原文顺序排列', () => {
    const entries = getClausePinyin(clause, [])
    expect(entries.map((item) => item.term)).toEqual(['几几', '恶风'])
    expect(entries[0].readings).toBe('shū shū / jǐ jǐ')
  })

  it('用户自建读音优先于内置读音', () => {
    const entries = getClausePinyin(clause, [
      { term: '几几', readings: 'jǐ jǐ', updatedAt: '2026-12-01T00:00:00.000Z' },
    ])
    expect(entries.find((item) => item.term === '几几')?.readings).toBe('jǐ jǐ')
  })

  it('没有 pinyin 字段的旧数据不会报错', () => {
    const oldClause: Clause = { ...clause, pinyin: undefined }
    expect(getClausePinyin(oldClause, [])).toEqual([])
  })
})
