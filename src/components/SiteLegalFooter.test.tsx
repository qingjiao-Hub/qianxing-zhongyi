import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { SiteLegalFooter } from './SiteLegalFooter'
import { policeLink } from '../config/site'

describe('全站页脚备案信息', () => {
  it('未配置备案号时不渲染空链接', () => {
    const html = renderToStaticMarkup(<SiteLegalFooter icpNumber="" policeNumber="" />)
    expect(html).toContain('千星经典学习')
    expect(html).not.toContain('beian.miit.gov.cn')
    expect(html).not.toContain('beian.mps.gov.cn')
  })

  it('ICP 备案号链接到工信部备案系统', () => {
    const html = renderToStaticMarkup(<SiteLegalFooter icpNumber="京ICP备2026012345号-1" />)
    expect(html).toContain('京ICP备2026012345号-1')
    expect(html).toContain('https://beian.miit.gov.cn/')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noreferrer noopener"')
  })

  it('公安备案号用数字码生成官方查询链接', () => {
    const html = renderToStaticMarkup(
      <SiteLegalFooter
        icpNumber="京ICP备2026012345号-1"
        policeNumber="京公网安备 11010502041234号"
        policeCode="11010502041234"
      />,
    )
    expect(html).toContain('京公网安备 11010502041234号')
    expect(html).toContain('https://beian.mps.gov.cn/#/query/webSearch?code=11010502041234')
    expect(html).toContain('beian.miit.gov.cn')
  })

  it('公安备案号从号码里提取数字', () => {
    expect(policeLink('京公网安备 11010502041234号')).toBe(
      'https://beian.mps.gov.cn/#/query/webSearch?code=11010502041234',
    )
    expect(policeLink('')).toBe('https://beian.mps.gov.cn/')
  })
})
