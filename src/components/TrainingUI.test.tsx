import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { TrainingSkippedNotice } from './TrainingUI'
import type { TrainingData } from '../lib/training'

const data: TrainingData = {
  cases: [],
  categoryMap: null,
  lexicon: null,
  source: 'v2',
  skipped: [
    { caseId: 'case-1', reason: '缺少字段：chief_complaint' },
    { caseId: 'case-2', reason: 'confidence 不是 A/B' },
  ],
}

describe('医案异常提示', () => {
  it('有 skipped 时渲染黄条与数量', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <TrainingSkippedNotice data={data} />
      </MemoryRouter>,
    )
    expect(html).toContain('有 2 条医案数据异常，已跳过')
  })

  it('没有 skipped 时不渲染', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <TrainingSkippedNotice data={{ ...data, skipped: [] }} />
      </MemoryRouter>,
    )
    expect(html).toBe('')
  })
})
