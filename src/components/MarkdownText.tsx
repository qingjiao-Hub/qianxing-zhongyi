import type { ReactNode } from 'react'

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let key = 0

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index))
    const token = match[0]
    if (token.startsWith('**')) {
      nodes.push(
        <strong key={`b-${key++}`} className="font-semibold text-ink">
          {token.slice(2, -2)}
        </strong>,
      )
    } else if (token.startsWith('`')) {
      nodes.push(
        <code key={`c-${key++}`} className="rounded bg-ink/[0.06] px-1 py-0.5 text-[0.9em]">
          {token.slice(1, -1)}
        </code>,
      )
    } else {
      nodes.push(
        <em key={`i-${key++}`} className="italic text-ink-soft">
          {token.slice(1, -1)}
        </em>,
      )
    }
    lastIndex = match.index + token.length
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex))
  return nodes
}

export function MarkdownText({ text }: { text: string }) {
  const lines = text.split('\n')
  const blocks: ReactNode[] = []
  let listItems: string[] = []
  let key = 0

  const flushList = () => {
    if (listItems.length === 0) return
    blocks.push(
      <ul key={`ul-${key++}`} className="my-2 list-disc space-y-1.5 pl-5 marker:text-cinnabar/60">
        {listItems.map((item, index) => (
          <li key={`li-${index}`} className="pl-0.5">
            {renderInline(item)}
          </li>
        ))}
      </ul>,
    )
    listItems = []
  }

  for (const rawLine of lines) {
    const line = rawLine.trimEnd()
    if (line.startsWith('- ')) {
      listItems.push(line.slice(2))
      continue
    }
    flushList()

    if (line.startsWith('### ')) {
      blocks.push(
        <h3 key={`h3-${key++}`} className="mt-4 font-serif text-[15px] font-semibold text-cinnabar first:mt-0">
          {renderInline(line.slice(4))}
        </h3>,
      )
    } else if (line.startsWith('## ')) {
      blocks.push(
        <h2 key={`h2-${key++}`} className="mt-4 font-serif text-lg font-semibold text-ink first:mt-0">
          {renderInline(line.slice(3))}
        </h2>,
      )
    } else if (line.startsWith('> ')) {
      blocks.push(
        <blockquote key={`q-${key++}`} className="my-2 border-l-2 border-cinnabar/30 pl-3 text-ink-soft">
          {renderInline(line.slice(2))}
        </blockquote>,
      )
    } else if (line.trim() === '') {
      // blank line separates blocks
    } else {
      blocks.push(
        <p key={`p-${key++}`} className="my-2 leading-relaxed text-ink-soft">
          {renderInline(line)}
        </p>,
      )
    }
  }
  flushList()

  return <div className="text-[13px] leading-relaxed">{blocks}</div>
}
