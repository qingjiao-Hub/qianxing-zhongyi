import rawLinks from '../config/original-links.json'

/** 四部原典在典籍库里的 source_id，与 build-original-links.mjs 生成时一致。 */
export type OriginalBookId =
  | 'ORIGINAL-SHANGHAN'
  | 'ORIGINAL-JINGUI'
  | 'ORIGINAL-SHENNONG'
  | 'ORIGINAL-HUANGDI'

export interface OriginalAnchor {
  /** 篇名（典籍正文里的 section） */
  s: string
  /** 篇内段落序号（?p= 用的就是它） */
  p: number
  /** 原文写法与查询写法不同时（异体字、异名）的高亮词 */
  k?: string
  /** 伤寒论条号 */
  n?: string
}

export interface OriginalBookMeta {
  key: 'shanghan' | 'jingui' | 'shennong' | 'huangdi'
  name: string
  author: string
  library: string
  volume: string
  paragraphs: number
  sections: number
}

interface OriginalLinksFile {
  version: number
  generated_at: string
  books: Record<string, OriginalBookMeta>
  totals: {
    formulas: number
    shanghanFormulas: number
    jinguiFormulas: number
    herbs: number
  }
  shanghan: Record<string, OriginalAnchor>
  jingui: Record<string, OriginalAnchor>
  shennong: Record<string, OriginalAnchor>
  huangdi: Record<string, string>
}

export const ORIGINAL_LINKS = rawLinks as unknown as OriginalLinksFile

export const ORIGINAL_BOOK_IDS: OriginalBookId[] = [
  'ORIGINAL-HUANGDI',
  'ORIGINAL-SHANGHAN',
  'ORIGINAL-JINGUI',
  'ORIGINAL-SHENNONG',
]

export function isOriginalBook(sourceId: string): sourceId is OriginalBookId {
  return (ORIGINAL_BOOK_IDS as string[]).includes(sourceId)
}

export function originalBookMeta(sourceId: string): OriginalBookMeta | null {
  return ORIGINAL_LINKS.books[sourceId] ?? null
}

/** 典籍阅读页的 section 形如「正文__辨太阳病脉证并治上」，与 classics.ts 的 groupClassicVolumes 一致。 */
export function originalSectionId(volume: string, section: string): string {
  return encodeURIComponent(`${volume}__${section}`)
}

export function originalAnchorHref(
  bookId: OriginalBookId,
  anchor: OriginalAnchor,
  keyword: string,
): string {
  const volume = originalBookMeta(bookId)?.volume || '正文'
  const sectionId = originalSectionId(volume, anchor.s)
  const query = anchor.k ?? keyword
  const search = new URLSearchParams()
  if (query) search.set('q', query)
  search.set('p', String(Math.max(0, anchor.p)))
  return `/classics/${encodeURIComponent(bookId)}/${sectionId}?${search.toString()}`
}

const lookup = (map: Record<string, OriginalAnchor>, key: string): OriginalAnchor | null => {
  const value = String(key ?? '').trim()
  if (!value) return null
  return map[value] ?? null
}

export function shanghanAnchorFor(formula: string): OriginalAnchor | null {
  return lookup(ORIGINAL_LINKS.shanghan, formula)
}

export function jinguiAnchorFor(formula: string): OriginalAnchor | null {
  return lookup(ORIGINAL_LINKS.jingui, formula)
}

export function shennongAnchorFor(herb: string): OriginalAnchor | null {
  return lookup(ORIGINAL_LINKS.shennong, herb)
}

/** 《伤寒论》原文里的主方条文；同时给出第 X 条与篇名。 */
export function shanghanClauseLink(formula: string): string | null {
  const anchor = shanghanAnchorFor(formula)
  if (!anchor) return null
  return originalAnchorHref('ORIGINAL-SHANGHAN', anchor, formula)
}

export function jinguiClauseLink(formula: string): string | null {
  const anchor = jinguiAnchorFor(formula)
  if (!anchor) return null
  return originalAnchorHref('ORIGINAL-JINGUI', anchor, formula)
}

/** 《神农本草经》药条。药名按异名命中时，高亮用原文写法。 */
export function shennongHerbLink(herb: string): string | null {
  const anchor = shennongAnchorFor(herb)
  if (!anchor) return null
  return originalAnchorHref('ORIGINAL-SHENNONG', anchor, anchor.k ?? herb)
}

export function shanghanClauseLabel(formula: string): string | null {
  const anchor = shanghanAnchorFor(formula)
  if (!anchor) return null
  return anchor.n ? `第 ${anchor.n} 条 · ${anchor.s}` : anchor.s
}

export function jinguiClauseLabel(formula: string): string | null {
  const anchor = jinguiAnchorFor(formula)
  if (!anchor) return null
  return anchor.s
}

export function shennongEntryLabel(herb: string): string | null {
  const anchor = shennongAnchorFor(herb)
  if (!anchor) return null
  return anchor.s
}

/** 内经篇（素问/灵枢 + 篇名）对应的背诵库条文 id。 */
export function huangdiClauseId(volume: string, section: string): string | null {
  return ORIGINAL_LINKS.huangdi[`${volume}__${section}`] ?? null
}

/** 从典籍库内经篇跳回背诵库同一条。 */
export function huangdiLibraryLink(volume: string, section: string): string | null {
  const clauseId = huangdiClauseId(volume, section)
  if (!clauseId) return null
  return `/library?book=huangdi&clause=${encodeURIComponent(clauseId)}`
}

const sectionFormulaCache = new Map<string, Array<{ name: string; anchor: OriginalAnchor }>>()

function formulaMapFor(bookId: string): Record<string, OriginalAnchor> | null {
  if (bookId === 'ORIGINAL-SHANGHAN') return ORIGINAL_LINKS.shanghan
  if (bookId === 'ORIGINAL-JINGUI') return ORIGINAL_LINKS.jingui
  return null
}

/** 原典阅读页反向入口：本篇出现了哪些方剂（点击回方剂作用）。 */
export function formulasInClassicSection(
  sourceId: string,
  section: string,
): Array<{ name: string; anchor: OriginalAnchor }> {
  const map = formulaMapFor(sourceId)
  if (!map) return []
  const cacheKey = `${sourceId}::${section}`
  const cached = sectionFormulaCache.get(cacheKey)
  if (cached) return cached
  const result = Object.entries(map)
    .filter(([, anchor]) => anchor.s === section)
    .map(([name, anchor]) => ({ name, anchor }))
    .sort((a, b) => a.anchor.p - b.anchor.p || a.name.localeCompare(b.name, 'zh-CN'))
  sectionFormulaCache.set(cacheKey, result)
  return result
}

const paragraphHerbCache = new Map<string, string | null>()

/** 《神农本草经》药条 → 药物作用里的药名。 */
export function herbAtShennongParagraph(section: string, paragraph: number): string | null {
  const cacheKey = `${section}::${paragraph}`
  if (paragraphHerbCache.has(cacheKey)) return paragraphHerbCache.get(cacheKey) ?? null
  let match: string | null = null
  for (const [name, anchor] of Object.entries(ORIGINAL_LINKS.shennong)) {
    if (anchor.s !== section || anchor.p !== paragraph) continue
    // 优先用本名（没有 k 的条目就是本草经原文里的写法）。
    if (!anchor.k) {
      match = name
      break
    }
    match ??= name
  }
  paragraphHerbCache.set(cacheKey, match)
  return match
}

export function shennongHerbHref(herb: string): string {
  return `/study/herbs/${encodeURIComponent(herb)}`
}

export function formulaHref(formula: string): string {
  return `/study/formulas/${encodeURIComponent(formula)}`
}

export interface OriginalLinkRow {
  bookId: OriginalBookId
  /** 《伤寒论》 */
  bookName: string
  /** 第 13 条 / 中品 / 血痹虚劳病脉证并治第六 */
  label: string
  /** 辨太阳病脉证并治上 */
  detail: string
  href: string
}

/** 方剂详情页的「原典对照」：伤寒论主方条文 + 金匮要略同名方。 */
export function originalRowsForFormula(formula: string): OriginalLinkRow[] {
  const rows: OriginalLinkRow[] = []
  const shanghan = shanghanAnchorFor(formula)
  if (shanghan) {
    rows.push({
      bookId: 'ORIGINAL-SHANGHAN',
      bookName: '伤寒论',
      label: shanghan.n ? `第 ${shanghan.n} 条` : '条文',
      detail: shanghan.s,
      href: originalAnchorHref('ORIGINAL-SHANGHAN', shanghan, shanghan.k ?? formula),
    })
  }
  const jingui = jinguiAnchorFor(formula)
  if (jingui) {
    rows.push({
      bookId: 'ORIGINAL-JINGUI',
      bookName: '金匮要略',
      label: jingui.s,
      detail: `篇内第 ${jingui.p + 1} 条`,
      href: originalAnchorHref('ORIGINAL-JINGUI', jingui, jingui.k ?? formula),
    })
  }
  return rows
}

/** 药物详情页的「本经原文」。 */
export function originalRowsForHerb(herb: string): OriginalLinkRow[] {
  const shennong = shennongAnchorFor(herb)
  if (!shennong) return []
  return [
    {
      bookId: 'ORIGINAL-SHENNONG',
      bookName: '神农本草经',
      label: `${shennong.s} · 第 ${shennong.p + 1} 条`,
      detail: '本经药条',
      href: originalAnchorHref('ORIGINAL-SHENNONG', shennong, shennong.k ?? herb),
    },
  ]
}
