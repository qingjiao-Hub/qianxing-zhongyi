import { useEffect, useState } from 'react'
import { useMotto } from '../context/MottoContext'
import { MOTTO_RECOMMENDATIONS } from '../lib/mottoStorage'
import { cn } from '../lib/cn'
import { Modal } from './Modal'
import { IconSparkle } from './Icons'

export function MottoDialog({
  open,
  mode,
  onClose,
}: {
  open: boolean
  mode: 'create' | 'edit'
  onClose: () => void
}) {
  const { motto, canEdit, saveMotto } = useMotto()
  const [text, setText] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setText(motto?.text ?? MOTTO_RECOMMENDATIONS[0])
    setError('')
  }, [motto?.text, open])

  const submit = () => {
    const result = saveMotto(text)
    if (!result.ok) {
      setError(result.error ?? '保存失败')
      return
    }
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'create' ? '写下一句座右铭' : '修改座右铭'}
      subtitle={
        mode === 'create'
          ? '它会显示在背诵页顶部，陪你完成今天的默背'
          : '连续打卡满 3 天后可以更换'
      }
      widthClass="sm:max-w-lg"
      hideClose={mode === 'create'}
    >
      <div className="space-y-5 px-5 py-5 sm:px-6">
        <div className="rounded-2xl border border-paper-line/80 bg-paper-light p-4">
          <label htmlFor="motto-input" className="text-[11px] font-medium text-ink-faint">
            我的座右铭
          </label>
          <input
            id="motto-input"
            value={text}
            onChange={(event) => {
              setText(event.target.value.slice(0, 40))
              setError('')
            }}
            maxLength={40}
            autoFocus
            placeholder="例如：博极医源，精勤不倦"
            className="mt-2 w-full border-b border-paper-line bg-transparent pb-2 font-serif text-lg text-ink outline-none transition placeholder:text-ink-faint/60 focus:border-cinnabar/50"
          />
          <div className="mt-2 flex items-center justify-between text-[10px] text-ink-faint">
            <span>最多 40 个字</span>
            <span className="tabular-nums">{text.length}/40</span>
          </div>
        </div>

        <div>
          <p className="mb-2 text-[11px] text-ink-faint">或者选一句推荐</p>
          <div className="flex flex-col gap-2">
            {MOTTO_RECOMMENDATIONS.map((recommendation) => (
              <button
                key={recommendation}
                type="button"
                onClick={() => {
                  setText(recommendation)
                  setError('')
                }}
                className={cn(
                  'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left font-serif text-sm transition',
                  text === recommendation
                    ? 'border-cinnabar/30 bg-cinnabar-soft/60 text-cinnabar-deep'
                    : 'border-paper-line/80 bg-paper-light text-ink-soft hover:border-cinnabar/25',
                )}
              >
                <IconSparkle className="h-4 w-4 shrink-0" />
                {recommendation}
              </button>
            ))}
          </div>
        </div>

        {mode === 'edit' && !canEdit ? (
          <p className="rounded-xl bg-amber-soft/60 px-3 py-2 text-[11px] text-amber">
            坚持 3 天才能更换座右铭哦，继续加油！
          </p>
        ) : null}
        {error ? (
          <p className="rounded-xl bg-cinnabar-soft/60 px-3 py-2 text-[11px] text-cinnabar-deep">
            {error}
          </p>
        ) : null}

        <button
          type="button"
          onClick={submit}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal transition active:scale-[0.99]"
        >
          <IconSparkle className="h-4 w-4" />
          {mode === 'create' ? '保存并开始' : '保存座右铭'}
        </button>

        {mode === 'create' ? (
          <p className="text-center text-[10px] leading-relaxed text-ink-faint">
            保存后 3 天内不可修改；连续打卡满 3 天后可重新编辑。
          </p>
        ) : null}
      </div>
    </Modal>
  )
}

export function MottoGate() {
  const { motto } = useMotto()
  if (motto) return null
  return <MottoDialog open mode="create" onClose={() => undefined} />
}
