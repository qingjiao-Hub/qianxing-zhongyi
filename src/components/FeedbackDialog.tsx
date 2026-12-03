import { useState } from 'react'
import { useBooks } from '../context/BooksContext'
import { IconCopy, IconMail } from './Icons'
import { Modal } from './Modal'

const TEMPLATE = `条文号：
问题类型：原文 / 标点 / 异文 / 其他
我看到的版本：
建议改为：
参考出处：`

export function FeedbackDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState('')
  const { currentBook } = useBooks()

  const mailto = `mailto:?subject=${encodeURIComponent(
    `《${currentBook.title}》背诵内容纠错`,
  )}&body=${encodeURIComponent(`${TEMPLATE}\n\n应用版本：${currentBook.data.version}`)}`

  const copyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(TEMPLATE)
      setCopied(true)
      setCopyError('')
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopyError('复制失败，请长按下方文字手动复制。')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="纠错反馈"
      subtitle="底本与文字校勘，欢迎指正"
      widthClass="sm:max-w-lg"
    >
      <div className="space-y-5 px-5 py-5 text-sm text-ink-soft sm:px-6">
        <p className="leading-relaxed">
          如果发现条文、标点或底本信息有误，请复制下面的模板，记录条文号与参考版本，再通过邮件发送。
        </p>

        <div className="rounded-2xl border border-paper-line/80 bg-paper-light p-4">
          <p className="mb-2 text-[11px] font-medium tracking-wide text-ink-faint">反馈模板</p>
          <pre className="whitespace-pre-wrap break-words font-sans text-[13px] leading-7 text-ink">
            {TEMPLATE}
          </pre>
        </div>

        {copyError ? <p className="text-xs text-cinnabar">{copyError}</p> : null}

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={copyTemplate}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-paper-line bg-paper-light px-4 text-sm font-medium text-ink transition active:scale-[0.99]"
          >
            <IconCopy className="h-4 w-4" />
            {copied ? '已复制' : '复制模板'}
          </button>
          <a
            href={mailto}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-cinnabar px-4 text-sm font-medium text-paper-light shadow-seal transition active:scale-[0.99]"
          >
            <IconMail className="h-4 w-4" />
            用邮件发送
          </a>
        </div>

        <p className="text-[11px] leading-relaxed text-ink-faint">
          邮件链接不会预设收件人；请在邮件应用中填写你部署时配置的反馈地址。本条说明也会随应用一起保留。
        </p>
      </div>
    </Modal>
  )
}
