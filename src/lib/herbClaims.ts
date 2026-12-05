import raw from '../../herb-claims.json'
import { shanghanClauseLink, shennongHerbLink } from './originalLinks'

export type HerbSourceType = 'classic' | 'book' | 'case' | 'formula'

export interface HerbSource {
  type: HerbSourceType
  book: string
  author?: string
  sourceId?: string
  sectionId?: string
  caseId?: string
  formula?: string
  quote?: string
}

export interface HerbClaim {
  target: string
  targetType: string
  sources: HerbSource[]
}

export interface HerbEntry {
  id: string
  name: string
  aliases: string[]
  claims: HerbClaim[]
}

interface HerbClaimsFile {
  version: number
  generated_at: string
  totals: {
    herbs: number
    herbsWithClaims: number
    claims: number
    sources: number
    classicBooks: number
    cases: number
    formulas: number
  }
  herbs: HerbEntry[]
}

export const HERB_CLAIMS = raw as HerbClaimsFile

export function findHerb(idOrName: string): HerbEntry | null {
  const value = decodeURIComponent(idOrName).trim()
  return (
    HERB_CLAIMS.herbs.find(
      (herb) =>
        herb.id === value ||
        herb.name === value ||
        herb.aliases.includes(value),
    ) ?? null
  )
}

export function searchHerbs(query: string): HerbEntry[] {
  const q = query.trim()
  if (!q) return HERB_CLAIMS.herbs
  return HERB_CLAIMS.herbs.filter(
    (herb) =>
      herb.name.includes(q) ||
      herb.aliases.some((alias) => alias.includes(q)) ||
      herb.claims.some((claim) => claim.target.includes(q)),
  )
}

export function herbSourceLink(source: HerbSource, herbName: string): string | null {
  if (source.type === 'classic' && source.sourceId && source.sectionId) {
    return `/classics/${encodeURIComponent(source.sourceId)}/${source.sectionId}?q=${encodeURIComponent(herbName)}`
  }
  if (source.type === 'case' && source.caseId) {
    return `/train/case/${encodeURIComponent(source.caseId)}`
  }
  // 新补入的原典：伤寒论方剂条文、神农本草经药条。
  if (source.book === '伤寒论' && source.formula) {
    const link = shanghanClauseLink(source.formula)
    if (link) return link
  }
  if (source.book === '神农本草经') {
    const link = shennongHerbLink(herbName)
    if (link) return link
  }
  return null
}

export function sourceTypeLabel(type: HerbSourceType): string {
  if (type === 'classic') return '典籍'
  if (type === 'book') return '本草'
  if (type === 'case') return '医案'
  return '方剂'
}
