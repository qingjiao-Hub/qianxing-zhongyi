import { contextSnippet, findHits } from './caseBrowse'
import {
  fetchClassicsManifest,
  groupClassicVolumes,
  loadClassicBook,
  type ClassicBookMeta,
  type ClassicParagraph,
} from './classics'

export interface ClassicSearchResult {
  sourceId: string
  bookName: string
  author: string
  volumeTitle: string
  sectionTitle: string
  sectionId: string
  count: number
  snippet: string
}

export interface ClassicSearchProgress {
  searched: number
  total: number
  book: ClassicBookMeta
  results: ClassicSearchResult[]
}

export function searchClassicBook(
  book: ClassicBookMeta,
  paragraphs: ClassicParagraph[],
  rawQuery: string,
): ClassicSearchResult[] {
  const query = rawQuery.trim()
  if (!query) return []
  const volumes = groupClassicVolumes(paragraphs)
  const results: ClassicSearchResult[] = []
  for (const volume of volumes) {
    for (const section of volume.sections) {
      let count = 0
      let snippet = ''
      for (const paragraph of section.paragraphs) {
        const hits = findHits(paragraph, query)
        if (hits.length === 0) continue
        count += hits.length
        if (!snippet) {
          snippet = contextSnippet(paragraph, query, hits[0].index).snippet
        }
      }
      if (count > 0) {
        results.push({
          sourceId: book.source_id,
          bookName: book.book_name,
          author: book.author,
          volumeTitle: volume.title,
          sectionTitle: section.title,
          sectionId: section.id,
          count,
          snippet,
        })
      }
    }
  }
  return results
}

export async function searchAllClassics(
  query: string,
  onProgress: (progress: ClassicSearchProgress) => void,
  signal?: AbortSignal,
): Promise<void> {
  const manifest = await fetchClassicsManifest(signal)
  for (let index = 0; index < manifest.books.length; index += 1) {
    if (signal?.aborted) return
    const meta = manifest.books[index]
    const { book, paragraphs } = await loadClassicBook(meta.source_id, signal, manifest)
    const results = searchClassicBook(book, paragraphs, query)
    onProgress({
      searched: index + 1,
      total: manifest.books.length,
      book,
      results,
    })
  }
}
