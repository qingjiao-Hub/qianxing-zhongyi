/** 从列表页带关键词跳进详情页时，定位到对应的主治词条。 */

export interface ClaimLike {
  target: string
}

export interface ClaimMatch {
  /** 命中的主治序号，-1 表示没有命中 */
  index: number
  /** 命中的词条原文，用于提示 */
  target: string
}

/** 关键词命中第一条主治（症状 / 病名）：先找完全相同的，再找以关键词开头的，最后退回包含。 */
export function findClaimMatch(claims: ClaimLike[], query: string | null | undefined): ClaimMatch {
  const keyword = String(query ?? '').trim()
  if (!keyword) return { index: -1, target: '' }
  const exact = claims.findIndex((claim) => claim.target === keyword)
  if (exact >= 0) return { index: exact, target: claims[exact].target }
  const prefix = claims.findIndex((claim) => claim.target.startsWith(keyword))
  if (prefix >= 0) return { index: prefix, target: claims[prefix].target }
  const index = claims.findIndex((claim) => claim.target.includes(keyword))
  if (index < 0) return { index: -1, target: '' }
  return { index, target: claims[index].target }
}

/** 命中项在第 N 页之外时，一次展开到能看见它为止（按 step 取整，不逐条挤牙膏）。 */
export function limitToReveal(index: number, step: number, min: number): number {
  if (!Number.isInteger(index) || index < 0) return min
  const size = step > 0 ? step : min
  const pages = Math.ceil((index + 1) / size)
  return Math.max(min, pages * size)
}
