import type { HerbClaim, HerbEntry, HerbSource } from './herbClaims'
import rawConfig from '../config/herb-synonyms.json'

/**
 * 药名合并规则。
 *
 * 只处理「药名」：同物异名（浓朴/厚朴）、古籍写法（卮子/栀子）、
 * 方剂组成里的残句（石膏如鸡子大）。主治词条（症状、病机）一律原样保留，
 * 不做同义词归一，也不改写任何 target 文本。
 */
interface SynonymGroup {
  name: string
  /** 合并且显示为别名 */
  aliases?: string[]
  /** 合并且不显示为别名（剂量、煎法残留） */
  merge?: string[]
  basis?: string
}

interface DropEntry {
  name: string
  reason: string
}

interface SynonymConfig {
  version: number
  policy: string
  groups: SynonymGroup[]
  drop?: DropEntry[]
}

export interface HerbMergeResult {
  herbs: HerbEntry[]
  mergedNames: number
  droppedNames: number
  aliasesAdded: number
}

export const HERB_SYNONYM_CONFIG = rawConfig as unknown as SynonymConfig

const CANONICAL_BY_ALIAS = new Map<string, string>()
const DISPLAY_ALIASES = new Map<string, string[]>()
const DROPPED = new Set<string>()

for (const group of HERB_SYNONYM_CONFIG.groups ?? []) {
  const name = String(group.name ?? '').trim()
  if (!name) continue
  CANONICAL_BY_ALIAS.set(name, name)
  const display: string[] = []
  for (const alias of group.aliases ?? []) {
    const value = String(alias ?? '').trim()
    if (!value) continue
    CANONICAL_BY_ALIAS.set(value, name)
    display.push(value)
  }
  for (const alias of group.merge ?? []) {
    const value = String(alias ?? '').trim()
    if (!value) continue
    CANONICAL_BY_ALIAS.set(value, name)
  }
  if (display.length > 0) DISPLAY_ALIASES.set(name, display)
}
for (const entry of HERB_SYNONYM_CONFIG.drop ?? []) {
  const name = String(entry.name ?? '').trim()
  if (name) DROPPED.add(name)
}

/** 药名 → 正名；不在合并表里的原样返回。 */
export function canonicalHerbName(name: string): string {
  const value = String(name ?? '').trim()
  if (!value) return value
  return CANONICAL_BY_ALIAS.get(value) ?? value
}

/** 需要显示在「别名」里的合并名。 */
export function displayAliasesFor(canonical: string): string[] {
  return DISPLAY_ALIASES.get(String(canonical ?? '').trim()) ?? []
}

export function isDroppedHerbName(name: string): boolean {
  return DROPPED.has(String(name ?? '').trim())
}

export function droppedHerbNames(): string[] {
  return [...DROPPED]
}

const sourceKey = (source: HerbSource): string =>
  [
    source.type,
    source.book ?? '',
    source.author ?? '',
    source.caseId ?? '',
    source.sourceId ?? '',
    source.sectionId ?? '',
    source.formula ?? '',
    source.quote ?? '',
  ].join('|')

/**
 * 按正名合并药物条目：主治按 target 原文合并（原文相同才算同一条），
 * 来源去重后取并集；aliases 取并集并补上配置里的异名。
 * 症状/病机的措辞不在这里产生任何变化。
 */
export function mergeHerbEntries(herbs: HerbEntry[]): HerbMergeResult {
  const merged = new Map<string, { aliases: string[]; claims: HerbClaim[]; claimIndex: Map<string, HerbClaim> }>()
  let mergedNames = 0
  let droppedNames = 0
  let aliasesAdded = 0

  for (const herb of herbs) {
    const rawName = String(herb.name ?? '').trim()
    if (!rawName || isDroppedHerbName(rawName)) {
      if (rawName) droppedNames += 1
      continue
    }
    const canonical = canonicalHerbName(rawName)
    if (canonical !== rawName) mergedNames += 1
    const bucket =
      merged.get(canonical) ??
      { aliases: [] as string[], claims: [] as HerbClaim[], claimIndex: new Map<string, HerbClaim>() }
    merged.set(canonical, bucket)

    for (const alias of herb.aliases ?? []) {
      const value = String(alias ?? '').trim()
      if (value && !bucket.aliases.includes(value)) bucket.aliases.push(value)
    }
    for (const alias of displayAliasesFor(canonical)) {
      if (!bucket.aliases.includes(alias)) {
        bucket.aliases.push(alias)
        aliasesAdded += 1
      }
    }

    for (const claim of herb.claims ?? []) {
      const key = claim.target
      let target = bucket.claimIndex.get(key)
      if (!target) {
        target = { target: claim.target, targetType: claim.targetType, sources: [] }
        bucket.claimIndex.set(key, target)
        bucket.claims.push(target)
      }
      const seen = new Set(target.sources.map(sourceKey))
      for (const source of claim.sources ?? []) {
        const key = sourceKey(source)
        if (seen.has(key)) continue
        seen.add(key)
        target.sources.push(source)
      }
    }
  }

  const result: HerbEntry[] = []
  for (const [name, bucket] of merged) {
    result.push({ id: name, name, aliases: bucket.aliases, claims: bucket.claims })
  }
  result.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  return { herbs: result, mergedNames, droppedNames, aliasesAdded }
}
