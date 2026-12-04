import rawTargets from '../config/citationTargets.json'

export interface OwnedCitationTarget {
  kind: 'owned'
  target: string
  clausePrefix: string
}

export interface ClassicCitationTarget {
  kind: 'classic'
  target: string
}

export type CitationTarget = OwnedCitationTarget | ClassicCitationTarget

export interface CitationSegment {
  anchor: string
  ref?: string
  text?: string
}

export const CITATION_TARGETS = rawTargets as Record<string, CitationTarget>

export function citationTargetFor(indexBookId: string): CitationTarget | null {
  return CITATION_TARGETS[indexBookId] ?? null
}

export function ownedClauseId(indexBookId: string, anchor: string): string | null {
  const target = citationTargetFor(indexBookId)
  if (!target || target.kind !== 'owned') return null
  const number = anchor.split('#').pop() ?? ''
  if (!/^\d+$/.test(number)) return null
  return `${target.clausePrefix}-${number.padStart(3, '0')}`
}

/** Return a safe target URL; null means the reference should stay visible but not navigate. */
export function citationHref(indexBookId: string, segment: CitationSegment): string | null {
  const target = citationTargetFor(indexBookId)
  if (!target) return null
  if (target.kind === 'owned') {
    const clauseId = ownedClauseId(indexBookId, segment.anchor)
    if (!clauseId) return `/library?book=${encodeURIComponent(target.target)}`
    return `/library?book=${encodeURIComponent(target.target)}&clause=${encodeURIComponent(clauseId)}`
  }
  return `/classics/${encodeURIComponent(target.target)}?anchor=${encodeURIComponent(segment.anchor)}`
}

/** Reader aliases used when an old link points at an index id instead of a source_id. */
export function classicSourceIdsFor(bookId: string): string[] {
  const key = (bookId ?? '').trim()
  if (!key) return []
  const target = citationTargetFor(key)
  if (target?.kind === 'classic' && target.target !== key) return [key, target.target]
  return [key]
}
