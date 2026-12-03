export type ChallengeOrder = 'original' | 'random'
export type ChallengeHint = 'number' | 'first' | 'note'

export interface ChallengeSession {
  bookId: string
  itemIds: string[]
  order: ChallengeOrder
  hints: ChallengeHint[]
}

const CHALLENGE_KEY = 'shanghan.challenge.v1'
const VALID_HINTS: ChallengeHint[] = ['number', 'first', 'note']

function normalizeHints(value: unknown, legacyHint?: unknown): ChallengeHint[] {
  const source = Array.isArray(value)
    ? value
    : VALID_HINTS.includes(legacyHint as ChallengeHint)
      ? [legacyHint]
      : []
  return [...new Set(source.filter((hint): hint is ChallengeHint => VALID_HINTS.includes(hint as ChallengeHint)))]
}

export function saveChallengeSession(session: ChallengeSession): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(CHALLENGE_KEY, JSON.stringify(session))
  } catch {
    // ignore
  }
}

export function loadChallengeSession(): ChallengeSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(CHALLENGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ChallengeSession> & { hint?: unknown }
    if (
      typeof parsed.bookId !== 'string' ||
      !Array.isArray(parsed.itemIds) ||
      parsed.itemIds.length === 0 ||
      !parsed.itemIds.every((id) => typeof id === 'string') ||
      (parsed.order !== 'original' && parsed.order !== 'random')
    ) {
      return null
    }
    const hints = normalizeHints(parsed.hints, parsed.hint)
    return {
      bookId: parsed.bookId,
      itemIds: parsed.itemIds,
      order: parsed.order,
      hints,
    }
  } catch {
    return null
  }
}

export function clearChallengeSession(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(CHALLENGE_KEY)
  } catch {
    // ignore
  }
}
