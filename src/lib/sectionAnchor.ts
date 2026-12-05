import type { SearchHit } from './caseBrowse'

export interface ParagraphHitAnchor {
  /** 该段第一处命中在整个 section 命中序列里的下标 */
  start: number
  /** 该段命中数 */
  count: number
}

export function hitStarts(hitsByParagraph: SearchHit[][]): number[] {
  const starts: number[] = []
  let sum = 0
  for (const hits of hitsByParagraph) {
    starts.push(sum)
    sum += hits.length
  }
  return starts
}

/**
 * 原典链接带 ?p=篇内段落序号：定位到该段第一处命中；
 * 该段没有命中时返回 count 0，由调用方退回「整段滚动」。
 */
export function paragraphHitAnchor(
  hitsByParagraph: SearchHit[][],
  paragraph: number,
): ParagraphHitAnchor | null {
  if (!Number.isInteger(paragraph) || paragraph < 0 || paragraph >= hitsByParagraph.length) {
    return null
  }
  const starts = hitStarts(hitsByParagraph)
  return { start: starts[paragraph], count: hitsByParagraph[paragraph].length }
}

/** 解析 URL 里的 ?p=，非法值返回 -1。 */
export function parseParagraphParam(raw: string | null | undefined): number {
  if (raw === null || raw === undefined || raw === '') return -1
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 0) return -1
  return value
}
