import { describe, expect, it } from 'vitest'
import {
  CITATION_TARGETS,
  citationHref,
  classicSourceIdsFor,
  ownedClauseId,
} from './citationTargets'

describe('引用目标声明表', () => {
  it('8 部索引书都有映射', () => {
    expect(Object.keys(CITATION_TARGETS)).toHaveLength(8)
  })

  it('自有书跳项目条文视图，不跳典籍阅读器', () => {
    expect(ownedClauseId('shanghan', 'shanghan#13')).toBe('sh-013')
    expect(citationHref('shanghan', { anchor: 'shanghan#13' })).toBe(
      '/library?book=shanghan&clause=sh-013',
    )
    expect(citationHref('jingui', { anchor: 'jingui#1' })).toBe('/library?book=jingui&clause=jg-001')
    expect(citationHref('shennong', { anchor: 'shennong#1' })).toBe(
      '/library?book=shennong&clause=sn-001',
    )
  })

  it('外典籍跳对应 source_id 的阅读器锚点', () => {
    expect(citationHref('sishengxinyuan', { anchor: 'sishengxinyuan#56' })).toBe(
      '/classics/TCM-014?anchor=sishengxinyuan%2356',
    )
    expect(classicSourceIdsFor('sishengxinyuan')).toEqual(['sishengxinyuan', 'TCM-014'])
  })

  it('未知书或坏锚点安全降级', () => {
    expect(citationHref('unknown', { anchor: 'unknown#1' })).toBeNull()
    expect(ownedClauseId('shanghan', 'shanghan#bad')).toBeNull()
  })
})
