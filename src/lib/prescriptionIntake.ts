import {
  formatPrescriptionHerb,
  parsePrescription,
} from './prescriptionParse'
import { resolveHerbEntry } from './prescriptionAnalysis'

/**
 * 「整段病案」拆解：把门诊病案里混在一起的症状、舌脉、方药分开。
 *
 * 只做本地启发式：
 * - 有剂量、或能在药物库里查到的，算药；
 * - 其余算症状/舌脉/诊断；
 * - 方名（如「桂枝汤」）不当药，留在症状文本里给 AI 判断。
 */

export interface CaseIntake {
  herbText: string
  symptomText: string
  herbCount: number
  symptomCount: number
}

const MARKER = /^(?:方药|处方|方用|拟方|治以|药用|组成)\s*[：:]?\s*/
const BARE_FANG = /^方\s*[：:]\s*/
const DELIMITER = /([，,、；;。\n])/

function stripMarker(chunk: string): string {
  return chunk.replace(BARE_FANG, '').replace(MARKER, '').trim()
}

function looksLikeHerbChunk(chunk: string): boolean {
  if (!chunk) return false
  const herbs = parsePrescription(chunk)
  if (herbs.length === 0) return false
  // 必须有剂量单位，或药名能在库里查到；「失眠3年」「每日1剂」这类
  // 数字后没有剂量单位的，不算药。
  const strong = herbs.filter(
    (herb) => herb.unit !== '' || resolveHerbEntry(herb.name) !== null,
  )
  if (strong.length === 0) return false
  // 一句里有一半以上能落到药名/剂量，才算方药句；避免把
  // 「不自主眨眼」「舌微红」这类含数字或药名的症状误收。
  return strong.length >= Math.max(1, Math.ceil(herbs.length / 2))
}

/**
 * 把整段病案拆成「方药」和「症状/舌脉」两段。
 * 保留原始标点，拆完仍可手动修改。
 */
export function splitCaseText(raw: string): CaseIntake {
  if (!raw || !raw.trim()) {
    return { herbText: '', symptomText: '', herbCount: 0, symptomCount: 0 }
  }

  const parts = raw.replace(/\r\n?/g, '\n').split(DELIMITER)
  const herbLines: string[] = []
  let symptomText = ''
  let symptomCount = 0

  for (let index = 0; index < parts.length; index += 2) {
    const original = parts[index] ?? ''
    const delimiter = parts[index + 1] ?? ''
    const chunk = stripMarker(original)
    if (!chunk) {
      // 单独的「处方：」这类标记不保留，避免症状段出现空标签。
      if (!original.trim()) symptomText += delimiter
      continue
    }

    if (looksLikeHerbChunk(chunk)) {
      const herbs = parsePrescription(chunk)
      for (const herb of herbs) herbLines.push(formatPrescriptionHerb(herb))
      continue
    }

    symptomText += `${original}${delimiter}`
    if (chunk.trim()) symptomCount += 1
  }

  const herbText = herbLines.join('\n')
  return {
    herbText,
    symptomText: symptomText.replace(/\n{3,}/g, '\n\n').trim(),
    herbCount: parsePrescription(herbText).length,
    symptomCount,
  }
}

/** 不知道方名时，按前几味药 + 日期生成一个可读的记录名。 */
export function autoPrescriptionName(herbText: string, now = new Date()): string {
  const herbs = parsePrescription(herbText)
  const names = herbs.slice(0, 3).map((herb) => herb.name)
  const date = `${now.getMonth() + 1}月${now.getDate()}日`
  if (names.length === 0) return `处方复盘 · ${date}`
  return `${names.join('·')}${herbs.length > 3 ? '…' : ''} · ${date}`
}
