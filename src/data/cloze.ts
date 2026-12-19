import rawCloze from '../../cloze-keywords.json'

/**
 * 《伤寒论》关键词挖空（两套，按条文 id 索引）。
 * 由 scripts/build-cloze-keywords.mjs 生成：
 * 只挖方名、关键症状、动作词，不挖病名/药名/剂量。
 */
type ClozeMap = Record<string, string[][]>

const CLOZE = rawCloze as unknown as ClozeMap

export function clozeSetsFor(clauseId: string): string[][] | null {
  const sets = CLOZE[clauseId]
  if (!Array.isArray(sets) || sets.length === 0) return null
  return sets.filter((set) => Array.isArray(set) && set.length > 0)
}
