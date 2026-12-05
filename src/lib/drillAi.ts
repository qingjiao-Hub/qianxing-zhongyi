import { hashAnswer, validateDrillJudgement, type DrillMode, type PatternDrill, type SymptomDrill } from './drills'
import { streamTutorChat } from './tutorApi'

export const DRILL_AI_CACHE_PREFIX = 'shanghan.drill.ai.v1.'
export const DRILL_AI_TIMEOUT_MS = 20_000
export const DRILL_SYSTEM_PROMPT = `你是严格的中医经典训练判定官。禁止使用「有道理」「思路清晰」「也不错」等空泛肯定。
判「成立」必须给出经典依据或完整医理链条；给不出就判「待考」，并说明缺什么。任何判定都必须带追问。
总字数不超过220字，固定行结构不能合并、不能增删。不确定时标明来源层级，不要把通行认识冒充经典原文。`

function symptomPrompt(drill: SymptomDrill, answer: string): string {
  return [
    '【题目类型】一症多机',
    `【症状】${drill.symptom}`,
    `【用户答案】${answer || '（留空）'}`,
    '【经典方剂与该症状】',
    drill.formulas.map((formula) => `${formula.formula_name}：${formula.core_pathogenesis}`).join('\n'),
    '请只输出四行，不要额外文字：',
    '【成立在哪】引用用户原词，说明依据',
    '【缺在哪】指出缺少哪一层分辨（寒热/虚实/表里/脏腑）',
    '【连锁可能】最多1条，并注明「此为推测，非原案所有」；没有就写「无」',
    '【追问】一个能继续想下去的问题',
  ].join('\n')
}

function patternPrompt(drill: PatternDrill, answer: string): string {
  return [
    '【题目类型】一机多症',
    `【标准方】${drill.formula.formula_name}`,
    `【标准病机】${drill.formula.core_pathogenesis}`,
    `【用户答案】${answer || '（留空）'}`,
    '【各方用例】',
    drill.cases
      .map((item) => `${item.source_book}·${item.source_chapter}：${item.chief_complaint}；${item.pattern}`)
      .join('\n'),
    '请只输出五行，不要额外文字：',
    '【标准答案】…（层）',
    '【你的答案】…（层）',
    '【关系】判定（同位/更进一层/上一层/偏位）+ 一句理由',
    '【但要注意】一条反例或边界情况',
    '【追问】一个能继续想下去的问题',
  ].join('\n')
}

export function buildDrillPrompt(
  mode: DrillMode,
  drill: SymptomDrill | PatternDrill,
  answer: string,
): string {
  return mode === 'one-symptom'
    ? symptomPrompt(drill as SymptomDrill, answer)
    : patternPrompt(drill as PatternDrill, answer)
}

export function drillCacheKey(mode: DrillMode, drillId: string, answer: string): string {
  return `${DRILL_AI_CACHE_PREFIX}${mode}:${drillId}:${hashAnswer(answer.trim())}`
}

export function getCachedDrillJudgement(
  mode: DrillMode,
  drillId: string,
  answer: string,
  storage: Pick<Storage, 'getItem'> = window.localStorage,
): string | null {
  try {
    const value = storage.getItem(drillCacheKey(mode, drillId, answer))
    return value && validateDrillJudgement(mode, value).ok ? value : null
  } catch {
    return null
  }
}

export function saveDrillJudgement(
  mode: DrillMode,
  drillId: string,
  answer: string,
  judgement: string,
  storage: Pick<Storage, 'setItem'> = window.localStorage,
): void {
  try {
    storage.setItem(drillCacheKey(mode, drillId, answer), judgement)
  } catch {
    // 缓存失败不阻塞判定。
  }
}

export async function requestDrillJudgement(
  mode: DrillMode,
  drill: SymptomDrill | PatternDrill,
  answer: string,
  options: {
    force?: boolean
    signal?: AbortSignal
    stream?: typeof streamTutorChat
    onDelta?: (delta: string) => void
    timeoutMs?: number
  } = {},
): Promise<string> {
  const cached = options.force ? null : getCachedDrillJudgement(mode, drill.id, answer)
  if (cached) return cached
  const stream = options.stream ?? streamTutorChat
  const controller = new AbortController()
  let timedOut = false
  const timeoutMs = options.timeoutMs ?? DRILL_AI_TIMEOUT_MS
  const abortExternal = () => controller.abort()
  if (options.signal?.aborted) controller.abort()
  else options.signal?.addEventListener('abort', abortExternal, { once: true })
  const timer = globalThis.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  try {
    const request = stream({
      messages: [{ role: 'user', content: buildDrillPrompt(mode, drill, answer) }],
      systemPrompt: DRILL_SYSTEM_PROMPT,
      temperature: 0.2,
      stream: true,
      signal: controller.signal,
      onDelta: options.onDelta,
    })
    const raw = await new Promise<string>((resolve, reject) => {
      const timeout = globalThis.setTimeout(() => {
        timedOut = true
        controller.abort()
        reject(new Error('判定超时'))
      }, timeoutMs)
      request.then(resolve, reject).finally(() => globalThis.clearTimeout(timeout))
    })
    const validation = validateDrillJudgement(mode, raw)
    if (!validation.ok) throw new Error(validation.error ?? '判定格式不合格')
    const judgement = raw.trim()
    saveDrillJudgement(mode, drill.id, answer, judgement)
    return judgement
  } catch (reason) {
    if (timedOut) throw new Error('判定超时')
    throw reason
  } finally {
    globalThis.clearTimeout(timer)
    options.signal?.removeEventListener('abort', abortExternal)
  }
}
