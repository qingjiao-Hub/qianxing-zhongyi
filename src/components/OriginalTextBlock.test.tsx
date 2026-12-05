import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { OriginalTextBlock } from './OriginalTextBlock'
import { originalRowsForFormula, originalRowsForHerb } from '../lib/originalLinks'

describe('原典原文入口', () => {
  it('方剂渲染伤寒论与金匮要略两个入口', () => {
    const rows = originalRowsForFormula('小建中汤')
    expect(rows.map((row) => row.bookName)).toEqual(['伤寒论', '金匮要略'])
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <OriginalTextBlock title="原典对照" rows={rows} />
      </MemoryRouter>,
    )
    expect(html).toContain('原典对照')
    expect(html).toContain('《伤寒论》')
    expect(html).toContain('《金匮要略》')
    expect(html).toContain('/classics/ORIGINAL-SHANGHAN/')
    expect(html).toContain('/classics/ORIGINAL-JINGUI/')
  })

  it('药物渲染本经药条入口', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <OriginalTextBlock title="本经原文" rows={originalRowsForHerb('麻黄')} />
      </MemoryRouter>,
    )
    expect(html).toContain('《神农本草经》')
    expect(html).toContain('/classics/ORIGINAL-SHENNONG/')
  })

  it('没有锚点时不渲染空块', () => {
    expect(originalRowsForHerb('查无此药')).toHaveLength(0)
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <OriginalTextBlock rows={[]} />
      </MemoryRouter>,
    )
    expect(html).toBe('')
  })
})
