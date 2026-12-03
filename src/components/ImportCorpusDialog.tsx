import { useEffect, useRef, useState } from 'react'
import type { ShanghanData } from '../types'
import { isCustomCorpus, shanghanData } from '../data'
import {
  buildImportedCorpus,
  mergeCorpora,
  parseCorpusFile,
} from '../lib/corpusImport'
import { clearCustomCorpus, markImportSuccess, saveCustomCorpus } from '../lib/corpusStorage'
import { cn } from '../lib/cn'
import { Modal } from './Modal'
import { IconAlert, IconFile, IconRotate, IconUpload } from './Icons'

type ImportMode = 'replace' | 'append'

const CSV_EXAMPLE = '篇章名称,条文序号,条文内容\n辨太阳病脉证并治上,1,太阳之为病...'
const JSON_EXAMPLE = '[{"chapter":"辨太阳病脉证并治上","number":"1","original":"太阳之为病..."}]'

interface ImportError {
  message: string
  detail?: string
}

export function ImportCorpusDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [corpus, setCorpus] = useState<ShanghanData | null>(null)
  const [rowCount, setRowCount] = useState(0)
  const [mode, setMode] = useState<ImportMode>('replace')
  const [error, setError] = useState<ImportError | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [confirmedCopyright, setConfirmedCopyright] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setFile(null)
    setCorpus(null)
    setRowCount(0)
    setMode('replace')
    setError(null)
    setBusy(false)
    setDragOver(false)
    setConfirmedCopyright(false)
  }, [open])

  const handleFile = async (nextFile: File | null) => {
    if (!nextFile) return
    setFile(nextFile)
    setCorpus(null)
    setRowCount(0)
    setError(null)
    setBusy(true)

    try {
      const rows = await parseCorpusFile(nextFile)
      setCorpus(buildImportedCorpus(rows))
      setRowCount(rows.length)
    } catch (importError) {
      setError({
        message: '导入失败，请检查文件格式',
        detail: importError instanceof Error ? importError.message : undefined,
      })
    } finally {
      setBusy(false)
    }
  }

  const nextCorpus =
    corpus && mode === 'append' ? mergeCorpora(shanghanData, corpus) : corpus
  const nextCount = nextCorpus
    ? nextCorpus.chapters.reduce((sum, chapter) => sum + chapter.items.length, 0)
    : 0

  const handleImport = () => {
    if (!corpus) return
    setBusy(true)
    try {
      const merged = mode === 'append' ? mergeCorpora(shanghanData, corpus) : corpus
      saveCustomCorpus(merged)
      markImportSuccess({
        count: merged.chapters.reduce((sum, chapter) => sum + chapter.items.length, 0),
        chapters: merged.chapters.length,
      })
      window.location.reload()
    } catch {
      setBusy(false)
      setError({
        message: '导入失败',
        detail: '无法写入本地存储，请检查浏览器是否允许保存网站数据或剩余空间。',
      })
    }
  }

  const handleRestore = () => {
    if (!window.confirm('恢复默认词库？导入的自定义词库会被移除，学习进度不会删除。')) return
    clearCustomCorpus()
    window.location.reload()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={confirmedCopyright ? '导入自定义词库' : '导入前请确认'}
      subtitle={confirmedCopyright ? '支持 .csv 与 .json，最多 5 MB' : '版权责任提示'}
      widthClass="sm:max-w-2xl"
    >
      {!confirmedCopyright ? (
        <div className="space-y-5 px-5 py-5 sm:px-6">
          <div className="rounded-2xl border border-amber/25 bg-amber-soft/55 p-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber/15 text-amber">
                <IconAlert className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="font-serif text-[15px] font-semibold leading-relaxed text-ink">
                  用户导入的内容需自行承担版权责任
                </p>
                <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
                  请确认你拥有导入内容的版权，或已获得合法授权。导入文件只保存在本机浏览器，不会上传服务器；因导入内容产生的版权纠纷由导入者自行负责。
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-paper-line bg-paper-light px-5 text-sm text-ink-soft transition active:scale-[0.99]"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => setConfirmedCopyright(true)}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal transition active:scale-[0.99]"
            >
              我已知晓，继续导入
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5 px-5 py-5 sm:px-6">
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.json,text/csv,application/json"
          className="hidden"
          onChange={(event) => {
            const selected = event.target.files?.[0] ?? null
            event.target.value = ''
            void handleFile(selected)
          }}
        />

        <div
          onDragOver={(event) => {
            event.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragOver(false)
            void handleFile(event.dataTransfer.files?.[0] ?? null)
          }}
          className={cn(
            'rounded-2xl border-2 border-dashed px-5 py-6 text-center transition-colors',
            dragOver
              ? 'border-cinnabar/50 bg-cinnabar-soft/40'
              : 'border-paper-line bg-paper-light/50',
          )}
        >
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
            {file ? <IconFile className="h-5 w-5" /> : <IconUpload className="h-5 w-5" />}
          </span>
          <p className="mt-3 text-sm font-medium text-ink">
            {file ? file.name : '点击选择或拖入词库文件'}
          </p>
          <p className="mt-1 text-[11px] text-ink-faint">
            {file
              ? `${(file.size / 1024).toFixed(1)} KB · 选择另一个文件可重新解析`
              : 'CSV 表头：篇章名称,条文序号,条文内容'}
          </p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-paper-line bg-paper px-4 text-xs text-ink-soft transition hover:border-cinnabar/35 hover:text-cinnabar"
          >
            <IconUpload className="h-3.5 w-3.5" />
            {file ? '重新选择文件' : '选择文件'}
          </button>
        </div>

        {busy ? (
          <div className="flex items-center justify-center gap-2 py-2 text-xs text-ink-faint">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-paper-line border-t-cinnabar" />
            正在解析文件…
          </div>
        ) : null}

        {error ? (
          <div className="rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/60 px-4 py-3">
            <div className="flex items-start gap-2">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-cinnabar" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-cinnabar-deep">{error.message}</p>
                {error.detail ? (
                  <p className="mt-1 text-[11px] leading-relaxed text-cinnabar-deep/75">
                    {error.detail}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {corpus ? (
          <div className="rounded-2xl border border-jade/20 bg-jade-soft/60 px-4 py-3">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-jade text-paper-light">
                ✓
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-jade">
                  解析成功：{rowCount} 条 · {corpus.chapters.length} 篇
                </p>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-jade/75">
                  {corpus.chapters.map((chapter) => chapter.title).join('、')}
                </p>
              </div>
            </div>
          </div>
        ) : null}

        <div>
          <p className="mb-2 text-[11px] font-medium tracking-wide text-ink-faint">导入方式</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode('replace')}
              aria-pressed={mode === 'replace'}
              className={cn(
                'rounded-2xl border px-4 py-3 text-left transition',
                mode === 'replace'
                  ? 'border-cinnabar/35 bg-cinnabar-soft/60'
                  : 'border-paper-line/80 bg-paper-light hover:border-cinnabar/20',
              )}
            >
              <p className="text-sm font-medium text-ink">替换当前词库</p>
              <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">
                只保留导入文件中的条文；原学习记录仍在浏览器里。
              </p>
            </button>
            <button
              type="button"
              onClick={() => setMode('append')}
              aria-pressed={mode === 'append'}
              className={cn(
                'rounded-2xl border px-4 py-3 text-left transition',
                mode === 'append'
                  ? 'border-cinnabar/35 bg-cinnabar-soft/60'
                  : 'border-paper-line/80 bg-paper-light hover:border-cinnabar/20',
              )}
            >
              <p className="text-sm font-medium text-ink">追加到当前词库</p>
              <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">
                同篇章同条文号会覆盖内容，并保留原学习进度。
              </p>
            </button>
          </div>
        </div>

        <details className="rounded-2xl border border-paper-line/70 bg-paper-light/50 px-4 py-3">
          <summary className="cursor-pointer text-[11px] font-medium text-ink-soft">
            查看数据格式
          </summary>
          <div className="mt-3 space-y-3">
            <div>
              <p className="text-[10px] font-medium text-ink-faint">CSV</p>
              <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-paper px-3 py-2 text-[10px] leading-relaxed text-ink-soft">
                {CSV_EXAMPLE}
              </pre>
            </div>
            <div>
              <p className="text-[10px] font-medium text-ink-faint">JSON</p>
              <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-paper px-3 py-2 text-[10px] leading-relaxed text-ink-soft">
                {JSON_EXAMPLE}
              </pre>
            </div>
            <p className="text-[10px] leading-relaxed text-ink-faint">
              文件会先按 UTF-8 解析；若不是 UTF-8，会尝试按 GB18030 / GBK 解码，兼容 Excel 导出的中文 CSV。
            </p>
          </div>
        </details>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={handleImport}
            disabled={!corpus || busy}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <IconUpload className="h-4 w-4" />
            {corpus ? `导入并应用（${nextCount} 条）` : '导入并应用'}
          </button>
          {isCustomCorpus ? (
            <button
              type="button"
              onClick={handleRestore}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-paper-line bg-paper-light px-4 text-xs text-ink-soft transition hover:text-cinnabar"
            >
              <IconRotate className="h-3.5 w-3.5" />
              恢复默认词库
            </button>
          ) : null}
        </div>

        <p className="text-[10px] leading-relaxed text-ink-faint">
          当前词库：{shanghanData.source}。导入只保存在本机浏览器，不会上传服务器。
        </p>
      </div>
      )}
    </Modal>
  )
}
