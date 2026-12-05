import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { PrescriptionAiPanel } from '../components/PrescriptionAiPanel'
import { PrescriptionAnalysisView } from '../components/PrescriptionAnalysisView'
import {
  IconChevronLeft,
  IconPencil,
  IconTrash,
} from '../components/Icons'
import { analyzePrescriptionLocal } from '../lib/prescriptionAnalysis'
import {
  deletePrescriptionRecord,
  getPrescriptionRecord,
  type PrescriptionRecord,
} from '../lib/prescriptionStorage'

function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function PrescriptionDetailPage() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [record, setRecord] = useState<PrescriptionRecord | null>(() =>
    getPrescriptionRecord(id),
  )

  useEffect(() => {
    setRecord(getPrescriptionRecord(id))
  }, [id])

  const analysis = useMemo(
    () => (record ? analyzePrescriptionLocal(record.herbText, 3) : null),
    [record],
  )

  if (!record || !analysis) {
    return (
      <AppShell showNav={false}>
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <p className="text-[12px] text-ink">这条处方不在本机，可能已被删除。</p>
          <Link
            to="/study/prescriptions"
            className="mt-3 rounded-full bg-cinnabar px-4 py-2 text-[11px] text-paper-light"
          >
            返回处方列表
          </Link>
        </div>
      </AppShell>
    )
  }

  const remove = () => {
    if (!window.confirm('删除这条处方和它的 AI 复盘？此操作不可恢复。')) return
    deletePrescriptionRecord(record.id)
    navigate('/study/prescriptions', { replace: true })
  }

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <Link
            to="/study/prescriptions"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回处方列表"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-[0.22em] text-ink-faint">PRESCRIPTION STUDY</p>
            <h1 className="mt-0.5 truncate font-serif text-[19px] font-semibold text-ink">
              {record.name || '未命名处方'}
            </h1>
          </div>
          <Link
            to={`/study/prescriptions/${encodeURIComponent(record.id)}/edit`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="修改处方"
          >
            <IconPencil className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={remove}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-cinnabar/20 bg-cinnabar-soft/40 text-cinnabar"
            aria-label="删除处方"
          >
            <IconTrash className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-[9px] text-ink-faint">记录于 {formatTime(record.createdAt)}</p>
        <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-ink-soft">
          方药：{record.herbText.replace(/\s+/g, ' ')}
        </p>
      </header>

      <main className="flex-1 px-4 pb-10 pt-3">
        <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-4 py-3 shadow-card">
          <p className="text-[9px] tracking-[0.18em] text-ink-faint">症状 / 舌脉</p>
          <p className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed text-ink-soft">
            {record.symptomText || '未填写。辨证复核会受影响，AI 会说明证据不足。'}
          </p>
        </section>

        <PrescriptionAiPanel
          record={record}
          analysis={analysis}
          onSaved={(saved) => setRecord(saved)}
        />

        <div className="mt-4">
          <PrescriptionAnalysisView analysis={analysis} />
        </div>

        <div className="mt-4 rounded-2xl border border-amber/25 bg-amber-soft/45 px-3 py-2.5">
          <p className="text-[10px] leading-relaxed text-ink-soft">
            本页只作经典学习与处方复盘，不构成诊疗建议；AI 的推演可能有误，出处以「本地事实」里可点的原典条目为准。
          </p>
        </div>
      </main>
    </AppShell>
  )
}
