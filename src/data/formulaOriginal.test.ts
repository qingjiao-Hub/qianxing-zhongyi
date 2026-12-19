import { describe, expect, it } from 'vitest'
import raw from '../../formula-original.json'
import { formulasForClause } from './formulaOriginal'

const all = raw as unknown as Record<
  string,
  { composition: string; usage: string; source: string; clauses: string[] }
>

describe('背诵页方剂组成与用法', () => {
  it('113 首方都有原文用法，组成缺失只允许禹余粮丸（原方阙）', () => {
    const entries = Object.entries(all)
    expect(entries.length).toBe(113)
    const missingUsage = entries.filter(([, value]) => !value.usage.trim()).map(([name]) => name)
    expect(missingUsage).toEqual([])
    const missingComposition = entries
      .filter(([, value]) => !value.composition.trim())
      .map(([name]) => name)
    expect(missingComposition).toEqual(['禹余粮丸'])
  })

  it('第 12 条能取到桂枝汤的组成与用法', () => {
    const formulas = formulasForClause('12')
    expect(formulas.map((formula) => formula.name)).toContain('桂枝汤')
    const guizhi = formulas.find((formula) => formula.name === '桂枝汤')!
    expect(guizhi.composition).toContain('桂枝')
    expect(guizhi.composition).toContain('三两')
    expect(guizhi.usage).toContain('以水七升')
    expect(guizhi.usage).toContain('热稀粥')
  })

  it('第 29 条能取到多个方剂', () => {
    const names = formulasForClause('29').map((formula) => formula.name)
    expect(names).toEqual(
      expect.arrayContaining(['甘草干姜汤', '芍药甘草汤', '调胃承气汤', '四逆汤']),
    )
  })

  it('related_clauses 漏掉的条文按方名兜底（第 301 条附子汤）', () => {
    const names = formulasForClause(
      '301',
      '少阴病，得之一二日，口中和，其背恶寒者，当灸之，附子汤主之。',
    ).map((formula) => formula.name)
    expect(names).toContain('附子汤')
  })

  it('没有方剂的条文返回空', () => {
    expect(formulasForClause('1', '太阳之为病，脉浮，头项强痛而恶寒。')).toEqual([])
  })
})
