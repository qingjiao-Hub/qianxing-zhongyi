#!/usr/bin/env node
/**
 * 把四部原典白文补入典籍库：
 * 黄帝内经（素问+灵枢）、伤寒论、金匮要略、神农本草经。
 * 只生成新典籍文件，不改 data/ 原始数据。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))

const definitions = [
  {
    source_id: 'ORIGINAL-HUANGDI',
    data: 'data/huangdi.json',
    book_name: '黄帝内经',
    author: '佚名',
    dynasty: '先秦',
    main_category: '医理类',
    sub_category: '内经',
    edition_note: '《素问》八十一篇、《灵枢》八十一篇，共 162 篇 290 段白文。',
    volumeFor: (chapter) => {
      const title = String(chapter.title ?? '')
      if (title.startsWith('素问·')) return '素问'
      if (title.startsWith('灵枢·')) return '灵枢'
      return '正文'
    },
    sectionFor: (chapter) => {
      const title = String(chapter.title ?? '')
      return title.includes('·') ? title.slice(title.indexOf('·') + 1) : title
    },
  },
  {
    source_id: 'ORIGINAL-SHANGHAN',
    data: 'data/shanghan.json',
    book_name: '伤寒论',
    author: '张仲景',
    dynasty: '汉',
    main_category: '医理类',
    sub_category: '伤寒',
    edition_note: '宋本《伤寒论》398 条、10 篇白文。',
    volumeFor: () => '正文',
    sectionFor: (chapter) => String(chapter.title ?? '正文'),
  },
  {
    source_id: 'ORIGINAL-JINGUI',
    data: 'data/jingui.json',
    book_name: '金匮要略',
    author: '张仲景',
    dynasty: '汉',
    main_category: '临证类',
    sub_category: '杂病',
    edition_note: '《金匮要略方论》二十五篇，共 520 条白文。',
    volumeFor: () => '正文',
    sectionFor: (chapter) => String(chapter.title ?? '正文'),
  },
  {
    source_id: 'ORIGINAL-SHENNONG',
    data: 'data/shennong.json',
    book_name: '神农本草经',
    author: '佚名',
    dynasty: '汉',
    main_category: '本草方剂',
    sub_category: '本草',
    edition_note: '孙星衍辑本，上、中、下三品共 355 条白文。',
    volumeFor: () => '正文',
    sectionFor: (chapter) => String(chapter.title ?? '正文'),
  },
]

const manifestPath = join(ROOT, 'public/classics/manifest.json')
const manifest = read('public/classics/manifest.json')
const books = manifest.books.filter(
  (book) => !definitions.some((definition) => definition.source_id === book.source_id),
)

for (const definition of definitions) {
  const source = read(definition.data)
  const paragraphs = []
  const volumes = new Set()
  for (const chapter of source.chapters ?? []) {
    const volume = definition.volumeFor(chapter)
    const section = definition.sectionFor(chapter)
    volumes.add(volume)
    for (const item of chapter.items ?? []) {
      const paragraph = String(item.original ?? '').trim()
      if (!paragraph) continue
      paragraphs.push({
        book_name: definition.book_name,
        author: definition.author,
        volume,
        section,
        paragraph,
        no_punctuation: false,
      })
    }
  }
  const file = `${definition.source_id}-${definition.book_name}.json`
  writeFileSync(join(ROOT, 'public/classics', file), `${JSON.stringify(paragraphs, null, 2)}\n`)
  books.push({
    source_id: definition.source_id,
    id: definition.source_id,
    book_name: definition.book_name,
    title: definition.book_name,
    author: definition.author,
    dynasty: definition.dynasty,
    main_category: definition.main_category,
    sub_category: definition.sub_category,
    file,
    paragraphs: paragraphs.length,
    characters: paragraphs.reduce((sum, item) => sum + item.paragraph.length, 0),
    volumes: volumes.size,
    punctuation_density: 0.1,
    no_punctuation: false,
    license: 'Public Domain',
    source: '本地原典白文',
    is_public_domain: true,
    edition_note: definition.edition_note,
  })
}

manifest.books = books
manifest.totals = {
  ...manifest.totals,
  books: books.length,
  paragraphs: books.reduce((sum, book) => sum + Number(book.paragraphs ?? 0), 0),
  characters: books.reduce((sum, book) => sum + Number(book.characters ?? 0), 0),
}
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
console.log({ books: manifest.totals.books, paragraphs: manifest.totals.paragraphs, characters: manifest.totals.characters })
