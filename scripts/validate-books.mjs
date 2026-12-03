import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = process.cwd()
const config = JSON.parse(await readFile(resolve(root, 'data/books.json'), 'utf8'))

if (!Array.isArray(config) || config.length !== 4) {
  throw new Error('data/books.json 应包含 4 本书')
}

const requiredVersions = {
  shanghan: '宋本（赵开美复刻）',
  jingui: '二十五篇本',
  huangdi: '素问 · 灵枢白文',
  shennong: '孙星衍辑本',
}

/** 各书条数下限：低于此值说明又退回占位示例了。 */
const minimumClauses = {
  shanghan: 398,
  jingui: 500,
  huangdi: 280,
  shennong: 350,
}

const bookIds = new Set()
const clauseIds = new Set()

for (const book of config) {
  if (!book.id || !book.title || !book.version) {
    throw new Error(`书库配置缺少 id/title/version：${JSON.stringify(book)}`)
  }
  if (requiredVersions[book.id] !== book.version) {
    throw new Error(`《${book.title}》版本应为“${requiredVersions[book.id]}”，实际为“${book.version}”`)
  }
  if (bookIds.has(book.id)) throw new Error(`重复书籍 id：${book.id}`)
  bookIds.add(book.id)

  const data = JSON.parse(await readFile(resolve(root, 'data', book.dataFile), 'utf8'))
  if (!Array.isArray(data.chapters) || data.chapters.length === 0) {
    throw new Error(`《${book.title}》没有章节数据`)
  }

  const count = data.chapters.reduce((sum, chapter) => sum + chapter.items.length, 0)
  if (count < minimumClauses[book.id]) {
    throw new Error(
      `《${book.title}》只有 ${count} 条，少于下限 ${minimumClauses[book.id]} 条（是否退回了示例数据？）`,
    )
  }
  if (book.isMock) {
    throw new Error(`《${book.title}》仍标记为示例数据（isMock: true）`)
  }

  for (const chapter of data.chapters) {
    for (const item of chapter.items) {
      if (!item.id || !item.number || !item.original) {
        throw new Error(`《${book.title}》存在缺少 id/number/original 的条文`)
      }
      if (clauseIds.has(item.id)) throw new Error(`重复条文 id：${item.id}`)
      clauseIds.add(item.id)

      for (const keyword of item.keywords ?? []) {
        if (!item.original.includes(keyword)) {
          throw new Error(`《${book.title}》第 ${item.number} 条关键词不在原文中：${keyword}`)
        }
      }
      for (const term of Object.keys(item.pinyin ?? {})) {
        if (!item.original.includes(term)) {
          throw new Error(`《${book.title}》第 ${item.number} 条读音词不在原文中：${term}`)
        }
      }
    }
  }
  console.log(`✓ ${book.title} · ${book.version} · ${count} 条`)
}

console.log('书库版本与数据校验通过：4 本书，id 全局唯一')
