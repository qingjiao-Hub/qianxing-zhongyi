import { useMemo } from 'react'
import { cn } from '../lib/cn'

type TextMode = 'full' | 'first' | 'cloze'

interface Phrase {
  text: string
  punctuation: string
}

function splitPhrases(text: string): Phrase[] {
  const phrases: Phrase[] = []
  const regex = /([^，。；：！？、]+)([，。；：！？、]?)/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(text)) !== null) {
    phrases.push({ text: match[1], punctuation: match[2] ?? '' })
  }
  return phrases
}

function splitSentences(text: string): string[] {
  const sentences: string[] = []
  const regex = /[^。；]+[。；]?/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(text)) !== null) {
    if (match[0].trim()) sentences.push(match[0])
  }
  return sentences.length > 0 ? sentences : [text]
}

type ClozeToken =
  | { type: 'text'; value: string }
  | { type: 'blank'; value: string; index: number }

function tokenizeCloze(text: string, keywords: string[]): ClozeToken[] {
  const matches: Array<{ index: number; keyword: string }> = []

  for (const keyword of keywords) {
    if (!keyword) continue
    let from = 0
    while (from < text.length) {
      const index = text.indexOf(keyword, from)
      if (index === -1) break
      matches.push({ index, keyword })
      from = index + keyword.length
    }
  }

  matches.sort((a, b) => a.index - b.index || b.keyword.length - a.keyword.length)

  const tokens: ClozeToken[] = []
  let cursor = 0
  let blankIndex = 0

  for (const match of matches) {
    if (match.index < cursor) continue
    if (match.index > cursor) {
      tokens.push({ type: 'text', value: text.slice(cursor, match.index) })
    }
    tokens.push({ type: 'blank', value: match.keyword, index: blankIndex })
    blankIndex += 1
    cursor = match.index + match.keyword.length
  }

  if (cursor < text.length) {
    tokens.push({ type: 'text', value: text.slice(cursor) })
  }
  return tokens
}

export function ClauseText({
  original,
  keywords,
  mode,
  revealed,
  onReveal,
  className,
}: {
  original: string
  keywords: string[]
  mode: TextMode
  revealed: Set<number>
  onReveal: (index: number) => void
  className?: string
}) {
  const sentences = useMemo(() => splitSentences(original), [original])
  const phrases = useMemo(() => splitPhrases(original), [original])
  const tokens = useMemo(() => tokenizeCloze(original, keywords), [original, keywords])

  if (mode === 'first') {
    return (
      <div
        className={cn(
          'font-serif text-[19px] leading-[2.15] tracking-[0.05em] text-ink sm:text-[21px]',
          className,
        )}
      >
        {phrases.map((phrase, index) => (
          <span key={`${phrase.text}-${index}`}>
            <span className="font-semibold text-cinnabar">{phrase.text.slice(0, 1)}</span>
            <span className="text-ink-faint">
              {phrase.text.length > 1 ? '……' : ''}
              {phrase.punctuation}
            </span>
          </span>
        ))}
      </div>
    )
  }

  if (mode === 'cloze') {
    return (
      <div
        className={cn(
          'clause-text text-left font-serif text-[17px] leading-[2.2] tracking-normal text-ink sm:text-[19px]',
          className,
        )}
      >
        {tokens.map((token, index) =>
          token.type === 'text' ? (
            <span key={`text-${index}`}>{token.value}</span>
          ) : revealed.has(token.index) ? (
            <span
              key={`blank-${token.index}`}
              className="whitespace-nowrap rounded-[3px] bg-cinnabar-soft/80 px-0.5 text-cinnabar-deep"
            >
              {token.value}
            </span>
          ) : (
            <span
              key={`blank-${token.index}`}
              role="button"
              tabIndex={0}
              onClick={() => onReveal(token.index)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onReveal(token.index)
                }
              }}
              className="mx-[1px] inline cursor-pointer select-none whitespace-nowrap rounded-[2px] px-0.5 text-transparent underline decoration-cinnabar/45 decoration-dashed decoration-2 underline-offset-[5px] transition hover:bg-cinnabar-soft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinnabar/35 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-light"
              aria-label={`显示挖空：${token.value}`}
            >
              {token.value}
            </span>
          ),
        )}
      </div>
    )
  }

  return (
    <div
      className={cn(
        'space-y-2 font-serif text-[20px] leading-[2] tracking-[0.045em] text-ink sm:text-[22px]',
        className,
      )}
    >
      {sentences.map((sentence, index) => (
        <p key={`${sentence}-${index}`}>{sentence}</p>
      ))}
    </div>
  )
}

export function countClozeBlanks(original: string, keywords: string[]): number {
  return tokenizeCloze(original, keywords).filter((token) => token.type === 'blank').length
}
