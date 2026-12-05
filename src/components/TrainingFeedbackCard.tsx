import type { FeedbackItem, TrainingFeedback } from '../lib/trainingFeedback'
import { cn } from '../lib/cn'

function ItemLine({ item, showNature = false }: { item: FeedbackItem; showNature?: boolean }) {
  const label = [item.dimension, showNature ? item.nature : ''].filter(Boolean).join(' · ')
  return (
    <div className="rounded-lg bg-paper px-2.5 py-2">
      {label ? <p className="text-[9px] font-medium text-ink-faint">{label}</p> : null}
      {item.quote ? (
        <p className="mt-0.5 border-l-2 border-paper-line pl-2 text-[10px] leading-relaxed text-ink-soft">
          「{item.quote}」
        </p>
      ) : null}
      {item.why ? (
        <p className="mt-1 text-[10px] leading-relaxed text-ink-soft">{item.why}</p>
      ) : null}    </div>
  )
}

function Group({
  title,
  tone,
  items,
  empty,
  showNature = false,
}: {
  title: string
  tone: string
  items: FeedbackItem[]
  empty?: string
  showNature?: boolean
}) {
  return (
    <section>
      <h3 className={cn('text-[10px] font-medium', tone)}>{title}</h3>
      {items.length === 0 ? (
        <p className="mt-1 text-[9px] text-ink-faint">{empty ?? '无'}</p>
      ) : (
        <div className="mt-1 space-y-1">
          {items.map((item, index) => (
            <ItemLine key={`${item.type}-${index}-${item.quote}`} item={item} showNature={showNature} />
          ))}
        </div>
      )}
    </section>
  )
}

export function TrainingFeedbackCard({ feedback }: { feedback: TrainingFeedback }) {
  return (
    <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-serif text-[15px] font-semibold text-ink">AI 点评</h2>
        <span className="text-[9px] text-ink-faint">双轴反馈</span>
      </div>
      <div className="mt-3 space-y-3">
        <Group title="✅ 可保留" tone="text-jade" items={feedback.keep} empty="暂无" />
        <Group title="⚠ 有问题" tone="text-cinnabar" items={feedback.problems} showNature empty="暂无" />
        <Group title="◐ 不到位" tone="text-amber" items={feedback.shallow} empty="暂无" />
        <Group title="○ 漏掉的" tone="text-ink-faint" items={feedback.missed} empty="暂无" />
        <Group title="→ 下次怎么想" tone="text-[#2f5f8a]" items={feedback.next} empty="暂无" />
      </div>
      {!feedback.valid ? (
        <p className="mt-2 text-[9px] text-ink-faint">点评结构不完整，以上保留原文供参考。</p>
      ) : null}
    </section>
  )
}
