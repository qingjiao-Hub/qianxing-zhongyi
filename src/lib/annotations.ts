export interface AnnotationBlock {
  /** 注家，如「成无己」 */
  author: string
  /** 注本，如「注解伤寒论」 */
  book: string
  /** 注文正文 */
  text: string
}

const BLOCK = /【([^《】]{1,8})《([^》]{1,24})》】/g

/**
 * 把「【注家《注本》】正文……【注家《注本》】正文……」拆成数组。
 * 兼容首尾有杂散空白、以及整段不带标记的旧数据（此时作为单个无署名块）。
 */
export function parseAnnotations(raw: string | undefined | null): AnnotationBlock[] {
  const text = (raw ?? '').trim()
  if (!text) return []

  const matches = [...text.matchAll(BLOCK)]
  if (matches.length === 0) {
    return [{ author: '', book: '', text }]
  }

  return matches.map((match, index) => {
    const start = (match.index ?? 0) + match[0].length
    const end = index + 1 < matches.length ? (matches[index + 1].index ?? text.length) : text.length
    return {
      author: match[1].trim(),
      book: match[2].trim(),
      text: text.slice(start, end).trim(),
    }
  })
}
