import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import {
  IconArrowRight,
  IconChevronLeft,
  IconFile,
  IconInfo,
  IconPencil,
  IconTrash,
} from '../components/Icons'
import {
  deletePrescriptionRecord,
  loadPrescriptionRecords,
  type PrescriptionRecord,
} from '../lib/prescriptionStorage'
import { parsePrescription } from '../lib/prescriptionParse'

function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function PrescriptionListPage() {
  const [records, setRecords] = useState<PrescriptionRecord[]>([])

  useEffect(() => {
    setRecords(loadPrescriptionRecords())
  }, [])

  const remove = (record: PrescriptionRecord) => {
    if (
      !window.confirm(
        `删除「${record.name || '未命名处方'}」和它的 AI 复盘？此操作不可恢复。`,
      )
    ) {
      return
    }
    deletePrescriptionRecord(record.id)
    setRecords(loadPrescriptionRecords())
  }

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <Link
            to="/study"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回学习"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-[0.22em] text-ink-faint">PRESCRIPTION STUDY</p>
            <h1 className="mt-0.5 font-serif text-[18px] font-semibold text-ink">跟师方研习</h1>
          </div>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
          自己用的处方复盘：先拆药查本经与近似成方，再按需请 AI 做病机、剂量与辨证复核。
        </p>
      </header>

      <main className="flex-1 px-4 pb-8 pt-3">
        <div className="rounded-2xl border border-amber/25 bg-amber-soft/50 px-3 py-2.5">
          <div className="flex items-start gap-2">
            <IconInfo className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
            <div>
              <p className="text-[10px] font-medium text-amber">只填方药与症状</p>
              <p className="mt-1 text-[10px] leading-relaxed text-ink-soft">
                不要填患者姓名、年龄、住址、联系方式。所有内容只保存在本机浏览器，AI 分析只在你点按钮时发送方药与症状。清理浏览器数据会一并删除，重要病案请另行备份。
              </p>
            </div>
          </div>
        </div>

        <Link
          to="/study/prescriptions/new"
          className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-cinnabar/25 bg-cinnabar-soft/45 px-4 py-3.5 shadow-card active:scale-[0.995]"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cinnabar text-paper-light">
              <IconPencil className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block font-serif text-[15px] font-semibold text-ink">新建处方复盘</span>
              <span className="mt-0.5 block text-[10px] text-ink-faint">
                录入症状与方药，先出本地分析，再决定要不要请 AI
              </span>
            </span>
          </span>
          <IconArrowRight className="h-4 w-4 shrink-0 text-cinnabar" />
        </Link>

        <div className="mt-5 flex items-baseline justify-between">
          <h2 className="font-serif text-[14px] font-semibold text-ink">本机处方</h2>
          <span className="text-[9px] text-ink-faint">{records.length} 条</span>
        </div>

        {records.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-paper-line bg-paper-light/40 px-4 py-10 text-center">
            <IconFile className="mx-auto h-6 w-6 text-ink-faint" />
            <p className="mt-2 text-[11px] text-ink-faint">还没有保存的处方。</p>
            <p className="mt-1 text-[10px] text-ink-faint">
              新建一条，整段粘贴病案即可，方名不用填。
            </p>
          </div>
        ) : (
          <div className="mt-2 space-y-2">
            {records.map((record) => {
              const herbCount = parsePrescription(record.herbText).length
              return (
                <div
                  key={record.id}
                  className="rounded-2xl border border-paper-line/80 bg-paper-light shadow-card"
                >
                  <Link
                    to={`/study/prescriptions/${encodeURIComponent(record.id)}`}
                    className="block px-4 pt-3 pb-2 active:scale-[0.995]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate font-serif text-[14px] font-semibold text-ink">
                        {record.name || '未命名处方'}
                      </p>
                      {record.aiAnswer ? (
                        <span className="shrink-0 rounded-full bg-jade-soft px-2 py-0.5 text-[9px] text-jade">
                          已复盘
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-paper-deep/60 px-2 py-0.5 text-[9px] text-ink-faint">
                          仅本地
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-1 text-[10px] text-ink-soft">
                      {herbCount} 味 · {record.herbText.replace(/\s+/g, ' ').slice(0, 60)}
                    </p>
                    {record.symptomText ? (
                      <p className="mt-1 line-clamp-1 text-[10px] text-ink-faint">
                        症状：{record.symptomText.replace(/\s+/g, ' ')}
                      </p>
                    ) : null}
                  </Link>
                  <div className="flex items-center justify-between border-t border-paper-line/50 px-4 py-1.5">
                    <span className="text-[9px] text-ink-faint">{formatTime(record.updatedAt)}</span>
                    <button
                      type="button"
                      onClick={() => remove(record)}
                      className="flex items-center gap-1 rounded-full px-2 py-1 text-[9px] text-cinnabar"
                      aria-label={`删除 ${record.name || '未命名处方'}`}
                    >
                      <IconTrash className="h-3 w-3" />
                      删除
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <Link
          to="/study"
          className="mt-4 flex items-center justify-center gap-1 rounded-full border border-paper-line bg-paper px-4 py-2 text-[10px] text-ink-soft"
        >
          返回学习区
        </Link>
      </main>
    </AppShell>
  )
}
