import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const indexPath = path.join(root, 'public/data/index')
const manifest = JSON.parse(fs.readFileSync(path.join(indexPath, 'manifest.json'), 'utf8'))
const fixtures = JSON.parse(
  fs.readFileSync(path.join(root, 'fixtures/classic-search-queries.json'), 'utf8'),
)

const STOPWORDS = [
  '为什么',
  '怎么样',
  '怎么',
  '什么',
  '请问',
  '解释',
  '一个',
  '如何',
  '是否',
  '哪些',
  '可以',
  '应该',
  '需要',
  '这个',
  '那个',
  '我们',
  '你们',
  '的吗',
  '的',
  '了',
  '是',
  '在',
  '有',
  '和',
  '与',
  '及',
]

const normalize = (text) => {
  let value = String(text ?? '')
    .toLowerCase()
    .replace(/[^\p{Script=Han}a-z0-9]+/gu, '')
  for (const word of STOPWORDS) value = value.split(word).join('')
  return value
}

const collectGrams = (value) => {
  const grams = new Set()
  for (let size = 2; size <= 4; size += 1) {
    for (let start = 0; start + size <= value.length; start += 1) {
      grams.add(value.slice(start, start + size))
    }
  }
  return [...grams]
}

function search(query, books) {
  const normalizedQuery = normalize(query)
  if (normalizedQuery.length < 2) return []
  const grams = collectGrams(normalizedQuery)
  const formulaTerm =
    normalizedQuery.match(/[\u4e00-\u9fff]{2,6}(?:汤|丸|散|饮|煎)/)?.[0] ?? ''
  const herbAliases = {
    桂枝: ['牡桂'],
    生姜: ['干姜'],
    杏仁: ['杏核仁'],
  }
  const queryAliases = Object.entries(herbAliases).flatMap(([name, aliases]) =>
    normalizedQuery.includes(name) ? aliases : [],
  )
  const hits = []
  for (const book of books) {
    const normalizedTitle = normalize(book.title)
    const titleBoost =
      normalizedTitle.length >= 2 && normalizedQuery.includes(normalizedTitle) ? 220 : 0
    for (const segment of book.segments) {
      const text = normalize(segment.text)
      if (!text) continue
      let score = 0
      let matched = 0
      let longest = 0
      for (const gram of grams) {
        if (!text.includes(gram)) continue
        score += gram.length * gram.length
        matched += 1
        if (gram.length > longest) longest = gram.length
      }
      const metadata = normalize(`${segment.ref ?? ''}${segment.volume ?? ''}${segment.section ?? ''}`)
      const metadataMatches = grams.filter(
        (gram) =>
          gram.length >= 3 && !normalizedTitle.includes(gram) && metadata.includes(gram),
      )
      const metadataTopic =
        titleBoost > 0 &&
        grams.some(
          (gram) =>
            gram.length >= 2 && !normalizedTitle.includes(gram) && metadata.includes(gram),
        )
      const sectionText = normalize(segment.section ?? '').replace(/^[一二三四五六七八九十百]+/, '')
      const sectionExact =
        titleBoost > 0 &&
        grams.some(
          (gram) =>
            gram.length >= 3 && !normalizedTitle.includes(gram) && sectionText === gram,
        )
      if ((matched < 2 || longest < 2) && !metadataTopic) continue
      if (score < 16) score = 16
      if (metadataTopic) score += 80
      if (sectionExact) score += 120
      if (formulaTerm) {
        if (text.includes(formulaTerm)) score += formulaTerm.length * 12
        if (book.id === 'shanghan' || book.id === 'jingui') score += 90
      }
      if (titleBoost) score += titleBoost
      if (metadataMatches.length > 0) {
        score += Math.min(60, metadataMatches.reduce((sum, gram) => sum + gram.length * 2, 0))
      }
      for (const alias of queryAliases) {
        if (text.includes(alias)) score += 30
      }
      score -= Math.min(12, Math.floor(text.length / 100))
      score += longest * 2
      hits.push({ book, segment, score })
    }
  }
  const order = new Map(books.map((book, index) => [book.id, index]))
  hits.sort(
    (a, b) =>
      b.score - a.score ||
      (order.get(a.book.id) ?? 999) - (order.get(b.book.id) ?? 999) ||
      a.segment.anchor.localeCompare(b.segment.anchor, 'zh-CN'),
  )
  const capped = []
  const perBook = new Map()
  for (const hit of hits) {
    const count = perBook.get(hit.book.id) ?? 0
    if (count >= 2) continue
    perBook.set(hit.book.id, count + 1)
    capped.push(hit)
    if (capped.length >= 5) break
  }
  return capped.length >= 2 ? capped : []
}

const books = manifest.books.map((entry) => {
  const data = JSON.parse(fs.readFileSync(path.join(indexPath, entry.file), 'utf8'))
  return { id: entry.id, title: entry.title, segments: data.segments ?? [] }
})

let hitCount = 0
const lines = []
for (const item of fixtures) {
  const hits = search(item.query, books)
  if (hits.length > 0) hitCount += 1
  const top = hits[0]
  const result = top
    ? `${top.book.title} / ${top.segment.ref} / ${top.segment.text.replace(/\s+/g, '').slice(0, 20)}`
    : 'MISS'
  lines.push(`${String(item.id).padStart(2, '0')}. ${item.query} => ${result}`)
}

console.log('CLASSIC SEARCH EVAL')
console.log(lines.join('\n'))
console.log(`HIT ${hitCount}/${fixtures.length} (threshold 15)`)
if (hitCount < 15) process.exit(1)
