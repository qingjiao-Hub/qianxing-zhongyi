import { useState } from 'react'
import { useBooks } from '../context/BooksContext'
import { FeedbackDialog } from './FeedbackDialog'

export function Disclaimer({ compact = false }: { compact?: boolean }) {
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const { currentBook } = useBooks()
  const { data, isCustomCorpus, isMock, title } = currentBook

  return (
    <>
      <footer
        className={`border-t border-paper-line/60 text-[11px] leading-relaxed text-ink-faint ${
          compact ? 'mt-6 pt-4' : 'mt-8 pt-5'
        }`}
      >
        <p className="font-medium text-ink-soft">
          {isCustomCorpus
            ? '词库来源：用户导入'
            : isMock
              ? `示例词库：${data.source}`
              : `底本：${data.source}`}
        </p>
        <p className="mt-1">{data.editionNote}</p>
        <p className="mt-2">
          本应用仅用于《{title}》学习背诵，不构成医疗建议。请勿依据本应用自行用药或诊断。
        </p>
        <p className="mt-2 text-ink-faint/80">公开背诵版 · 进度仅存本机，建议每周导出备份</p>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span>内容版本：{data.version}</span>
          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="rounded-full border border-paper-line/80 px-2.5 py-1 text-[10px] text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
          >
            纠错反馈
          </button>
        </div>
      </footer>
      <FeedbackDialog open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </>
  )
}
