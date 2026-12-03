import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const data = JSON.parse(readFileSync(resolve(root, 'data/shanghan.json'), 'utf8'))

const errors = []
const seenIds = new Set()
const seenNumbers = new Set()

if (!data.version) errors.push('缺少 version')
if (!data.source) errors.push('缺少 source')
if (data.source !== '宋本《伤寒论》') errors.push('source 应标注宋本《伤寒论》')
if (!Array.isArray(data.chapters) || data.chapters.length === 0) errors.push('缺少 chapters')

let count = 0
const chapterCounts = []

for (const chapter of data.chapters ?? []) {
  const chapterCount = chapter.items?.length ?? 0
  chapterCounts.push([chapter.title, chapterCount])
  if (!chapter.id || !chapter.title || !chapter.shortTitle) {
    errors.push(`篇章字段不完整：${chapter.title ?? '未知'}`)
  }
  if (chapterCount === 0) errors.push(`篇章没有条文：${chapter.title}`)
  for (const item of chapter.items ?? []) {
    count += 1
    if (!/^sh-\d{3}$/.test(item.id)) errors.push(`${item.id}: id 格式不正确`)
    if (seenIds.has(item.id)) errors.push(`${item.id}: id 重复`)
    seenIds.add(item.id)
    if (seenNumbers.has(item.number)) errors.push(`第 ${item.number} 条：number 重复`)
    seenNumbers.add(item.number)
    if (!item.original || typeof item.original !== 'string') {
      errors.push(`${item.id}: 缺少原文`)
    }
    if (!Array.isArray(item.keywords) || item.keywords.length === 0) {
      errors.push(`${item.id}: 缺少关键词`)
    }
    for (const keyword of item.keywords ?? []) {
      if (!item.original.includes(keyword)) {
        errors.push(`${item.id}: 关键词「${keyword}」不在原文中`)
      }
    }
    if (typeof item.note !== 'string' || typeof item.translation !== 'string') {
      errors.push(`${item.id}: note / translation 字段类型不正确`)
    }
  }
}

if (count !== 398) errors.push(`应有 398 条，实际 ${count} 条`)
if (seenNumbers.size !== 398) errors.push(`条文号应有 398 个，实际 ${seenNumbers.size} 个`)
if (data.chapters?.length !== 10) errors.push(`应有 10 篇，实际 ${data.chapters?.length ?? 0} 篇`)

const numbers = (data.chapters ?? [])
  .flatMap((chapter) => chapter.items ?? [])
  .map((item) => Number(item.number))
for (let number = 1; number <= 398; number += 1) {
  if (numbers[number - 1] !== number) {
    errors.push(`第 ${number} 条序号不连续`)
    break
  }
}

// 与构建脚本生成的审计文本逐条比对，防止 JSON 被手工改坏。
const sourcePath = resolve(root, 'source/shanghan-398.txt')
if (!existsSync(sourcePath)) {
  errors.push('缺少审计文件 source/shanghan-398.txt')
} else {
  const sourceItems = readFileSync(sourcePath, 'utf8')
    .split(/\r?\n/)
    .filter((line) => /^\d+\.\s*/.test(line))
  const jsonItems = (data.chapters ?? []).flatMap((chapter) => chapter.items ?? [])
  if (sourceItems.length !== 398) {
    errors.push(`审计文件应有 398 行，实际 ${sourceItems.length} 行`)
  }
  for (let index = 0; index < Math.min(398, sourceItems.length); index += 1) {
    const match = /^(\d+)\.\s*(.+)$/.exec(sourceItems[index])
    if (!match) {
      errors.push(`审计文件第 ${index + 1} 行无法解析`)
      continue
    }
    if (match[1] !== jsonItems[index]?.number) {
      errors.push(`审计文件第 ${index + 1} 条条文号不一致`)
    }
    if (match[2].trim() !== jsonItems[index]?.original) {
      errors.push(`审计文件第 ${index + 1} 条原文与 JSON 不一致`)
    }
  }
}

if (errors.length > 0) {
  console.error('数据校验失败：')
  for (const error of errors) console.error(`- ${error}`)
  process.exit(1)
}

console.log(`数据校验通过：${count} 条，${data.chapters.length} 篇，底本「${data.source}」，版本「${data.version}」`)
for (const [title, chapterCount] of chapterCounts) {
  console.log(`  ${title}: ${chapterCount} 条`)
}
