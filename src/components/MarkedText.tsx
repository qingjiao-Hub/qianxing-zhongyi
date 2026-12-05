import { highlightParts } from '../lib/caseBrowse'

export function MarkedText({
  text,
  query,
}: {
  text: string
  query?: string | null
}) {
  return (
    <>
      {highlightParts(text, query).map((part, index) =>
        part.mark ? (
          <mark
            key={`${index}-${part.text}`}
            className="rounded-sm bg-amber-soft px-0.5 text-ink"
          >
            {part.text}
          </mark>
        ) : (
          <span key={`${index}-${part.text}`}>{part.text}</span>
        ),
      )}
    </>
  )
}
