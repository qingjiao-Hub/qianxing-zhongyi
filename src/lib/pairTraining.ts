import type { FormulaRecord } from '../utils/ragMatcher'

export interface FormulaPair {
  id: string
  base: FormulaRecord
  other: FormulaRecord
  distinction: string
}

export interface PairQuestion {
  pair: FormulaPair
  target: FormulaRecord
  cards: Array<{ formula: FormulaRecord; symptoms: string[] }>
  correctIndex: number
}

export interface PairProgress {
  done: string[]
  correct: number
  attempts: number
}

export const PAIR_PROGRESS_KEY = 'shanghan.train.pairs.v1'

export function buildFormulaPairs(formulas: FormulaRecord[]): FormulaPair[] {
  const byName = new Map(formulas.map((formula) => [formula.formula_name, formula]))
  const pairs: FormulaPair[] = []
  const seen = new Set<string>()
  for (const base of formulas) {
    for (const confusable of base.confusable_formulas ?? []) {
      const other =
        byName.get(confusable.name) ?? {
          formula_id: `alias-${confusable.name}`,
          formula_name: confusable.name,
          ingredients: [],
          related_clauses: [],
          core_pathogenesis: '',
          key_symptoms: [],
          confusable_formulas: [],
          applications: '',
        }
      const id = `${base.formula_name}→${other.formula_name}`
      if (seen.has(id)) continue
      seen.add(id)
      pairs.push({
        id,
        base,
        other,
        distinction: confusable.distinction,
      })
    }
  }
  return pairs
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1))
    ;[result[index], result[swap]] = [result[swap], result[index]]
  }
  return result
}

function uniqueSymptoms(formula: FormulaRecord, common: string[]): string[] {
  return formula.key_symptoms.filter((symptom) => !common.includes(symptom))
}

/** 目标固定为本组 base；两卡随机排序，独有症状各随机 1–2 个。 */
export function buildPairQuestion(pair: FormulaPair, random = Math.random): PairQuestion {
  const common = pair.base.key_symptoms.filter((symptom) =>
    pair.other.key_symptoms.includes(symptom),
  )
  const pickUnique = (formula: FormulaRecord) => {
    const unique = uniqueSymptoms(formula, common)
    const count = Math.min(2, Math.max(0, 1 + Math.floor(random() * 2)))
    return shuffle(unique, random).slice(0, count)
  }
  const baseSymptoms = [...common, ...pickUnique(pair.base)]
  const otherSymptoms = [...common, ...pickUnique(pair.other)]
  const cards = shuffle(
    [
      { formula: pair.base, symptoms: baseSymptoms },
      { formula: pair.other, symptoms: otherSymptoms },
    ],
    random,
  )
  return {
    pair,
    target: pair.base,
    cards,
    correctIndex: cards.findIndex((card) => card.formula.formula_name === pair.base.formula_name),
  }
}

export function loadPairProgress(
  storage: Pick<Storage, 'getItem'> = window.localStorage,
): PairProgress {
  try {
    const raw = storage.getItem(PAIR_PROGRESS_KEY)
    if (!raw) return { done: [], correct: 0, attempts: 0 }
    const parsed = JSON.parse(raw) as Partial<PairProgress>
    return {
      done: Array.isArray(parsed.done) ? parsed.done.filter((item) => typeof item === 'string') : [],
      correct: Number.isFinite(Number(parsed.correct)) ? Number(parsed.correct) : 0,
      attempts: Number.isFinite(Number(parsed.attempts)) ? Number(parsed.attempts) : 0,
    }
  } catch {
    return { done: [], correct: 0, attempts: 0 }
  }
}

export function savePairProgress(
  progress: PairProgress,
  storage: Pick<Storage, 'setItem'> = window.localStorage,
): void {
  try {
    storage.setItem(PAIR_PROGRESS_KEY, JSON.stringify(progress))
  } catch {
    // ignore
  }
}

/** 已做过的组不再出现。 */
export function recordPairAnswer(
  progress: PairProgress,
  pairId: string,
  correct: boolean,
  storage: Pick<Storage, 'getItem' | 'setItem'> = window.localStorage,
): PairProgress {
  if (progress.done.includes(pairId)) return progress
  const next: PairProgress = {
    done: [...progress.done, pairId],
    correct: progress.correct + (correct ? 1 : 0),
    attempts: progress.attempts + 1,
  }
  savePairProgress(next, storage)
  return next
}

export function nextPair(pairs: FormulaPair[], progress: PairProgress): FormulaPair | null {
  const done = new Set(progress.done)
  return pairs.find((pair) => !done.has(pair.id)) ?? null
}
