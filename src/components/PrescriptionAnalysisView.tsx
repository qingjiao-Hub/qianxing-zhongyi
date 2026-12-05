import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { PrescriptionAnalysis } from '../lib/prescriptionAnalysis'
import { formatHerbDose } from '../lib/prescriptionParse'
import type { FormulaMatch } from '../lib/prescriptionMatch'

const RELATION_LABEL: Record<FormulaMatch['relation'], string> = {
  same: '组成一致',
  modified: '原方加减',
  partial: '有缺味',
}

function Chip({ children, tone = 'paper' }: { children: ReactNode; tone?: 'paper' | 'jade' | 'cinnabar' }) {
  const toneClass =
    tone === 'jade'
      ? 'border-jade/25 bg-jade-soft/50 text-jade'
      : tone === 'cinnabar'
        ? 'border-cinnabar/25 bg-cinnabar-soft/50 text-cinnabar'
        : 'border-paper-line/70 bg-paper text-ink-soft'
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] ${toneClass}`}>
      {children}
    </span>
  )
}

function HerbCard({ detail }: { detail: PrescriptionAnalysis['herbDetails'][number] }) {
  const herb = detail.herb
  const dose = formatHerbDose(herb)
  return (
    <section
      className={`rounded-2xl border px-3 py-2.5 shadow-card ${
        detail.found ? 'border-paper-line/80 bg-paper-light' : 'border-amber/30 bg-amber-soft/30'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link to={detail.href} className="font-serif text-[14px] font-semibold text-ink">
            {herb.name}
          </Link>
          {detail.entryName && detail.entryName !== herb.name ? (
            <span className="ml-1.5 text-[9px] text-ink-faint">库中作「{detail.entryName}」</span>
          ) : null}
          <p className="mt-0.5 text-[9px] text-ink-faint">
            原文：{herb.raw}
            {detail.found ? ` · ${detail.claimCount} 条主治` : ' · 药物库未收录'}
          </p>
        </div>
        {dose ? <Chip tone="cinnabar">{dose}</Chip> : null}
      </div>

      {!detail.found ? (
        <p className="mt-1.5 text-[10px] leading-relaxed text-ink-soft">
          这味药在本地药物库里没有对应条目，AI 分析时不会替它编造本经药条。请核对药名，或到药物库按别名再查一次。
        </p>
      ) : (
        <>
          {detail.shennong ? (
            <Link
              to={detail.shennong.href}
              className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-cinnabar/15 bg-cinnabar-soft/25 px-2.5 py-1.5"
            >
              <span className="min-w-0 truncate text-[10px] text-ink-soft">
                《{detail.shennong.bookName}》{detail.shennong.label}
              </span>
              <span className="shrink-0 text-[9px] text-cinnabar">本经药条 ›</span>
            </Link>
          ) : (
            <p className="mt-1.5 text-[9px] text-ink-faint">本经未收录这味药。</p>
          )}

          {detail.aliases.length > 0 ? (
            <p className="mt-1.5 text-[9px] text-ink-faint">别名：{detail.aliases.join('、')}</p>
          ) : null}

          {detail.note ? (
            <p className="mt-1.5 rounded-xl border border-amber/20 bg-amber-soft/35 px-2.5 py-1.5 text-[9px] leading-relaxed text-ink-soft">
              {detail.note}
            </p>
          ) : null}

          {detail.indications.length > 0 ? (
            <div className="mt-1.5">
              <p className="text-[9px] tracking-[0.16em] text-ink-faint">主治词条</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {detail.indications.map((indication) => (
                  <Chip key={indication}>{indication}</Chip>
                ))}
              </div>
            </div>
          ) : null}

          {detail.formulaNames.length > 0 ? (
            <p className="mt-1.5 text-[9px] leading-relaxed text-ink-faint">
              见于经方：{detail.formulaNames.join('、')}
            </p>
          ) : null}
        </>
      )}
    </section>
  )
}

function formatRatio(value: number): string {
  if (Number.isInteger(value)) return String(value)
  return value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

function MatchCard({ match }: { match: FormulaMatch }) {
  return (
    <section className="rounded-2xl border border-paper-line/80 bg-paper-light px-3 py-3 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            to={`/study/formulas/${encodeURIComponent(match.formula.id)}`}
            className="font-serif text-[15px] font-semibold text-ink"
          >
            {match.formula.name}
          </Link>
          <p className="mt-0.5 text-[9px] text-ink-faint">
            共有 {match.matched.length}/{match.comparison.expectedCount} 味 · 相似度{' '}
            {Math.round(match.score * 100)}%
          </p>
        </div>
        <Chip tone={match.isWeak ? 'paper' : match.relation === 'same' ? 'jade' : 'paper'}>
          {match.isWeak ? '药对参照' : RELATION_LABEL[match.relation]}
        </Chip>
      </div>

      {match.origins.length > 0 ? (
        <div className="mt-2 space-y-1">
          {match.origins.map((origin) => (
            <Link
              key={`${origin.bookName}-${origin.label}-${origin.href}`}
              to={origin.href}
              className="flex items-center justify-between gap-2 rounded-xl border border-paper-line/60 bg-paper px-2.5 py-1.5"
            >
              <span className="min-w-0 truncate text-[10px] text-ink-soft">
                《{origin.bookName}》{origin.label}
                <span className="ml-1 text-[9px] text-ink-faint">{origin.detail}</span>
              </span>
              <span className="shrink-0 text-[9px] text-cinnabar">原方出处 ›</span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-[9px] text-ink-faint">四部原典里没有这首方的直接锚点。</p>
      )}

      <div className="mt-2 rounded-xl bg-paper px-2.5 py-2">
        <p className="text-[9px] tracking-[0.16em] text-ink-faint">原方组成</p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
          {match.formula.ingredients.join(' · ')}
        </p>
        {match.ratio.text ? (
          <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">
            原方比例：{match.ratio.text}
          </p>
        ) : null}
      </div>

      <div className="mt-2 space-y-1.5">
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[9px] text-ink-faint">学生方</span>
          {match.added.length === 0 && match.omitted.length === 0 ? (
            <Chip tone="jade">组成与原方一致</Chip>
          ) : null}
          {match.added.map((name) => (
            <Chip key={`add-${name}`} tone="cinnabar">
              加 {name}
            </Chip>
          ))}
          {match.omitted.map((name) => (
            <Chip key={`omit-${name}`} tone="paper">
              减 {name}
            </Chip>
          ))}
        </div>

        {match.dosageDiffs.length > 0 ? (
          <div className="rounded-xl border border-amber/20 bg-amber-soft/35 px-2.5 py-2">
            <p className="text-[9px] font-medium text-amber">
              剂量比例不一致
              {match.comparison.ratioReference
                ? `（以${match.comparison.ratioReference}为基准）`
                : ''}
            </p>
            <ul className="mt-1 space-y-0.5">
              {match.dosageDiffs.map((diff) => (
                <li key={diff.name} className="text-[10px] leading-relaxed text-ink-soft">
                  {diff.name}：原方 {diff.expected || '未载'}，你 {diff.user || '未载'}
                  {diff.expectedRatio !== null && diff.userRatio !== null
                    ? `（原方比例 ${formatRatio(diff.expectedRatio)}，你的 ${formatRatio(diff.userRatio)}）`
                    : ''}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  )
}

/**
 * 本地分析结果的统一展示。录入页和详情页共用，保证看到的永远是同一份口径。
 */
export function PrescriptionAnalysisView({ analysis }: { analysis: PrescriptionAnalysis }) {
  if (analysis.herbs.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-paper-line bg-paper-light/40 px-4 py-6 text-center text-[11px] text-ink-faint">
        还没拆出药味。按「桂枝 9g，白芍 9g」这样每味一行或逗号分隔填写。
      </p>
    )
  }

  return (
    <div className="space-y-3">
      {analysis.primary && !analysis.primary.isWeak ? (
        <section className="rounded-2xl border border-jade/25 bg-jade-soft/35 px-3 py-2.5">
          <p className="text-[9px] tracking-[0.18em] text-ink-faint">判断底方</p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <Link
              to={`/study/formulas/${encodeURIComponent(analysis.primary.formula.id)}`}
              className="font-serif text-[17px] font-semibold text-ink"
            >
              {analysis.primary.formula.name}
            </Link>
            <span className="shrink-0 text-[9px] text-ink-faint">
              原方 {analysis.primary.matched.length}/{analysis.primary.comparison.expectedCount} 味
            </span>
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-ink-soft">
            {analysis.primary.added.length === 0 && analysis.primary.omitted.length === 0
              ? '组成与原方一致。'
              : `加：${analysis.primary.added.join('、') || '无'}；减：${analysis.primary.omitted.join('、') || '无'}。`}
          </p>
        </section>
      ) : null}

      <div className="grid grid-cols-3 gap-2">
        {[
          { label: '药味', value: analysis.herbCount },
          { label: '库内可查', value: analysis.knownCount },
          { label: '近似成方', value: analysis.matches.length },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-paper-line/80 bg-paper-light px-2 py-2 text-center shadow-card"
          >
            <p className="font-serif text-[18px] font-semibold text-ink">{item.value}</p>
            <p className="mt-0.5 text-[9px] text-ink-faint">{item.label}</p>
          </div>
        ))}
      </div>

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-[15px] font-semibold text-ink">逐味药 · 本地事实</h2>
          <span className="text-[9px] text-ink-faint">点药名进药物详情</span>
        </div>
        <div className="mt-2 space-y-2">
          {analysis.herbDetails.map((detail, index) => (
            <HerbCard key={`${detail.herb.name}-${index}`} detail={detail} />
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-[15px] font-semibold text-ink">最相近成方</h2>
          <span className="text-[9px] text-ink-faint">
            {analysis.primary?.isWeak ? '仅药对参照' : '只按药味重合度排序'}
          </span>
        </div>
        {analysis.primary?.isWeak ? (
          <p className="mt-2 rounded-2xl border border-amber/25 bg-amber-soft/40 px-3 py-2 text-[10px] leading-relaxed text-ink-soft">
            库内没有与全方高度重合的成方。下面只是按共有药味列出的局部参照，不能当作「底方」，也不代表这首方由它们加减而来。
          </p>
        ) : null}
        {analysis.matches.length === 0 ? (
          <p className="mt-2 rounded-2xl border border-dashed border-paper-line bg-paper-light/40 px-4 py-5 text-center text-[11px] text-ink-faint">
            库中没有两味以上重合的成方。可先按逐味药的本经与主治自行对照，或把方名补进处方名再查。
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            {analysis.matches.map((match) => (
              <MatchCard key={match.formula.id} match={match} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
