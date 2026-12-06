import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useBooks } from '../context/BooksContext'
import {
  buildTutorSystemPrompt,
  TUTOR_PERSPECTIVES,
  type TutorPerspective,
} from '../config/aiPrompt'
import { streamTutorChat } from '../lib/tutorApi'
import { COMPLIANCE_NOTICE, checkMedicalRequest } from '../lib/compliance'
import {
  buildWebSearchContext,
  fetchWebSearch,
  getCachedWebSearch,
  saveWebSearchCache,
  type WebSearchResult,
} from '../lib/websearch'
import {
  buildClassicContext,
  loadClassicIndex,
  searchClassics,
  type ClassicHit,
} from '../lib/classicSearch'
import { citationHref } from '../lib/citationTargets'
import { loadFormulas, loadHerbs, retrieveFormulaContext } from '../utils/ragMatcher'
import { AppShell } from '../components/AppShell'
import { MarkdownText } from '../components/MarkdownText'
import {
  IconArrowRight,
  IconChevronLeft,
  IconInfo,
  IconSparkle,
} from '../components/Icons'

interface ChatMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
  /** 本条回答对应的本次提问，用于联网检索。 */
  question?: string
  /** 本条回答检索到的典籍原文，渲染在回答下方，可点击跳转阅读器。 */
  references?: ClassicHit[]
  web?: {
    results: WebSearchResult[]
    answer: string
    error?: string
  }
}

const QUICK_QUESTIONS = ['解释本条', '历代医家争议', '系统论打比方']

function previewText(text: string, length = 40): string {
  const flat = text.replace(/\s+/g, '')
  return flat.length > length ? `${flat.slice(0, length)}…` : flat
}

function ClassicReferences({ hits }: { hits: ClassicHit[] }) {
  if (hits.length === 0) return null
  return (
    <div className="mt-2.5 border-t border-paper-line/60 pt-2">
      <p className="text-[9px] tracking-[0.18em] text-ink-faint">参考原文</p>
      <div className="mt-1.5 space-y-1.5">
        {hits.map((hit) => {
          const href = citationHref(hit.bookId, hit.segment)
          const content = (
            <>
              <span className="flex items-center gap-1.5 text-[10px] text-ink-soft">
                <span className="font-serif text-cinnabar">《{hit.bookTitle}》</span>
                <span className="min-w-0 flex-1 truncate">{hit.segment.ref}</span>
                <IconArrowRight className="h-3 w-3 shrink-0 -rotate-45 text-ink-faint" />
              </span>
              <span className="mt-0.5 block text-[10px] leading-relaxed text-ink-faint">
                {previewText(hit.segment.text)}
              </span>
            </>
          )
          return href ? (
            <Link
              key={hit.segment.anchor}
              to={href}
              className="block rounded-xl border border-paper-line/70 bg-paper px-2.5 py-2 transition active:scale-[0.99]"
            >
              {content}
            </Link>
          ) : (
            <button
              key={hit.segment.anchor}
              type="button"
              onClick={() => window.alert('这条参考原文暂时无法定位到目标版本，请稍后重试。')}
              className="block w-full rounded-xl border border-paper-line/70 bg-paper px-2.5 py-2 text-left transition active:scale-[0.99]"
            >
              {content}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function WebSearchSources({ results }: { results: WebSearchResult[] }) {
  return (
    <div className="mt-2.5 rounded-xl border border-amber/25 bg-amber-soft/35 px-3 py-2">
      <p className="text-[9px] font-medium text-amber">【网络检索 · 未经核对】</p>
      <div className="mt-1.5 space-y-1">
        {results.map((result) => (
          <p key={result.url} className="text-[9px] leading-relaxed text-ink-faint">
            · <a href={result.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
              {result.title || result.url}
            </a>
            （来源：{result.url}）⚠ 非经典原文
          </p>
        ))}
      </div>
    </div>
  )
}

export function TutorPage() {
  const { currentBook } = useBooks()
  const [perspective, setPerspective] = useState<TutorPerspective>('free')
  const [useLocalKnowledge, setUseLocalKnowledge] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const [streamingId, setStreamingId] = useState<number | null>(null)
  const [webLoadingId, setWebLoadingId] = useState<number | null>(null)
  const messageId = useRef(0)
  const abortRef = useRef<AbortController | null>(null)
  const webAbortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const bootedQuery = useRef(false)

  const scrollToBottom = () => {
    window.setTimeout(() => {
      bottomRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
    }, 50)
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, thinking])

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const onResize = () => {
      window.setTimeout(() => textareaRef.current?.scrollIntoView({ block: 'nearest' }), 80)
    }
    viewport.addEventListener('resize', onResize)
    return () => viewport.removeEventListener('resize', onResize)
  }, [])

  useEffect(
    () => () => {
      abortRef.current?.abort()
      webAbortRef.current?.abort()
    },
    [],
  )

  const send = async (raw?: string) => {
    const content = (raw ?? input).trim()
    if (!content || thinking) return

    const guard = checkMedicalRequest(content)
    if (guard.blocked) {
      setMessages((previous) => [
        ...previous,
        { id: messageId.current++, role: 'user', content },
        { id: messageId.current++, role: 'assistant', content: guard.message },
      ])
      setInput('')
      return
    }

    const userMessage: ChatMessage = {
      id: messageId.current++,
      role: 'user',
      content,
    }
    const history = [...messages, userMessage]
      .filter((message) => message.content.trim())
      .map((message) => ({ role: message.role, content: message.content }))

    setMessages((previous) => [...previous, userMessage])
    setInput('')
    setThinking(true)
    setStreamingId(null)

    const assistantId = messageId.current++
    let answer = ''
    let started = false
    const controller = new AbortController()
    abortRef.current = controller

    let context = ''
    let classicHits: ClassicHit[] = []
    if (useLocalKnowledge) {
      try {
        // 只有用户主动打开「参考本地典籍」时才检索，普通聊天不被知识库绑架。
        const [formulas, herbs, classicIndex] = await Promise.all([
          loadFormulas().catch(() => []),
          loadHerbs().catch(() => []),
          loadClassicIndex().catch(() => null),
        ])
        const formulaContext = formulas.length > 0 ? retrieveFormulaContext(content, formulas, herbs).context : ''
        if (classicIndex) classicHits = searchClassics(content, classicIndex)
        const classicContext = buildClassicContext(classicHits)
        context = [formulaContext, classicContext].filter(Boolean).join('\n\n').slice(0, 10000)
      } catch {
        // 本地资料不可用时仍允许自由对话。
      }
    }
    if (controller.signal.aborted) return

    const appendDelta = (delta: string) => {
      answer += delta
      if (!started) {
        started = true
        setThinking(false)
        setMessages((previous) => [
          ...previous,
          {
            id: assistantId,
            role: 'assistant',
            content: answer,
            question: content,
            references: classicHits.length > 0 ? classicHits : undefined,
          },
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

    streamTutorChat({
      messages: history,
      systemPrompt: buildTutorSystemPrompt(perspective),
      context,
      signal: controller.signal,
      onDelta: appendDelta,
    })
      .then(() => {
        if (controller.signal.aborted) return
        if (!started && answer) appendDelta(answer)
        setThinking(false)
        setStreamingId(null)
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        const message = reason instanceof Error ? reason.message : '请求失败，请稍后重试。'
        if (!started) {
          setMessages((previous) => [
            ...previous,
            {
              id: assistantId,
              role: 'assistant',
              content: `> 请求失败：${message}`,
              question: content,
            },
          ])
        } else {
          setMessages((previous) =>
            previous.map((item) =>
              item.id === assistantId
                ? { ...item, content: `${item.content}\n\n> 回答中断：${message}` }
                : item,
            ),
          )
        }
        setThinking(false)
        setStreamingId(null)
      })
  }

  const runWebSearch = async (message: ChatMessage) => {
    const query = message.question?.trim()
    if (!query || webLoadingId !== null) return
    setWebLoadingId(message.id)
    setMessages((previous) =>
      previous.map((item) =>
        item.id === message.id ? { ...item, web: { results: [], answer: '' } } : item,
      ),
    )
    try {
      let results = getCachedWebSearch(query)
      if (!results) {
        const response = await fetchWebSearch(query)
        results = response.results
        if (response.error || results.length === 0) {
          if (!response.error) saveWebSearchCache(query, [])
          setMessages((previous) =>
            previous.map((item) =>
              item.id === message.id
                ? { ...item, web: { results: [], answer: '', error: '未检索到相关内容' } }
                : item,
            ),
          )
          return
        }
        saveWebSearchCache(query, results)
      }
      if (results.length === 0) {
        setMessages((previous) =>
          previous.map((item) =>
            item.id === message.id
              ? { ...item, web: { results: [], answer: '', error: '未检索到相关内容' } }
              : item,
          ),
        )
        return
      }

      setMessages((previous) =>
        previous.map((item) =>
          item.id === message.id
            ? { ...item, web: { results: results ?? [], answer: '' } }
            : item,
        ),
      )
      const controller = new AbortController()
      webAbortRef.current?.abort()
      webAbortRef.current = controller
      let answer = ''
      await streamTutorChat({
        messages: [{ role: 'user', content: query }],
        systemPrompt: buildTutorSystemPrompt(perspective),
        context: buildWebSearchContext(results),
        signal: controller.signal,
        onDelta: (delta) => {
          answer += delta
          setMessages((previous) =>
            previous.map((item) =>
              item.id === message.id ? { ...item, web: { results: results ?? [], answer } } : item,
            ),
          )
        },
      })
    } catch {
      setMessages((previous) =>
        previous.map((item) =>
          item.id === message.id
            ? { ...item, web: { results: item.web?.results ?? [], answer: '', error: '未检索到相关内容' } }
            : item,
        ),
      )
    } finally {
      setWebLoadingId(null)
    }
  }

  // 从「医案还原」带着问题进入时，自动发起一次复盘提问，并把 q 从地址栏去掉。
  useEffect(() => {
    if (bootedQuery.current) return
    const question = searchParams.get('q')?.trim()
    if (!question) return
    bootedQuery.current = true
    setSearchParams({}, { replace: true })
    void send(question)
  }, [])

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      send()
    }
  }

  return (
    <AppShell showNav={false}>
      <div className="flex h-[100dvh] min-h-0 flex-col">
        <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
          <div className="flex items-center gap-2">
            <Link
              to="/study"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
              aria-label="返回学习"
            >
              <IconChevronLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0 flex-1 text-center">
              <p className="font-serif text-[17px] font-semibold tracking-wide text-ink">AI 导师</p>
              <p className="mt-0.5 truncate text-[9px] text-ink-faint">
                《{currentBook.title}》 · 自由对话 · 可角色扮演
              </p>
            </div>
            <IconSparkle className="h-4 w-4 shrink-0 text-cinnabar" />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-paper-line/70 bg-paper-light px-3 py-2">
            <span className="flex items-center gap-1.5 text-[10px] text-ink-faint">
              <IconInfo className="h-3.5 w-3.5" />
              角色 / 视角
            </span>
            <select
              value={perspective}
              onChange={(event) => setPerspective(event.target.value as TutorPerspective)}
              aria-label="导师视角"
              className="min-w-0 flex-1 bg-transparent text-right text-[11px] font-medium text-cinnabar outline-none"
            >
              {TUTOR_PERSPECTIVES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setUseLocalKnowledge((value) => !value)}
            aria-pressed={useLocalKnowledge}
            className={
              useLocalKnowledge
                ? 'mt-1.5 w-full rounded-xl border border-jade/30 bg-jade-soft/45 px-3 py-1.5 text-left text-[9px] text-jade'
                : 'mt-1.5 w-full rounded-xl border border-paper-line/70 bg-paper-light px-3 py-1.5 text-left text-[9px] text-ink-faint'
            }
          >
            参考本地典籍：{useLocalKnowledge ? '开 · 会检索方剂/本草/典籍' : '关 · 普通自由对话'}
          </button>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {messages.length === 0 && !thinking ? (
            <div className="flex flex-col items-center px-2 pt-8 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
                <IconSparkle className="h-7 w-7" />
              </span>
              <h1 className="mt-4 font-serif text-xl font-semibold text-ink">向 AI 导师提问</h1>
              <p className="mt-2 max-w-[270px] text-[11px] leading-relaxed text-ink-faint">
                自由对话，也可以让我扮演任何角色。需要时再打开本地典籍或联网检索，不会被固定模板打断。
              </p>
              <div className="mt-5 grid w-full max-w-[310px] gap-2">
                {QUICK_QUESTIONS.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => send(question)}
                    className="flex items-center justify-between rounded-xl border border-paper-line/80 bg-paper-light px-3.5 py-2.5 text-left text-[11px] text-ink-soft shadow-card transition active:scale-[0.99]"
                  >
                    {question}
                    <IconArrowRight className="h-3.5 w-3.5 text-cinnabar" />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="space-y-3">
            {messages.map((message) =>
              message.role === 'user' ? (
                <div key={message.id} className="flex justify-end">
                  <div className="max-w-[84%] rounded-2xl rounded-br-md bg-cinnabar px-3.5 py-2.5 text-[12px] leading-relaxed text-paper-light">
                    {message.content}
                  </div>
                </div>
              ) : (
                <div key={message.id} className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
                    <IconSparkle className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-paper-line/70 bg-paper-light px-3.5 py-3 shadow-card">
                    <MarkdownText text={message.content} />
                    {streamingId === message.id ? (
                      <span className="ml-0.5 inline-block h-3.5 w-1 animate-pulse bg-cinnabar align-middle" />
                    ) : null}
                    <ClassicReferences hits={message.references ?? []} />
                    {message.role === 'assistant' && message.content && streamingId !== message.id ? (
                      <div className="mt-2.5 border-t border-paper-line/60 pt-2">
                        {!message.web?.answer && !message.web?.error ? (
                          <button
                            type="button"
                            onClick={() => void runWebSearch(message)}
                            disabled={webLoadingId !== null}
                            className="rounded-full border border-cinnabar/25 bg-cinnabar-soft/35 px-3 py-1.5 text-[10px] text-cinnabar disabled:opacity-50"
                          >
                            {webLoadingId === message.id ? '正在检索…' : '联网查一下'}
                          </button>
                        ) : null}
                        {message.web?.error ? (
                          <p className="text-[10px] text-ink-faint">未检索到相关内容</p>
                        ) : null}
                        {message.web?.answer ? (
                          <>
                            <p className="text-[9px] font-medium text-cinnabar">结合网络检索的回答</p>
                            <div className="mt-1 text-[11px] leading-relaxed text-ink-soft">
                              <MarkdownText text={message.web.answer} />
                              {webLoadingId === message.id ? (
                                <span className="ml-0.5 inline-block h-3 w-1 animate-pulse bg-cinnabar align-middle" />
                              ) : null}
                            </div>
                            <WebSearchSources results={message.web.results} />
                          </>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              ),
            )}

            {thinking ? (
              <div className="flex items-start gap-2" aria-live="polite">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
                  <IconSparkle className="h-3.5 w-3.5" />
                </span>
                <div className="rounded-2xl rounded-tl-md border border-paper-line/70 bg-paper-light px-3.5 py-3 shadow-card">
                  <span className="flex items-center gap-1.5 text-[11px] text-ink-faint">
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
                  </span>
                </div>
              </div>
            ) : null}
            <div ref={bottomRef} />
          </div>
        </main>

        <div className="shrink-0 border-t border-paper-line/60 bg-paper/95 px-3 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-md">
          <div className="-mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1">
            {QUICK_QUESTIONS.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() => send(question)}
                disabled={thinking}
                className="shrink-0 rounded-full border border-paper-line/80 bg-paper-light px-2.5 py-1 text-[9px] text-ink-soft disabled:opacity-40"
              >
                {question}
              </button>
            ))}
          </div>
          <div className="flex items-end gap-2 rounded-2xl border border-paper-line/80 bg-paper-light p-2 shadow-card">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={onKeyDown}
              onFocus={scrollToBottom}
              rows={1}
              maxLength={1000}
              enterKeyHint="send"
              placeholder="向导师提问…"
              aria-label="向 AI 导师提问"
              className="max-h-28 min-h-9 flex-1 resize-none bg-transparent px-1.5 py-1.5 text-[13px] leading-relaxed text-ink outline-none placeholder:text-ink-faint/60"
            />
            <button
              type="button"
              onClick={() => send()}
              disabled={!input.trim() || thinking}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cinnabar text-paper-light shadow-seal transition disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="发送"
            >
              <IconArrowRight className="h-4 w-4 -rotate-45" />
            </button>
          </div>
          <p className="mt-1.5 text-center text-[9px] leading-relaxed text-ink-faint">
            {COMPLIANCE_NOTICE}
          </p>
        </div>
      </div>
    </AppShell>
  )
}
