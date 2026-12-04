import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MarkdownText } from './MarkdownText'

describe('AI 导师 Markdown 渲染', () => {
  it('渲染三级标题、列表、粗体与斜体', () => {
    const html = renderToStaticMarkup(
      <MarkdownText
        text={`### 【经典本源】\n- **柯琴**：六经气化\n- *黄元御*：一气周流\n\n### 【象数借喻】\n※ *辅助推演*`}
      />,
    )
    expect(html).toContain('<h3')
    expect(html).toContain('【经典本源】')
    expect(html).toContain('<ul')
    expect(html).toContain('<li')
    expect(html).toContain('<strong')
    expect(html).toContain('<em')
  })
})
