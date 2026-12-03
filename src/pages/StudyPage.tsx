import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useBooks } from '../context/BooksContext'
import { useStudy } from '../context/StudyContext'
import { findCurrentChapterIndex } from '../lib/chapterPlan'
import { saveChallengeSession } from '../lib/challengeStorage'
import { AppShell } from '../components/AppShell'
import { ChallengeConfigDialog, type ChallengeOptions } from '../components/ChallengeConfigDialog'
import { Seal } from '../components/Seal'
import { SettingsButton } from '../components/SettingsButton'
import {
  IconAlert,
  IconArrowRight,
  IconBook,
  IconChart,
  IconInfo,
  IconKeyboard,
} from '../components/Icons'

function shuffle<T>(items: T[]): T[] {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[swap]] = [result[swap], result[index]]
  }
  return result
}

export function StudyPage() {
  const { currentBook, chapters } = useBooks()
  const { progress } = useStudy()
  const navigate = useNavigate()
  const [challengeOpen, setChallengeOpen] = useState(false)
  const isChapterBook = currentBook.planUnit === 'chapter'
  const currentChapterIndex = findCurrentChapterIndex(chapters, progress) + 1
  const eligible = currentBook.clauses.filter((clause) => {
    const mastery = progress.items[clause.id]?.mastery
    return mastery === 'familiar' || mastery === 'fuzzy'
  })

  const startChallenge = (options: ChallengeOptions) => {
    const ordered =
      options.order === 'random' ? shuffle(eligible) : [...eligible]
    const itemIds = ordered
      .slice(0, Math.min(options.count, ordered.length))
      .map((clause) => clause.id)
    if (itemIds.length === 0) return
    saveChallengeSession({
      bookId: currentBook.id,
      itemIds,
      order: options.order,
      hints: options.hints,
    })
    setChallengeOpen(false)
    navigate('/challenge')
  }

  return (
    <AppShell>
      <header className="flex items-start justify-between gap-3 px-5 pb-2 pt-6">
        <div>
          <p className="text-[9px] tracking-[0.3em] text-ink-faint">STUDY</p>
          <h1 className="mt-0.5 font-serif text-[24px] font-semibold tracking-wide text-ink">
            学习
          </h1>
          <p className="mt-1 text-[11px] text-ink-faint">复习方法、统计与个人设置</p>
          {isChapterBook ? (
            <p className="mt-1 text-[10px] font-medium text-cinnabar">
              当前进度：正在背 第 {currentChapterIndex || 1} 篇
            </p>
          ) : null}
        </div>
        <SettingsButton />
      </header>

      <main className="flex flex-1 flex-col px-5 pb-8">
        <button
          type="button"
          onClick={() => setChallengeOpen(true)}
          className="mt-4 flex w-full items-center justify-between gap-3 rounded-2xl border border-cinnabar/20 bg-cinnabar-soft/45 px-4 py-4 text-left shadow-card transition active:scale-[0.995]"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cinnabar text-paper-light">
              <IconKeyboard className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-serif text-[16px] font-semibold text-ink">
                开启默写挑战
              </span>
              <span className="mt-0.5 block truncate text-[10px] text-ink-faint">
                从已背过的条文中抽题 · 当前题库 {eligible.length} 条
              </span>
            </span>
          </span>
          <IconArrowRight className="h-4 w-4 shrink-0 text-cinnabar" />
        </button>

        <div className="mt-4 rounded-2xl border border-amber/25 bg-amber-soft/55 p-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber/15 text-amber">
              <IconAlert className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-medium tracking-[0.18em] text-amber">
                合规与免责
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
                本应用所有古籍内容仅供中医经典学习与背诵参考，不构成任何医疗建议或诊疗依据。如有健康问题，请务必咨询专业执业医师。
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-[1.75rem] border border-paper-line/80 bg-paper-light px-6 py-10 text-center shadow-card">
          <Seal char="学" size="lg" className="mx-auto" />
          <h2 className="mt-5 font-serif text-2xl font-semibold tracking-wide text-ink">
            学习工具
          </h2>
          <p className="mt-2 text-sm text-ink-faint">默写挑战已上线</p>
          <p className="mx-auto mt-4 max-w-[260px] text-[11px] leading-relaxed text-ink-faint">
            先试试上方的默写挑战；更多复习方法与学习报告会陆续加入。现在也可以从底部「背诵」继续今天的任务。
          </p>
        </div>

        <div className="mt-4 grid gap-2.5">
          <Link
            to="/read"
            className="flex items-center justify-between rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3.5 text-left shadow-card transition active:scale-[0.995]"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-soft text-amber">
                <IconBook className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-medium text-ink">经文阅读</span>
                <span className="mt-0.5 block text-[10px] text-ink-faint">
                  按篇通读原文，展开查看历代名家注解
                </span>
              </span>
            </span>
            <IconArrowRight className="h-4 w-4 text-ink-faint" />
          </Link>

          <Link
            to="/stats"
            className="flex items-center justify-between rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3.5 text-left shadow-card transition active:scale-[0.995]"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
                <IconChart className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-medium text-ink">学习统计</span>
                <span className="mt-0.5 block text-[10px] text-ink-faint">
                  查看当前这本书的进度与打卡
                </span>
              </span>
            </span>
            <IconArrowRight className="h-4 w-4 text-ink-faint" />
          </Link>

          <Link
            to="/library"
            className="flex items-center justify-between rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3.5 text-left shadow-card transition active:scale-[0.995]"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-jade-soft text-jade">
                <IconBook className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-medium text-ink">当前书经文库</span>
                <span className="mt-0.5 block text-[10px] text-ink-faint">
                  按篇章查看条文，单条重背或批量练习
                </span>
              </span>
            </span>
            <IconArrowRight className="h-4 w-4 text-ink-faint" />
          </Link>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-2xl border border-dashed border-paper-line bg-paper-light/40 px-4 py-3">
          <IconInfo className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" />
          <p className="text-[10px] leading-relaxed text-ink-faint">
            生僻字读音词典和座右铭设置已收进右上角齿轮。
          </p>
        </div>
      </main>

      <ChallengeConfigDialog
        open={challengeOpen}
        onClose={() => setChallengeOpen(false)}
        bookTitle={currentBook.title}
        eligibleCount={eligible.length}
        onStart={startChallenge}
      />
    </AppShell>
  )
}
