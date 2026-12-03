import { useEffect, useState } from 'react'
import { Modal } from './Modal'
import { cn } from '../lib/cn'
import { NOTE_MAX_LENGTH, sanitizeNote } from '../lib/noteStorage'

export function NoteEditorDialog({
  open,
  onClose,
  clauseNumber,
  original,
  defaultNote,
  overrideNote,
  onSave,
  onReset,
}: {
  open: boolean
  onClose: () => void
  clauseNumber: string
  original: string
  /** 内建提要（只读基准） */
  defaultNote: string
  /** 已保存的用户提示；没有则为 undefined */
  overrideNote?: string
  onSave: (text: string) => void
  onReset: () => void
}) {
  const [text, setText] = useState(overrideNote ?? defaultNote)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (!open) return
    setText(overrideNote ?? defaultNote)
    setTouched(false)
  }, [open, overrideNote, defaultNote])

  const draft = sanitizeNote(text)
  const canSave = draft.trim().length > 0 && draft !== (overrideNote ?? defaultNote)

  const handleSave = () => {
    if (!draft.trim()) return
    onSave(draft)
    onClose()
  }

  const handleReset = () => {
    onReset()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="编辑学习提示"
      subtitle={`第 ${clauseNumber} 条 · 只保存在本机，不改动词库文件`}
      widthClass="sm:max-w-lg"
    >
      <div className="space-y-4 px-5 py-5 sm:px-6">
        <p className="line-clamp-3 rounded-xl border border-paper-line/70 bg-paper-light px-3 py-2.5 font-serif text-[12px] leading-relaxed text-ink-soft">
          {original}
        </p>

        <div className="rounded-2xl border border-paper-line/80 bg-paper-light p-4">
          <label htmlFor="note-input" className="text-[11px] font-medium text-ink-faint">
            我的学习提示
          </label>
          <textarea
            id="note-input"
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setTouched(true)
            }}
            maxLength={NOTE_MAX_LENGTH}
            rows={4}
            autoFocus
            placeholder="例如：桂枝汤证主条，营卫不和，汗出恶风脉缓"
            className="mt-2 w-full resize-none border-b border-paper-line bg-transparent pb-2 font-serif text-[13px] leading-relaxed text-ink outline-none transition placeholder:text-ink-faint/60 focus:border-cinnabar/50"
          />
          <div className="mt-2 flex items-center justify-between text-[10px] text-ink-faint">
            <span>最多 {NOTE_MAX_LENGTH} 字，清空后保存等于恢复内建提要</span>
            <span className="tabular-nums">
              {draft.length}/{NOTE_MAX_LENGTH}
            </span>
          </div>
        </div>

        {overrideNote ? (
          <p className="rounded-xl bg-amber-soft/60 px-3 py-2 text-[11px] text-amber">
            当前显示的是你的自定义提示，内建提要仍保留在词库中。
          </p>
        ) : null}

        <div className="flex items-center gap-2">
          {overrideNote ? (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-10 items-center justify-center rounded-full border border-paper-line bg-paper px-3.5 text-[11px] text-ink-soft transition hover:border-cinnabar/30 hover:text-cinnabar"
            >
              恢复内建提要
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto inline-flex min-h-10 items-center justify-center rounded-full border border-paper-line bg-paper px-3.5 text-[11px] text-ink-soft transition hover:border-cinnabar/30"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            className={cn(
              'inline-flex min-h-10 items-center justify-center rounded-full px-4 text-[11px] font-medium transition',
              canSave
                ? 'bg-cinnabar text-paper-light shadow-seal active:scale-[0.99]'
                : 'cursor-not-allowed bg-ink/[0.06] text-ink-faint',
            )}
          >
            {touched ? '保存' : '保存'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
