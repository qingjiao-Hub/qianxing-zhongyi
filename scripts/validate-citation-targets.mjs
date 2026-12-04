import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const indexPath = path.join(root, 'public/data/index')
const targets = JSON.parse(fs.readFileSync(path.join(root, 'src/config/citationTargets.json'), 'utf8'))
const indexManifest = JSON.parse(fs.readFileSync(path.join(indexPath, 'manifest.json'), 'utf8'))
const classicManifest = JSON.parse(
  fs.readFileSync(path.join(root, 'public/classics/manifest.json'), 'utf8'),
)

const errors = []
const normalize = (value) =>
  String(value ?? '').replace(/[\s，。！？、；：,.!?;:"'“”‘’（）()《》[\]-]/g, '')
const prefix = (value, size = 12) => normalize(value).slice(0, size)
const clausesByBook = (bookId) => {
  const file = path.join(root, 'data', `${bookId}.json`)
  if (!fs.existsSync(file)) return []
  const data = JSON.parse(fs.readFileSync(file, 'utf8'))
  return data.chapters.flatMap((chapter) => chapter.items)
}

for (const entry of indexManifest.books ?? []) {
  if (!targets[entry.id]) errors.push(`缺少映射: ${entry.id}`)
}
for (const id of Object.keys(targets)) {
  if (!(indexManifest.books ?? []).some((entry) => entry.id === id)) {
    errors.push(`映射项不在索引 manifest 中: ${id}`)
  }
}

const classicById = new Map((classicManifest.books ?? []).map((book) => [book.source_id, book]))

for (const entry of indexManifest.books ?? []) {
  const target = targets[entry.id]
  if (!target) continue
  const index = JSON.parse(fs.readFileSync(path.join(indexPath, entry.file), 'utf8'))
  const segments = (index.segments ?? []).filter((segment) => segment && segment.text)
  if (segments.length === 0) {
    errors.push(`${entry.id}: 索引没有可验证片段`)
    continue
  }

  const sampleIndexes = [...new Set([0, Math.floor(segments.length / 2), segments.length - 1])]
  const samples = sampleIndexes.map((position) => segments[position]).filter(Boolean)

  if (target.kind === 'owned') {
    const items = clausesByBook(target.target)
    const itemById = new Map(items.map((item) => [item.id, item]))
    for (const segment of samples) {
      const number = String(segment.anchor).split('#').pop()
      const id = `${target.clausePrefix}-${String(number).padStart(3, '0')}`
      const item = itemById.get(id)
      const expected = prefix(segment.text)
      const actual = prefix(item?.original)
      if (!item) {
        errors.push(`${entry.id}: 自有书目标不存在 ${id}`)
      } else if (!expected || !actual || (expected !== actual && !actual.includes(expected))) {
        errors.push(`${entry.id}: ${id} 正文前缀对不上`)
      }
    }
  } else {
    const book = classicById.get(target.target)
    if (!book) {
      errors.push(`${entry.id}: classic 目标不存在 ${target.target}`)
      continue
    }
    const file = path.join(root, 'public/classics', book.file)
    if (!fs.existsSync(file)) {
      errors.push(`${entry.id}: 典籍文件不存在 ${file}`)
      continue
    }
    const paragraphs = JSON.parse(fs.readFileSync(file, 'utf8'))
    const texts = (Array.isArray(paragraphs) ? paragraphs : []).map((item) => prefix(item.paragraph))
    for (const segment of samples) {
      const expected = prefix(segment.text)
      const volume = normalize(segment.volume)
      const hit =
        texts.some((text) => text && (text === expected || text.includes(expected) || expected.includes(text))) ||
        (paragraphs ?? []).some((item) => normalize(item.volume).includes(volume) && volume.length >= 2)
      if (!hit) errors.push(`${entry.id}: anchor 无法定位 ${segment.anchor}`)
    }
  }
}

if ((indexManifest.books ?? []).length !== 8) {
  errors.push(`索引书数量应为 8，实际 ${(indexManifest.books ?? []).length}`)
}

if (errors.length > 0) {
  console.error(`CITATION TARGETS FAILED (${errors.length})`)
  for (const error of errors) console.error(`- ${error}`)
  process.exit(1)
}

console.log('CITATION TARGETS OK')
console.log(`books=${(indexManifest.books ?? []).length} targets=${Object.keys(targets).length} samples=24`)
