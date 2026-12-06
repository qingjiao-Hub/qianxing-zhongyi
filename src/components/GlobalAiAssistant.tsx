import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { buildTutorSystemPrompt } from '../config/aiPrompt'
import { COMPLIANCE_NOTICE, checkMedicalRequest } from '../lib/compliance'
import { streamTutorChat } from '../lib/tutorApi'
import { MarkdownText } from './MarkdownText'
import { IconArrowRight, IconSparkle, IconX } from './Icons'

interface AssistantMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
}

interface PageContext {
  bookTitle?: string
  author?: string
  volume?: string
  selection?: string
}

function contextText(context: PageContext | null): string {
  if (!context) return ''
  return [
    context.bookTitle ? `《${context.bookTitle}》${context.author ? `，${context.author}` : ''}` : '',
    context.volume ? `当前卷：${context.volume}` : '',
    context.selection ? `用户选中的原文：${context.selection.slice(0, 1200)}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

export function GlobalAiAssistant() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<AssistantMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [context, setContext] = useState<PageContext | null>(null)
  const [streamingId, setStreamingId] = useState<number | null>(null)
  const nextId = useRef(1)
  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<PageContext>).detail
      if (detail) setContext(detail)
      setOpen(true)
      window.setTimeout(() => inputRef.current?.focus(), 120)
    }
    window.addEventListener('dsh-open-ai', onOpen as EventListener)
    return () => window.removeEventListener('dsh-open-ai', onOpen as EventListener)
  }, [])

  useEffect(() => {
    if (!open) return
    bottomRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages, loading, open])

  useEffect(
    () => () => {
      abortRef.current?.abort()
    },
    [],
  )

  const send = async (raw?: string) => {
    const content = (raw ?? input).trim()
    if (!content || loading) return
    const user: AssistantMessage = { id: nextId.current++, role: 'user', content }
    const guard = checkMedicalRequest(content)
    if (guard.blocked) {
      setMessages((previous) => [
        ...previous,
        user,
        { id: nextId.current++, role: 'assistant', content: guard.message },
      ])
      setInput('')
      return
    }
    const history = [...messages, user]
      .filter((message) => message.content.trim())
      .map((message) => ({ role: message.role, content: message.content }))
    setMessages((previous) => [...previous, user])
    setInput('')
    setLoading(true)
    setStreamingId(null)

    const assistantId = nextId.current++
    let answer = ''
    let started = false
    const controller = new AbortController()
    abortRef.current?.abort()
    abortRef.current = controller
    const append = (delta: string) => {
      answer += delta
      if (!started) {
        started = true
        setLoading(false)
        setMessages((previous) => [
          ...previous,
          { id: assistantId, role: 'assistant', content: answer },
        ])
        setStreamingId(assistantId)
        return
      }
      setMessages((previous) =>
        previous.map((message) =>
          message.id === assistantId ? { ...message, content: answer } : message,
        ),
      )
    }

    try {
      await streamTutorChat({
        messages: history,
        systemPrompt: buildTutorSystemPrompt('free'),
        context: contextText(context),
        signal: controller.signal,
        onDelta: append,
      })
      if (!started && answer) append(answer)
    } catch (reason) {
      if (controller.signal.aborted) return
      const text = reason instanceof Error ? reason.message : '请求失败，请稍后再试。'
      setMessages((previous) => [
        ...previous,
        {
          id: assistantId,
          role: 'assistant',
          content: `> 请求失败：${text}`,
        },
      ])
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false)
        setStreamingId(null)
      }
    }
  }

  const openAssistant = () => {
    if (location.pathname.startsWith('/classics/')) {
      const selection = window.getSelection()?.toString().trim()
      const bookTitle = document.querySelector('header h1')?.textContent?.trim()
      const volume = document.querySelector('main h2')?.textContent?.trim()
      if (bookTitle || selection) {
        setContext({
          bookTitle: bookTitle || undefined,
          volume: volume || undefined,
          selection: selection || undefined,
        })
      }
    }
    setOpen(true)
    window.setTimeout(() => inputRef.current?.focus(), 120)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void send()
    }
  }

  if (location.pathname === '/tutor') return null

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={openAssistant}
          aria-label="打开 AI 助手"
          className="fixed bottom-[calc(76px+env(safe-area-inset-bottom))] right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-cinnabar text-paper-light shadow-lift transition active:scale-95"
        >
          <IconSparkle className="h-5 w-5" />
        </button>
      ) : null}

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/25 backdrop-blur-[1px]">
          <section className="flex max-h-[82dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-3xl border border-paper-line/80 bg-paper shadow-lift">
            <header className="flex shrink-0 items-center justify-between border-b border-paper-line/60 px-4 py-3">
              <div className="min-w-0">
                <p className="font-serif text-[15px] font-semibold text-ink">AI 助手</p>
                <p className="mt-0.5 truncate text-[9px] text-ink-faint">
                  自由对话 · 可角色扮演
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="关闭 AI 助手"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-paper-line/80 text-ink-faint"
              >
                <IconX className="h-4 w-4" />
              </button>
            </header>

            {context ? (
              <div className="shrink-0 border-b border-paper-line/50 bg-paper-deep/45 px-4 py-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-2 text-[9px] leading-relaxed text-ink-faint">
                    正在参考：{contextText(context).replace(/\n/g, ' · ')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setContext(null)}
                    className="shrink-0 text-[9px] text-cinnabar"
                  >
                    清除
                  </button>
                </div>
              </div>
            ) : null}

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
              {messages.length === 0 ? (
                <div className="py-8 text-center">
                  <IconSparkle className="mx-auto h-7 w-7 text-cinnabar/65" />
                  <p className="mt-2 text-[12px] text-ink-soft">有什么想法，直接说。</p>
                  <p className="mt-1 text-[10px] text-ink-faint">
                    可以让我扮演角色、解释概念，也可以结合你正在看的这一页。
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {messages.map((message) =>
                    message.role === 'user' ? (
                      <div key={message.id} className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-cinnabar px-3 py-2 text-[12px] leading-relaxed text-paper-light">
                          {message.content}
                        </div>
                      </div>
                    ) : (
                      <div key={message.id} className="flex items-start gap-2">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
                          <IconSparkle className="h-3 w-3" />
                        </span>
                        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-paper-line/70 bg-paper-light px-3 py-2.5">
                          <div className="text-[11px] leading-relaxed text-ink-soft">
                            <MarkdownText text={message.content} />
                            {streamingId === message.id ? (
                              <span className="ml-0.5 inline-block h-3 w-1 animate-pulse bg-cinnabar align-middle" />
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ),
                  )}
                  {loading ? (
                    <div className="flex items-center gap-1.5 px-1 text-[10px] text-ink-faint">
                      思考中
                      <span className="flex gap-0.5">
                        {[0, 1, 2].map((index) => (
                          <span
                            key={index}
                            className="h-1 w-1 animate-bounce rounded-full bg-cinnabar/60"
                            style={{ animationDelay: `${index * 120}ms` }}
                          />
                        ))}
                      </span>
                    </div>
                  ) : null}
                  <div ref={bottomRef} />
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-paper-line/60 px-3 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2">
              <div className="flex items-end gap-2 rounded-2xl border border-paper-line/80 bg-paper-light p-1.5 shadow-card">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={onKeyDown}
                  rows={1}
                  maxLength={2000}
                  enterKeyHint="send"
                  placeholder="问点什么…"
                  aria-label="问 AI 助手"
                  className="max-h-28 min-h-9 flex-1 resize-none bg-transparent px-1.5 py-1.5 text-[12px] leading-relaxed text-ink outline-none placeholder:text-ink-faint/60"
                />
                <button
                  type="button"
                  onClick={() => void send()}
                  disabled={!input.trim() || loading}
                  aria-label="发送给 AI 助手"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cinnabar text-paper-light disabled:opacity-35"
                >
                  <IconArrowRight className="h-4 w-4 -rotate-45" />
                </button>
              </div>
              <p className="mt-1.5 text-center text-[9px] leading-relaxed text-ink-faint">
                {COMPLIANCE_NOTICE}
              </p>
            </div>
          </section>
        </div>
      ) : null}
    </>
  )
}
