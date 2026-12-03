import { useMemo, useState } from 'react'
import { useBooks } from '../context/BooksContext'
import { AppShell } from '../components/AppShell'
import { AnnotationsPanel } from '../components/AnnotationsPanel'
import { Disclaimer } from '../components/Disclaimer'
import { Seal } from '../components/Seal'
import { IconChevronRight } from '../components/Icons'

/**
 * 学习区「经文阅读」：按篇通读原文，展开历代名家注解。
 * 注解只出现在这里；背诵卡片保持干净（原文 / 拼音 / 首字 / 提要）。
 */
export function ReadPage() {
  const { currentBook, chapters } = useBooks()
  const [chapterId, setChapterId] = useState(() => chapters[0]?.id ?? '')

  const chapter = useMemo(
    () => chapters.find((item) => item.id === chapterId) ?? chapters[0],
    [chapters, chapterId],
  )

  return (
    <AppShell>
      <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-6">
        <div className="min-w-0">
          <p className="text-[9px] tracking-[0.3em] text-ink-faint">READING</p>
          <h1 className="mt-0.5 font-serif text-[24px] font-semibold tracking-wide text-ink">
            经文阅读
          </h1>
          <p className="mt-1 text-[11px] text-ink-faint">
            《{currentBook.title}》 · {chapters.length} 篇 · 展开可看历代名家注解
          </p>
        </div>
        <Seal char="读" size="md" />
      </header>

      <main className="flex-1 px-5 pb-8">
        <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3 shadow-card">
          <label
            htmlFor="chapter-select"
            className="text-[10px] font-medium tracking-wide text-ink-faint"
          >
            选择篇章
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <select
              id="chapter-select"
              value={chapter?.id ?? ''}
              onChange={(event) => setChapterId(event.target.value)}
              className="min-h-10 w-full min-w-0 flex-1 appearance-none rounded-xl border border-paper-line bg-paper px-3 text-[12px] text-ink outline-none transition focus:border-cinnabar/50"
            >
              {chapters.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}（{item.items.length} 条）
                </option>
              ))}
            </select>
            <IconChevronRight className="h-4 w-4 shrink-0 rotate-90 text-ink-faint" />
          </div>
        </section>

        {chapter ? (
          <section className="mt-4 space-y-3">
            <div className="flex items-baseline justify-between gap-2 px-1">
              <h2 className="min-w-0 truncate font-serif text-[16px] font-semibold text-ink">
                {chapter.title}
              </h2>
              <span className="shrink-0 text-[10px] text-ink-faint">
                共 {chapter.items.length} 条
              </span>
            </div>

            {chapter.items.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 w-6 shrink-0 text-right font-serif text-sm font-semibold tabular-nums text-cinnabar/70">
                    {item.number}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-[15px] leading-[1.95] tracking-[0.02em] text-ink">
                      {item.original}
                    </p>
                    {item.note ? (
                      <p className="mt-2 rounded-xl bg-[#f7f0e1] px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
                        {item.note}
                      </p>
                    ) : null}
                    <AnnotationsPanel annotations={item.annotations} />
                  </div>
                </div>
              </article>
            ))}
          </section>
        ) : (
          <p className="mt-6 rounded-2xl border border-dashed border-paper-line px-4 py-10 text-center text-[12px] text-ink-faint">
            这本书还没有可阅读的条文。
          </p>
        )}

        <Disclaimer compact />
      </main>
    </AppShell>
  )
}
