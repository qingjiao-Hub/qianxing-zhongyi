import { normalizeHerbName, parseChineseNumber } from './herbComparison'

/**
 * 「跟师方研习」的拆药层：纯本地、不联网。
 *
 * 与 herbComparison.parseUserFormula 的区别：
 * - 认古法量（三两、十二枚、半升），也认现代克数；
 * - 支持粘贴「桂枝9g白芍9g」这种中间没有分隔符的文本；
 * - 保留用户原写法（raw），方便在页面上对照。
 */

export interface PrescriptionHerb {
  /** 用户原文，例如「桂枝三两」 */
  raw: string
  /** 归一后的药名，例如「桂枝」「芍药」 */
  name: string
  amount: number | null
  unit: string
  /** 古法量或没有剂量时，只比对有无，不比对比例 */
  ancient: boolean
}

/** 古法/现代剂量单位。顺序影响正则，长单位放前面。 */
export const DOSE_UNITS = [
  '毫升',
  'ml',
  '克',
  'g',
  'G',
  '两',
  '斤',
  '铢',
  '钱',
  '分',
  '枚',
  '个',
  '升',
  '合',
  '片',
  '条',
  '茎',
  '把',
  '握',
  '尺',
  '斗',
  '颗',
  '粒',
  '只',
  '对',
  '壮',
  '寸',
] as const

/** 这些单位可以按比例比较（与 herbComparison 保持一致）。 */
const RATIO_UNITS = new Set(['两', '斤', '铢', '钱', '分', '克', 'g', 'G', 'ml', '毫升'])

const UNIT_PATTERN = DOSE_UNITS.join('|')

/** 修治词本身不是药名；拆行后残留的「炙」「炒」要丢掉。 */
const NOISE_WORDS = new Set([
  '炙',
  '炒',
  '炮',
  '碎',
  '研',
  '切',
  '洗',
  '生',
  '用',
  '去皮',
  '去节',
  '去核',
  '去翅足',
  '先煎',
  '后下',
  '包煎',
  '另煎',
  '冲服',
  '烊化',
  '分服',
])

const SEPARATOR = /[\n\r；;，,、。]+/

function normalizeDigits(text: string): string {
  return text.replace(/[０-９]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0xfee0),
  )
}

/**
 * 括号里若是剂量就展开，若是修治说明（先煎、去皮）就丢掉。
 * 例：附子（先煎）9g → 附子 9g；大枣（十二枚）→ 大枣 十二枚。
 */
function unwrapParentheses(text: string): string {
  return text.replace(/[（(]([^）)]*)[）)]/g, (_match, inner: string) => {
    const value = inner.trim()
    const hasDose = new RegExp(
      `[0-9一二三四五六七八九十百千零〇半]+\\s*(?:${UNIT_PATTERN})?`,
    ).test(value)
    return hasDose ? ` ${value} ` : ' '
  })
}

/**
 * 把「桂枝9g白芍9g」「桂枝 9g 白芍 9g」这类无分隔粘贴拆开：
 * 剂量单位后面紧跟中文药名时，补一个换行。
 */
function separateDenseEntries(text: string): string {
  return text
    // 粘贴「1. 桂枝9g 2. 白芍9g」这类编号列表时，先把序号变成换行。
    .replace(/(^|\s)\d+[.、)）]\s*(?=[\u4e00-\u9fa5])/g, '\n')
    .replace(
      new RegExp(`((?:${UNIT_PATTERN}))[.。]?\\s*(?=[\\u4e00-\\u9fa5])`, 'g'),
      '$1\n',
    )
    .replace(/([0-9]+)\s+(?=[\u4e00-\u9fa5]{2,})/g, '$1\n')
}

function cleanChunk(chunk: string): string {
  return chunk
    .replace(/^[\s\d.、)）①-⑳·\-—]+/, '')
    .replace(/^(?:另加|再加|加|减|去|入)\s*/, '')
    .trim()
}

function isHerbName(value: string): boolean {
  if (!value || NOISE_WORDS.has(value)) return false
  if (!/[\u4e00-\u9fa5]/.test(value)) return false
  // 纯剂量词（「三两」）没有药名，丢掉；「三七」这类数字药名保留。
  if (new RegExp(`^[0-9一二三四五六七八九十百千零〇半]+\\s*(?:${UNIT_PATTERN})$`).test(value)) {
    return false
  }
  if (/^[0-9.]+$/.test(value)) return false
  return true
}

function isChineseNumeral(value: string): boolean {
  return /^[一二三四五六七八九十百千零〇半]+$/.test(value)
}

function pushHerb(result: PrescriptionHerb[], raw: string, namePart: string, amountText: string | null, unit: string): void {
  const name = normalizeHerbName(namePart.trim())
  if (!isHerbName(name)) return
  const amount = amountText === null ? null : parseChineseNumber(amountText)
  const normalizedUnit = unit === 'g' || unit === 'G' ? '克' : unit
  result.push({
    raw: raw.trim(),
    name,
    amount,
    unit: normalizedUnit,
    ancient: amount === null || !RATIO_UNITS.has(normalizedUnit),
  })
}

/**
 * 拆药。分隔符：换行、；;，,、。；也兼容无分隔粘贴。
 * 解析不了的残句（如「石膏如鸡子大」）保留成药名、剂量为空，不做猜测。
 */
export function parsePrescription(text: string): PrescriptionHerb[] {
  if (!text || !text.trim()) return []
  const prepared = separateDenseEntries(unwrapParentheses(normalizeDigits(text)))
  const result: PrescriptionHerb[] = []

  for (const rawChunk of prepared.split(SEPARATOR)) {
    const chunk = cleanChunk(rawChunk)
    if (!chunk) continue

    const match = chunk.match(
      new RegExp(
        `^(.+?)\\s*([0-9]+(?:\\.[0-9]+)?|[一二三四五六七八九十百千零〇半]+)\\s*(${UNIT_PATTERN})?$`,
      ),
    )

    if (match) {
      const namePart = match[1]
      const amountText = match[2]
      const unit = match[3] ?? ''
      // 「三七」「五味」这类药名以数字结尾，没有单位时不当剂量拆。
      if (!(isChineseNumeral(amountText) && !unit)) {
        pushHerb(result, chunk, namePart, amountText, unit)
        continue
      }
    }

    pushHerb(result, chunk, chunk, null, '')
  }

  return result
}

/**
 * 同名药合并：同单位剂量相加；单位不同或有一方缺剂量时保留先出现的。
 * 用于近似成方比对，不影响页面按原文逐行展示。
 */
export function mergePrescriptionHerbs(herbs: PrescriptionHerb[]): PrescriptionHerb[] {
  const merged: PrescriptionHerb[] = []
  const index = new Map<string, number>()
  for (const herb of herbs) {
    const existingIndex = index.get(herb.name)
    if (existingIndex === undefined) {
      index.set(herb.name, merged.length)
      merged.push({ ...herb })
      continue
    }
    const existing = merged[existingIndex]
    if (
      existing.amount !== null &&
      herb.amount !== null &&
      existing.unit === herb.unit
    ) {
      existing.amount += herb.amount
      existing.raw = `${existing.raw}、${herb.raw}`
    }
  }
  return merged
}

export function formatHerbDose(herb: Pick<PrescriptionHerb, 'amount' | 'unit'>): string {
  if (herb.amount === null) return ''
  const amount = Number.isInteger(herb.amount) ? String(herb.amount) : String(herb.amount)
  return `${amount}${herb.unit}`
}

export function formatPrescriptionHerb(herb: PrescriptionHerb): string {
  const dose = formatHerbDose(herb)
  return dose ? `${herb.name} ${dose}` : herb.name
}
