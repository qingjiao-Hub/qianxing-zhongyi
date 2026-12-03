import { useState } from 'react'
import { usePinyin } from '../context/PinyinContext'
import { cn } from '../lib/cn'
import { Modal } from './Modal'
import { IconTrash } from './Icons'

export function PinyinDictionaryDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { entries, addEntry, removeEntry } = usePinyin()
  const [term, setTerm] = useState('')
  const [readings, setReadings] = useState('')
  const [error, setError] = useState('')

  const submit = () => {
    const result = addEntry(term, readings)
    if (!result.ok) {
      setError(result.error ?? '保存失败')
      return
    }
    setTerm('')
    setReadings('')
    setError('')
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="生僻字读音词典"
      subtitle="自建读音优先于内置读音"
      widthClass="sm:max-w-lg"
    >
      <div className="space-y-5 px-5 py-5 sm:px-6">
        <div className="rounded-2xl border border-paper-line/80 bg-paper-light p-4">
          <p className="text-[11px] font-medium text-ink-faint">添加词条</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1.35fr]">
            <input
              value={term}
              onChange={(event) => {
                setTerm(event.target.value.slice(0, 20))
                setError('')
              }}
              placeholder="词，例如：几几"
              className="min-h-10 rounded-xl border border-paper-line bg-paper px-3 text-sm text-ink outline-none transition placeholder:text-ink-faint/65 focus:border-cinnabar/40"
            />
            <input
              value={readings}
              onChange={(event) => {
                setReadings(event.target.value.slice(0, 80))
                setError('')
              }}
              placeholder="读音，例如：shū shū / jǐ jǐ"
              className="min-h-10 rounded-xl border border-paper-line bg-paper px-3 text-sm text-ink outline-none transition placeholder:text-ink-faint/65 focus:border-cinnabar/40"
            />
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-[10px] text-ink-faint">多个读音用 `/` 分隔</p>
            <button
              type="button"
              onClick={submit}
              className="inline-flex min-h-9 items-center justify-center rounded-full bg-cinnabar px-4 text-xs font-medium text-paper-light transition active:scale-[0.99]"
            >
              添加并应用
            </button>
          </div>
          {error ? <p className="mt-2 text-[11px] text-cinnabar">{error}</p> : null}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11px] font-medium text-ink-faint">我的词条</p>
            <span className="text-[10px] text-ink-faint">{entries.length} 条</span>
          </div>
          {entries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-paper-line bg-paper-light/50 px-4 py-8 text-center">
              <p className="font-serif text-sm text-ink-soft">还没有自定义读音</p>
              <p className="mt-1 text-[10px] text-ink-faint">
                添加后，背诵卡片会自动应用你的读音。
              </p>
            </div>
          ) : (
            <div className="divide-y divide-paper-line/60 overflow-hidden rounded-2xl border border-paper-line/80 bg-paper-light">
              {entries.map((entry) => (
                <div key={entry.term} className="flex items-center gap-3 px-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="font-serif text-sm text-ink">{entry.term}</span>
                    <span className="ml-2 text-[11px] text-ink-faint">
                      （{entry.readings}）
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeEntry(entry.term)}
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-faint transition hover:bg-cinnabar-soft/50 hover:text-cinnabar',
                    )}
                    aria-label={`删除 ${entry.term} 的读音`}
                  >
                    <IconTrash className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="text-[10px] leading-relaxed text-ink-faint">
          自建词条只保存在当前浏览器，不会上传。遇到相同词条时，自建读音优先于词库内置读音。
        </p>
      </div>
    </Modal>
  )
}
