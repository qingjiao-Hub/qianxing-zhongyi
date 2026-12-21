import { normalizeStartNumber, type ReciteDirection } from './sessionStart'

/** 解析背诵页的 order 查询参数：只有明确传 desc 才倒序，其余按正序。 */
export function parseReciteDirection(value: string | null | undefined): ReciteDirection {
  return value === 'desc' ? 'desc' : 'asc'
}

/** 按背诵方向重新排列一个已确定成员的有序队列。 */
export function orderForDirection<T>(items: T[], direction: ReciteDirection): T[] {
  return direction === 'desc' ? [...items].reverse() : items
}

/**
 * 从第 start 条（1 起始）开始取 count 条。
 * - 正序：start, start+1, ...（超出总条数截断）
 * - 倒序：start, start-1, ...（到第 1 条截断）
 */
export function takeSessionWindow(
  itemIds: string[],
  start: number,
  count: number,
  direction: ReciteDirection = 'asc',
): string[] {
  const total = itemIds.length
  if (total === 0 || !Number.isFinite(count) || count <= 0) return []
  const normalized = normalizeStartNumber(start, total)
  if (direction === 'asc') return itemIds.slice(normalized - 1, normalized - 1 + count)
  return itemIds.slice(Math.max(0, normalized - count), normalized).reverse()
}
