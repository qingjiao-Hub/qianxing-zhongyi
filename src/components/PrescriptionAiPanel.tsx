import { useEffect, useRef, useState } from 'react'
import { MarkdownText } from './MarkdownText'
import { IconSparkle } from './Icons'
import type { PrescriptionAnalysis } from '../lib/prescriptionAnalysis'
import {
  PRESCRIPTION_AI_CHUNKS,
  PRESCRIPTION_AI_DISABLED_MESSAGE,
  PRESCRIPTION_AI_ENABLED,
  analyzePrescriptionWithAi,
} from '../lib/prescriptionAi'
import {
  savePrescriptionAiAnswer,
  type PrescriptionRecord,
} from '../lib/prescriptionStorage'

interface PrescriptionAiPanelProps {
  record: PrescriptionRecord
  analysis: PrescriptionAnalysis
  onSaved?: (record: PrescriptionRecord) => void
}

function formatTime(timestamp: number | null): string {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/**
 * AI 层入口。只有用户点按钮才会联网；结果写回本机记录。
 */
export function PrescriptionAiPanel({ record, analysis, onSaved }: PrescriptionAiPanelProps) {
  const [answer, setAnswer] = useState(record.aiAnswer)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    setAnswer(record.aiAnswer)
  }, [record.id, record.aiAnswer])

  useEffect(
    () => () => {
      abortRef.current?.abort()
    },
    [],
  )

  const run = async () => {
    if (!PRESCRIPTION_AI_ENABLED || loading) return
    setLoading(true)
    setError('')
    setAnswer('')
    setProgress({ done: 0, total: PRESCRIPTION_AI_CHUNKS.length })
    const controller = new AbortController()
    abortRef.current = controller
    let streamed = ''
    try {
      const full = await analyzePrescriptionWithAi({
        herbText: record.herbText,
        symptomText: record.symptomText,
        analysis,
        signal: controller.signal,
        onDelta: (delta) => {
          streamed += delta
          setAnswer(streamed)
        },
        onProgress: (done, total) => setProgress({ done, total }),
      })
      if (controller.signal.aborted) return
      const text = full || streamed
      setAnswer(text)
      const saved = savePrescriptionAiAnswer(record.id, text)
      if (saved) onSaved?.(saved)
    } catch (reason: unknown) {
      if (controller.signal.aborted) return
      const message = reason instanceof Error ? reason.message : '请求失败，请稍后重试。'
      setError(message)
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  const stop = () => {
    abortRef.current?.abort()
    setLoading(false)
  }

  return (
    <section className="mt-4 rounded-2xl border border-jade/25 bg-jade-soft/30 px-3 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-jade text-paper-light">
            <IconSparkle className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="font-serif text-[15px] font-semibold text-ink">老师复盘 · AI</p>
            <p className="mt-0.5 text-[9px] text-ink-faint">
              病机、鉴别、方义、剂量、加减、替代方、辨证复核、学习总结，以及含思考的完整病案
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-jade/10 px-2 py-0.5 text-[9px] text-jade">
          {PRESCRIPTION_AI_ENABLED ? '唯一联网' : 'AI 已关闭'}
        </span>
      </div>

      <p className="mt-2 text-[9px] leading-relaxed text-ink-faint">
        {PRESCRIPTION_AI_ENABLED
          ? '只有点下面按钮时，才把方药和症状发给 AI；结果只存本机，不写服务端。未点按钮时页面完全离线。'
          : PRESCRIPTION_AI_DISABLED_MESSAGE}
      </p>

      {answer ? (
        <div className="mt-2 rounded-xl border border-paper-line/60 bg-paper-light px-3 py-3">
          <MarkdownText text={answer} />
        </div>
      ) : loading ? (
        <p className="mt-2 animate-soft-pulse rounded-xl bg-paper-light/70 px-3 py-3 text-[10px] text-ink-soft">
          老师正在并排看方：
          {progress.total > 0
            ? `已完成 ${progress.done}/${progress.total} 段`
            : '准备中'}
          ，十二节分十段同时写，约 1 分钟，请勿关闭页面…
        </p>
      ) : null}

      {PRESCRIPTION_AI_ENABLED ? (
        <>
          {error ? (
            <p className="mt-2 rounded-xl border border-cinnabar/25 bg-cinnabar-soft/40 px-3 py-2 text-[10px] leading-relaxed text-cinnabar">
              AI 复盘未完成：{error}
              <br />
              本地分析不受影响；可稍后重试，或检查 /api/chat 是否已部署、服务端是否配了 DEEPSEEK_API_KEY。
            </p>
          ) : null}

          <div className="mt-2.5 flex items-center gap-2">
            {loading ? (
              <button
                type="button"
                onClick={stop}
                className="rounded-full border border-cinnabar/30 bg-paper-light px-4 py-2 text-[11px] text-cinnabar"
              >
                停止
              </button>
            ) : (
              <button
                type="button"
                onClick={run}
                className="rounded-full bg-jade px-4 py-2 text-[11px] font-medium text-paper-light shadow-seal"
              >
                {answer ? '重新生成复盘' : '请老师复盘'}
              </button>
            )}
            {answer && !loading ? (
              <span className="text-[9px] text-ink-faint">
                生成于 {formatTime(record.aiUpdatedAt) || '刚才'}
              </span>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  )
}
