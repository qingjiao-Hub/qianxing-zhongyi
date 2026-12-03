export interface ClassicBookMeta {
  source_id: string
  book_name: string
  author: string
  file: string
  paragraphs: number
  characters: number
  volumes: number
  punctuation_density: number
  no_punctuation: boolean
  license: string
  source: string
  is_public_domain: boolean
}

export interface ClassicsManifest {
  generated_at: string
  license: string
  source: string
  source_url: string
  is_public_domain: boolean
  statement: string
  books: ClassicBookMeta[]
  totals: {
    books: number
    paragraphs: number
    characters: number
  }
}

export interface ClassicParagraph {
  book_name: string
  author: string
  volume: string
  section: string
  paragraph: string
  no_punctuation: boolean
}

export const CLASSICS_BASE = `${import.meta.env.BASE_URL}classics`

const DYNASTY_BY_AUTHOR: Record<string, string> = {
  成无己: '金',
  方有执: '明',
  张卿子: '明末清初',
  柯琴: '清',
  尤怡: '清',
  钱潢: '清',
  丹波元简: '日本江户',
  黄元御: '清',
}

export function dynastyForAuthor(author: string): string {
  return DYNASTY_BY_AUTHOR[author] ?? '古代'
}

export function formatCharacters(count: number): string {
  return `${count.toLocaleString('zh-CN')} 字`
}

export async function fetchClassicsManifest(signal?: AbortSignal): Promise<ClassicsManifest> {
  const response = await fetch(`${CLASSICS_BASE}/manifest.json`, { signal })
  if (!response.ok) throw new Error(`典籍目录加载失败（${response.status}）`)
  return (await response.json()) as ClassicsManifest
}

export async function fetchClassicBook(
  file: string,
  signal?: AbortSignal,
): Promise<ClassicParagraph[]> {
  const response = await fetch(`${CLASSICS_BASE}/${encodeURIComponent(file)}`, { signal })
  if (!response.ok) throw new Error(`典籍正文加载失败（${response.status}）`)
  return (await response.json()) as ClassicParagraph[]
}

export interface ClassicSection {
  id: string
  title: string
  paragraphs: string[]
}

export interface ClassicVolume {
  id: string
  title: string
  sections: ClassicSection[]
  paragraphCount: number
}

/** 按原书 volume / section 顺序归组，空标题归入“正文”。 */
export function groupClassicVolumes(paragraphs: ClassicParagraph[]): ClassicVolume[] {
  const volumes: ClassicVolume[] = []
  const volumeMap = new Map<string, ClassicVolume>()

  for (const item of paragraphs) {
    const volumeTitle = item.volume?.trim() || '正文'
    let volume = volumeMap.get(volumeTitle)
    if (!volume) {
      volume = {
        id: `volume-${volumes.length}`,
        title: volumeTitle,
        sections: [],
        paragraphCount: 0,
      }
      volumeMap.set(volumeTitle, volume)
      volumes.push(volume)
    }

    const sectionTitle = item.section?.trim() || '正文'
    let section = volume.sections.find((entry) => entry.title === sectionTitle)
    if (!section) {
      section = {
        id: `section-${volumes.length - 1}-${volume.sections.length}`,
        title: sectionTitle,
        paragraphs: [],
      }
      volume.sections.push(section)
    }
    section.paragraphs.push(item.paragraph)
    volume.paragraphCount += 1
  }

  return volumes
}
