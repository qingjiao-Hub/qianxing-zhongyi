import { useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { MottoDialog } from '../components/MottoDialog'
import { PinyinDictionaryDialog } from '../components/PinyinDictionaryDialog'
import { useBooks } from '../context/BooksContext'
import { useMotto } from '../context/MottoContext'
import { cn } from '../lib/cn'
import {
  backupAgeDays,
  exportBackup,
  getLastBackupAt,
  importBackup,
  parseBackup,
} from '../lib/backup'
import {
  IconArrowRight,
  IconBook,
  IconChevronLeft,
  IconFile,
  IconInfo,
  IconSettings,
  IconSparkle,
  IconUpload,
  IconVolume,
} from '../components/Icons'

function SettingsRow({
  icon,
  title,
  subtitle,
  action,
  onClick,
}: {
  icon: ReactNode
  title: string
  subtitle: string
  action?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3.5 text-left shadow-card transition active:scale-[0.995]"
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
          {icon}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-medium text-ink">{title}</span>
          <span className="mt-0.5 block truncate text-[10px] text-ink-faint">{subtitle}</span>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-[10px] text-ink-faint">
        {action}
        <IconArrowRight className="h-3.5 w-3.5" />
      </span>
    </button>
  )
}

export function SettingsPage() {
  const { currentBook } = useBooks()
  const { motto, canEdit, daysSinceFirstUse } = useMotto()
  const [mottoOpen, setMottoOpen] = useState(false)
  const [pinyinOpen, setPinyinOpen] = useState(false)
  const [error, setError] = useState('')
  const [backupNotice, setBackupNotice] = useState('')
  const [lastBackupAt, setLastBackupAt] = useState(() => getLastBackupAt())
  const fileInputRef = useRef<HTMLInputElement>(null)

  const backupAge = backupAgeDays(lastBackupAt)
  const backupLabel = lastBackupAt ? `上次备份：${backupAge ?? 0} 天前` : '还没备份过'
  const backupOverdue = backupAge !== null && backupAge > 14

  const editMotto = () => {
    if (!canEdit) {
      setError('坚持 3 天才能更换座右铭哦，继续加油！')
      return
    }
    setError('')
    setMottoOpen(true)
  }

  const handleExport = () => {
    try {
      exportBackup()
      setError('')
      setLastBackupAt(getLastBackupAt())
      setBackupNotice('已导出备份文件。')
    } catch {
      setBackupNotice('')
      setError('导出失败，请检查浏览器是否允许下载。')
    }
  }

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBackupNotice('')
    setError('')
    let raw = ''
    try {
      raw = await file.text()
    } catch {
      setError('读取文件失败。')
      return
    }
    const parsed = parseBackup(raw)
    if (!parsed.ok) {
      setError(parsed.error)
      return
    }
    if (!window.confirm('这会覆盖你现在的进度，且无法撤销')) return
    try {
      const count = importBackup(parsed.value)
      setBackupNotice(`已恢复 ${count} 项，请手动刷新页面`)
    } catch {
      setError('导入失败，可能是浏览器存储空间不足。')
    }
  }

  return (
    <AppShell>
      <header className="px-5 pb-3 pt-5">
        <div className="flex items-center gap-3">
          <Link
            to="/study"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft transition active:scale-95"
            aria-label="返回学习"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div>
            <p className="text-[9px] tracking-[0.26em] text-ink-faint">SETTINGS</p>
            <h1 className="mt-0.5 font-serif text-[22px] font-semibold tracking-wide text-ink">
              设置
            </h1>
          </div>
          <span className="ml-auto flex h-9 w-9 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
            <IconSettings className="h-4 w-4" />
          </span>
        </div>
      </header>

      <main className="flex-1 px-5 pb-8">
        <section className="space-y-2.5">
          <SettingsRow
            icon={<IconSparkle className="h-4 w-4" />}
            title="修改座右铭"
            subtitle={motto?.text ?? '还没有设置座右铭'}
            action={canEdit ? '可修改' : `还差 ${Math.max(0, 3 - daysSinceFirstUse)} 天`}
            onClick={editMotto}
          />

          <SettingsRow
            icon={<IconVolume className="h-4 w-4" />}
            title="生僻字读音词典"
            subtitle="自建词条优先于内置读音，下次遇到自动应用"
            action="管理"
            onClick={() => setPinyinOpen(true)}
          />

          <Link
            to="/stats"
            className="flex items-center justify-between gap-3 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3.5 shadow-card transition active:scale-[0.995]"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-jade-soft text-jade">
                <IconInfo className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-medium text-ink">学习统计</span>
                <span className="mt-0.5 block text-[10px] text-ink-faint">当前书：{currentBook.title}</span>
              </span>
            </span>
            <IconArrowRight className="h-3.5 w-3.5 text-ink-faint" />
          </Link>

          <Link
            to="/library"
            className="flex items-center justify-between gap-3 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3.5 shadow-card transition active:scale-[0.995]"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-soft text-amber">
                <IconBook className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-medium text-ink">当前书经文库</span>
                <span className="mt-0.5 block text-[10px] text-ink-faint">单条重背与批量练习</span>
              </span>
            </span>
            <IconArrowRight className="h-3.5 w-3.5 text-ink-faint" />
          </Link>
        </section>

        <section className="mt-5 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-soft text-amber">
                <IconFile className="h-3.5 w-3.5" />
              </span>
              <h2 className="text-sm font-semibold tracking-wide text-ink">进度备份</h2>
            </div>
            <span className={cn('text-[10px]', backupOverdue ? 'text-cinnabar' : 'text-ink-faint')}>
              {backupLabel}
            </span>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
            导出会原样保存本机全部进度。建议在换手机或清理缓存前备份。
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-paper-line bg-paper px-3 text-xs font-medium text-ink-soft transition active:scale-[0.99]"
            >
              <IconFile className="h-3.5 w-3.5" />
              导出备份
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-paper-line bg-paper px-3 text-xs font-medium text-ink-soft transition active:scale-[0.99]"
            >
              <IconUpload className="h-3.5 w-3.5" />
              导入备份
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            aria-label="选择备份文件"
            onChange={handleImport}
          />
          {backupNotice ? (
            <p className="mt-3 rounded-xl bg-jade-soft px-3 py-2 text-[10px] leading-relaxed text-jade">
              {backupNotice}
            </p>
          ) : null}
        </section>

        {error ? (
          <p className="mt-3 rounded-xl bg-cinnabar-soft/60 px-3 py-2 text-[11px] text-cinnabar-deep">
            {error}
          </p>
        ) : !canEdit ? (
          <p className="mt-3 rounded-xl bg-amber-soft/50 px-3 py-2 text-[11px] text-amber">
            座右铭锁定中：连续打卡满 3 天，或首次使用满 3 天后可修改。
          </p>
        ) : null}

        <section className="mt-5 rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-jade-soft text-jade">
              <IconInfo className="h-3.5 w-3.5" />
            </span>
            <h2 className="text-sm font-semibold tracking-wide text-ink">数据来源与版权声明</h2>
          </div>
          <ol className="mt-3 list-decimal space-y-2.5 pl-4 text-[10px] leading-relaxed text-ink-faint marker:text-ink-faint/70">
            <li>
              本应用内所有古籍原文（如《伤寒论》《金匮要略》等）均属于公共领域（Public
              Domain），仅供个人学习与背诵交流使用，不构成任何医疗诊断建议。
            </li>
            <li>
              本应用内《伤寒论》历代名家注解数据（成无己、柯琴等），来源于开源语料库
              Tao-Shanghan-Corpus，遵循 CC BY 4.0 协议。
            </li>
            <li>
              现代标点、排版及简写提要由本应用独立整理，未经许可请勿用于商业用途。
            </li>
            <li>
              医家典籍模块的古籍文本来源于 Tao-Shanghan-Corpus (CC BY 4.0)，属于公有领域，仅供学术参考。
            </li>
          </ol>
          <p className="mt-3 border-t border-paper-line/60 pt-2 text-[9px] tracking-wide text-ink-faint/80">
            Public Domain · CC BY 4.0
          </p>
        </section>

        <p className="mt-6 text-center text-[10px] leading-relaxed text-ink-faint">
          词库：{currentBook.data.source}
          <br />
          学习进度按书籍分别保存在当前浏览器。
        </p>
      </main>

      <MottoDialog
        open={mottoOpen}
        mode="edit"
        onClose={() => {
          setMottoOpen(false)
          setError('')
        }}
      />
      <PinyinDictionaryDialog open={pinyinOpen} onClose={() => setPinyinOpen(false)} />
    </AppShell>
  )
}
