#!/usr/bin/env node
/**
 * 医案分片校验：index / shards / fulltext。
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIR = join(ROOT, 'public', 'data', 'cases')
const SH = join(DIR, 'shards')
const SRC = join(ROOT, 'public', 'data', 'medical-cases-v2.json')

const index = JSON.parse(readFileSync(join(DIR, 'index.json'), 'utf-8'))
const fulltext = JSON.parse(readFileSync(join(DIR, 'fulltext.json'), 'utf-8'))
const src = JSON.parse(readFileSync(SRC, 'utf-8'))

const fails = []
const fail = (m) => fails.push(m)

if (index.cases.length !== src.length) fail(`index ${index.cases.length} ≠ 原文件 ${src.length}`)
if (fulltext.cases.length !== src.length) fail(`fulltext ${fulltext.cases.length} ≠ ${src.length}`)

const shardFiles = readdirSync(SH).filter((f) => f.endsWith('.json'))
const shards = new Map()
for (const f of shardFiles) {
  const p = join(SH, f)
  const size = statSync(p).size
  if (size > 200 * 1024) fail(`${f} 超过 200 KB（${(size / 1024).toFixed(1)} KB）`)
  const d = JSON.parse(readFileSync(p, 'utf-8'))
  if (d.id + '.json' !== f) fail(`${f} 的 id 与文件名不一致（${d.id}）`)
  shards.set(d.id, d)
}

const idxSize = statSync(join(DIR, 'index.json')).size
if (idxSize > 320 * 1024) fail(`index.json 超过 320 KB（${(idxSize / 1024).toFixed(1)} KB）`)

let sum = 0
const shardIds = new Set()
for (const s of shards.values()) {
  sum += s.cases.length
  for (const c of s.cases) shardIds.add(c.id)
}
if (sum !== src.length) fail(`分片 case 总数 ${sum} ≠ ${src.length}`)

for (const c of index.cases) {
  if (!shards.has(c.shard)) fail(`${c.id} 的 shard ${c.shard} 不存在`)
  if (!shardIds.has(c.id)) fail(`${c.id} 不在任何分片中`)
}

const sizes = [...shards.values()].map((s) => s.cases.length)
console.log(
  `cases ${src.length} | shards ${shards.size} | index ${(idxSize / 1024).toFixed(1)} KB | fulltext ${(statSync(join(DIR, 'fulltext.json')).size / 1024).toFixed(0)} KB`,
)
console.log(`每片平均 ${(sum / shards.size).toFixed(1)} 条`)
if (fails.length) {
  console.error(`校验失败 ${fails.length} 项`)
  for (const f of fails.slice(0, 20)) console.error('  ✗', f)
  process.exit(1)
}
console.log('全部校验通过')
