import { findHerb, type HerbEntry } from './herbClaims'
import {
  originalRowsForHerb,
  type OriginalLinkRow,
} from './originalLinks'
import {
  mergePrescriptionHerbs,
  parsePrescription,
  type PrescriptionHerb,
} from './prescriptionParse'
import {
  rankSimilarFormulas,
  type DosageDiff,
  type FormulaMatch,
} from './prescriptionMatch'

/**
 * 「跟师方研习」的本地分析层：只读本地数据，不联网。
 *
 * 输出的是可回溯的事实：拆出的药、每味药的本经药条与主治词条、
 * 最相近成方及加减/剂量差异。病机推演与辨证复核属于 AI 层。
 */

export interface HerbAnalysis {
  herb: PrescriptionHerb
  /** 药物库里是否有这味药 */
  found: boolean
  /** 库里归一后的药名（可能和用户写法不同，如 白芍 → 芍药） */
  entryName: string | null
  aliases: string[]
  /** 处方层面的归并说明（如小通草常代通草，但基原不同） */
  note: string | null
  /** 药物详情页链接 */
  href: string
  /** 本经药条，可直接跳原典 */
  shennong: OriginalLinkRow | null
  /** 按来源数排序的前几条主治词条 */
  indications: string[]
  claimCount: number
  /** 这味药出现在哪些经方里（最多 6 首） */
  formulaNames: string[]
}

export interface PrescriptionAnalysis {
  /** 按用户原文逐行拆出的药（同名不合并，方便对照原文） */
  herbs: PrescriptionHerb[]
  herbDetails: HerbAnalysis[]
  matches: FormulaMatch[]
  /** 最相近的一首，页面顶部和 AI 上下文先讲它 */
  primary: FormulaMatch | null
  added: string[]
  omitted: string[]
  dosageDiffs: DosageDiff[]
  herbCount: number
  /** 去重后的药味数 */
  uniqueHerbCount: number
  knownCount: number
  unknownNames: string[]
}

const INDICATION_LIMIT = 6
const FORMULA_LIMIT = 6

/** 临床炮制前缀。长前缀在前，先剥「蜜炙」再剥「蜜」。 */
const PROCESS_PREFIXES = [
  '甘草水制',
  '姜汁炙',
  '蜜炙',
  '酒炙',
  '盐炙',
  '醋炙',
  '麸炒',
  '土炒',
  '清炒',
  '炒焦',
  '炒炭',
  '蜜炒',
  '姜制',
  '酒洗',
  '蜜',
  '炒',
  '醋',
  '姜',
  '酒',
  '盐',
  '煅',
  '焦',
  '制',
  '生',
]

/** 药名常见省写/另一名，只在药物库没有原写法时兜底。 */
const CLINICAL_ALIASES: Record<string, string> = {
  枇杷叶: '枇杷',
  杷叶: '枇杷',
  蜜枇杷叶: '枇杷',
  地龙: '蚯蚓',
  僵蚕: '白僵蚕',
  // 小通草常作通草的代用品，但二者基原不同；这里只用于检索归并，
  // 页面上会保留「小通草」原文并标注差异。
  小通草: '通草',
}

/** 处方归并时需要提醒的差异。 */
const CLINICAL_ALIAS_NOTES: Record<string, string> = {
  小通草: '小通草常作通草用，但基原不同（通草为通脱木，小通草为旌节花/青荚叶类），请核对饮片。',
}

/** 南北柴胡在库内都归「柴胡」。 */
const REGION_ALIASES: Record<string, string> = {
  北柴胡: '柴胡',
  南柴胡: '柴胡',
}

function stripProcessing(name: string): string {
  let value = name
  for (const prefix of PROCESS_PREFIXES) {
    if (value.startsWith(prefix) && value.length - prefix.length >= 2) {
      value = value.slice(prefix.length)
      break
    }
  }
  for (const suffix of ['片', '粉', '炭', '丝', '段', '块']) {
    if (value.endsWith(suffix) && value.length - suffix.length >= 2) {
      value = value.slice(0, -suffix.length)
      break
    }
  }
  return value
}

/**
 * 处方里常写炮制名（姜厚朴、炒僵蚕、醋北柴胡），药物库按本名收。
 * 这里只做可解释的归一：先精确匹配，再剥炮制前缀，最后查明确的别名表。
 */
export function resolveHerbEntry(rawName: string): HerbEntry | null {
  const seen = new Set<string>()
  const tryName = (name: string | undefined): HerbEntry | null => {
    if (!name || seen.has(name)) return null
    seen.add(name)
    return findHerb(name)
  }

  const direct = tryName(rawName)
  if (direct) return direct

  const stripped = stripProcessing(rawName)
  const candidates = [
    stripped,
    CLINICAL_ALIASES[rawName],
    CLINICAL_ALIASES[stripped],
    REGION_ALIASES[rawName],
    REGION_ALIASES[stripped],
  ]
  for (const candidate of candidates) {
    const found = tryName(candidate)
    if (found) return found
  }
  return null
}

function buildHerbAnalysis(herb: PrescriptionHerb): HerbAnalysis {
  const entry = resolveHerbEntry(herb.name)
  if (!entry) {
    return {
      herb,
      found: false,
      entryName: null,
      aliases: [],
      note: CLINICAL_ALIAS_NOTES[herb.name] ?? null,
      href: `/study/herbs/${encodeURIComponent(herb.name)}`,
      shennong: null,
      indications: [],
      claimCount: 0,
      formulaNames: [],
    }
  }

  // 主治词条来自原文抽取，先取短词（更像规范主治），再用长句补足；
  // 带「】」这类断句残片的不展示，避免把 OCR/摘录碎片当证型。
  const targets = entry.claims
    .slice()
    .sort((a, b) => b.sources.length - a.sources.length)
    .map((claim) => claim.target.trim())
    .filter((target) => target && !/[【】〔〕]/.test(target))
  const shortTargets = targets.filter(
    (target) => target.length <= 10 && !/[，。；：、]/.test(target),
  )
  const indications = [...new Set([...shortTargets, ...targets])].slice(0, INDICATION_LIMIT)

  const formulaNames: string[] = []
  for (const claim of entry.claims) {
    for (const source of claim.sources) {
      if (source.type !== 'formula' || !source.formula) continue
      if (formulaNames.includes(source.formula)) continue
      formulaNames.push(source.formula)
      if (formulaNames.length >= FORMULA_LIMIT) break
    }
    if (formulaNames.length >= FORMULA_LIMIT) break
  }

  const names = [herb.name, entry.name, ...entry.aliases]
  let shennong: OriginalLinkRow | null = null
  for (const name of names) {
    const rows = originalRowsForHerb(name)
    if (rows.length > 0) {
      shennong = rows[0]
      break
    }
  }

  return {
    herb,
    found: true,
    entryName: entry.name,
    aliases: entry.aliases,
    note: CLINICAL_ALIAS_NOTES[herb.name] ?? null,
    href: `/study/herbs/${encodeURIComponent(entry.id)}`,
    shennong,
    indications,
    claimCount: entry.claims.length,
    formulaNames,
  }
}

export function analyzePrescriptionLocal(
  herbText: string,
  limit = 3,
): PrescriptionAnalysis {
  const herbs = parsePrescription(herbText)
  const herbDetails = herbs.map(buildHerbAnalysis)
  // 成方比对用药库正名：蜜杷叶→枇杷、姜厚朴→厚朴、淡豆豉→香豉、小通草→通草。
  // 页面仍然显示用户原文。
  const matchHerbs = herbs.map((herb) => {
    const entry = resolveHerbEntry(herb.name)
    return entry && entry.name !== herb.name ? { ...herb, name: entry.name } : herb
  })
  const matches = rankSimilarFormulas(matchHerbs, limit)
  const primary = matches[0] ?? null
  const merged = mergePrescriptionHerbs(herbs)

  return {
    herbs,
    herbDetails,
    matches,
    primary,
    added: primary?.added ?? [],
    omitted: primary?.omitted ?? [],
    dosageDiffs: primary?.dosageDiffs ?? [],
    herbCount: herbs.length,
    uniqueHerbCount: merged.length,
    knownCount: herbDetails.filter((item) => item.found).length,
    unknownNames: herbDetails.filter((item) => !item.found).map((item) => item.herb.name),
  }
}
