import { describe, expect, it } from 'vitest'
import { parseAnnotations } from './annotations'

const SAMPLE = [
  '【成无己《注解伤寒论》】经曰：尺寸俱浮者，太阳受病。',
  '【柯琴《伤寒来苏集》】促为阳脉，胸满为阳症。',
  '【丹波元简《伤寒论辑义》】〔成〕太阳病下之，其脉促。',
].join('\n')

describe('注解切分', () => {
  it('按【注家《注本》】切块并保持顺序', () => {
    const blocks = parseAnnotations(SAMPLE)
    expect(blocks).toHaveLength(3)
    expect(blocks.map((block) => block.author)).toEqual(['成无己', '柯琴', '丹波元简'])
    expect(blocks[0].book).toBe('注解伤寒论')
    expect(blocks[1].text).toBe('促为阳脉，胸满为阳症。')
  })

  it('去掉块尾多余的换行与空白', () => {
    const blocks = parseAnnotations('【柯琴《伤寒来苏集》】正文一。\n\n【尤怡《伤寒贯珠集》】正文二。\n')
    expect(blocks.map((block) => block.text)).toEqual(['正文一。', '正文二。'])
  })

  it('空值与空字符串返回空数组', () => {
    expect(parseAnnotations(undefined)).toEqual([])
    expect(parseAnnotations(null)).toEqual([])
    expect(parseAnnotations('   ')).toEqual([])
  })

  it('没有标记时整段作为无署名块', () => {
    expect(parseAnnotations('没有署名的旧注解。')).toEqual([
      { author: '', book: '', text: '没有署名的旧注解。' },
    ])
  })

  it('单块也能正确解析', () => {
    const blocks = parseAnnotations('【丹波元简《伤寒论辑义》】只有一家。')
    expect(blocks).toEqual([{ author: '丹波元简', book: '伤寒论辑义', text: '只有一家。' }])
  })
})
