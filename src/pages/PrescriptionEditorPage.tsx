import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { IconChevronLeft, IconInfo, IconSparkle } from '../components/Icons'
import { PrescriptionAnalysisView } from '../components/PrescriptionAnalysisView'
import { analyzePrescriptionLocal } from '../lib/prescriptionAnalysis'
import {
  autoPrescriptionName,
  splitCaseText,
} from '../lib/prescriptionIntake'
import {
  getPrescriptionRecord,
  savePrescriptionRecord,
} from '../lib/prescriptionStorage'

/**
 * 新建 / 编辑处方。
 * 主入口是「整段病案粘贴」，方名不用填：本地会自己找最相近成方。
 * 本地分析边打字边算，AI 只放在详情页，避免误触联网。
 */
export function PrescriptionEditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const existing = useMemo(() => (id ? getPrescriptionRecord(id) : null), [id])

  const [caseText, setCaseText] = useState('')
  const [herbText, setHerbText] = useState(existing?.herbText ?? '')
  const [symptomText, setSymptomText] = useState(existing?.symptomText ?? '')
  const [intakeHint, setIntakeHint] = useState('')

  const analysis = useMemo(
    () => (herbText.trim() ? analyzePrescriptionLocal(herbText, 3) : null),
    [herbText],
  )

  if (id && !existing) {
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

  const applyIntake = (raw: string) => {
    const intake = splitCaseText(raw)
    if (!raw.trim()) {
      setIntakeHint('先把病案整段粘进来。')
      return
    }
    setHerbText(intake.herbText)
    setSymptomText(intake.symptomText)
    setIntakeHint(
      intake.herbCount > 0
        ? `已拆出 ${intake.herbCount} 味药、${intake.symptomCount} 段症状；方名不用填，下面会自己找底方。`
        : '没拆出药味。可以在下面手动填方药，或检查药名/剂量写法。',
    )
  }

  const splitCase = () => applyIntake(caseText)

  const save = () => {
    if (!herbText.trim()) return
    const record = savePrescriptionRecord(
      {
        // 不知道方名就自动按前几味药 + 日期命名，不需要用户先知道方。
        name: existing?.name || autoPrescriptionName(herbText),
        herbText,
        symptomText,
      },
      existing?.id,
    )
    navigate(`/study/prescriptions/${encodeURIComponent(record.id)}`)
  }

  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <Link
            to={existing ? `/study/prescriptions/${encodeURIComponent(existing.id)}` : '/study/prescriptions'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-[0.22em] text-ink-faint">
              {existing ? 'EDIT PRESCRIPTION' : 'NEW PRESCRIPTION'}
            </p>
            <h1 className="mt-0.5 font-serif text-[18px] font-semibold text-ink">
              {existing ? '修改处方' : '新建处方复盘'}
            </h1>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 pb-10 pt-3">
        <div className="rounded-2xl border border-amber/25 bg-amber-soft/50 px-3 py-2.5">
          <div className="flex items-start gap-2">
            <IconInfo className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
            <p className="text-[10px] leading-relaxed text-ink-soft">
              只填方药与症状，不要填患者姓名、年龄、住址、联系方式。内容只存本机浏览器；AI 分析只在详情页点按钮时发送。
            </p>
          </div>
        </div>

        <div className="mt-3 rounded-2xl border border-jade/25 bg-jade-soft/30 px-3 py-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-serif text-[14px] font-semibold text-ink">整段粘贴病案</p>
              <p className="mt-0.5 text-[9px] text-ink-faint">
                方名不用填。症状、舌脉、方药一起粘，自动拆开。
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-jade/10 px-2 py-0.5 text-[9px] text-jade">
              不用先知道方
            </span>
          </div>
          <textarea
            value={caseText}
            onChange={(event) => setCaseText(event.target.value)}
            onPaste={(event) => {
              const pasted = event.clipboardData.getData('text')
              if (!pasted.trim()) return
              // 等默认粘贴写入后再拆，少点一次按钮。
              window.setTimeout(() => applyIntake(pasted), 0)
            }}
            rows={7}
            placeholder={
              '不自主眨眼、清嗓子；舌微红，苔白腻，无华。\n处方：射干6g、郁金6g、蜜炙枇杷叶9g、淡豆豉6g、小通草4g……'
            }
            className="mt-2 w-full resize-y rounded-xl border border-paper-line/80 bg-paper-light px-3 py-2 text-[12px] leading-relaxed text-ink outline-none focus:border-jade/50"
          />
          <button
            type="button"
            onClick={splitCase}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full bg-jade px-4 py-2 text-[11px] font-medium text-paper-light shadow-seal"
          >
            <IconSparkle className="h-3.5 w-3.5" />
            自动拆出方药与症状
          </button>
          {intakeHint ? (
            <p className="mt-1.5 text-[9px] leading-relaxed text-ink-soft">{intakeHint}</p>
          ) : null}
        </div>

        <label className="mt-3 block">
          <span className="flex items-baseline justify-between">
            <span className="text-[10px] font-medium tracking-[0.16em] text-ink-faint">
              方药（自动拆出后可修改）
            </span>
            <span className="text-[9px] text-ink-faint">{herbText.trim().length} 字</span>
          </span>
          <textarea
            value={herbText}
            onChange={(event) => setHerbText(event.target.value)}
            rows={6}
            placeholder={'桂枝 9g\n白芍 9g\n甘草 6g\n生姜 9g\n大枣 12枚'}
            className="mt-1 w-full resize-y rounded-xl border border-paper-line/80 bg-paper-light px-3 py-2 font-serif text-[13px] leading-relaxed text-ink outline-none focus:border-cinnabar/50"
          />
          <span className="mt-1 block text-[9px] text-ink-faint">
            支持克数、古法量（三两、十二枚），也支持「桂枝9g白芍9g」这种无分隔粘贴。
          </span>
        </label>

        <label className="mt-3 block">
          <span className="text-[10px] font-medium tracking-[0.16em] text-ink-faint">
            症状 / 舌脉（不要写患者身份信息）
          </span>
          <textarea
            value={symptomText}
            onChange={(event) => setSymptomText(event.target.value)}
            rows={5}
            placeholder={'恶风、汗出、头项强痛、脉浮缓；舌淡红苔薄白。\n病程、寒热、饮食二便等有则填，没有可留空。'}
            className="mt-1 w-full resize-y rounded-xl border border-paper-line/80 bg-paper-light px-3 py-2 text-[12px] leading-relaxed text-ink outline-none focus:border-cinnabar/50"
          />
        </label>

        <button
          type="button"
          onClick={save}
          disabled={!herbText.trim()}
          className={`mt-4 w-full rounded-full px-4 py-2.5 text-[12px] font-medium shadow-seal ${
            herbText.trim()
              ? 'bg-cinnabar text-paper-light'
              : 'bg-paper-deep text-ink-faint'
          }`}
        >
          {existing ? '保存修改' : '保存到本机并查看分析'}
        </button>
        <p className="mt-1.5 text-center text-[9px] text-ink-faint">
          保存后进入详情页，可再点「请老师复盘」调用 AI。
        </p>

        <div className="mt-5 border-t border-paper-line/60 pt-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-[15px] font-semibold text-ink">本地分析预览</h2>
            <span className="text-[9px] text-ink-faint">不联网 · 实时</span>
          </div>
          <div className="mt-2">
            {analysis ? (
              <PrescriptionAnalysisView analysis={analysis} />
            ) : (
              <p className="rounded-2xl border border-dashed border-paper-line bg-paper-light/40 px-4 py-6 text-center text-[11px] text-ink-faint">
                填了方药就会在这里拆药、查本经药条、找最相近成方。
              </p>
            )}
          </div>
        </div>
      </main>
    </AppShell>
  )
}
