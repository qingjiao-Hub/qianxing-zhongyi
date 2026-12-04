# 任务书 · 代码线（P0：典籍检索接入）

**执行者**：代码工作区
**可写目录**：`src/`、`functions/`
**禁止**：修改 `data/`、`public/data/`、`public/classics/`、`README.md`；不执行 `git commit` / `git push`。

---

## 一句话目标

让 AI 导师回答时能检索到 8 部核心典籍的原文，并在回答下方列出**可点击跳转**的参考原文。

数据线正在并行产出索引，格式见 `docs/planning/TASK-DATA.md`，**按契约编码，不要改字段名**。索引文件可能还没生成，用下面的容错要求顶住。

## 1. 新增 `src/lib/classicSearch.ts`

```ts
export interface ClassicSegment {
  anchor: string
  ref: string
  volume: string
  section: string
  text: string
}

export interface ClassicHit {
  bookId: string
  bookTitle: string
  segment: ClassicSegment
  score: number
}

export function searchClassics(query: string, index: ClassicIndex, limit?: number): ClassicHit[]
export function buildClassicContext(hits: ClassicHit[]): string
export async function loadClassicIndex(): Promise<ClassicIndex | null>
```

要求：

- `loadClassicIndex()` 先取 `data/index/manifest.json`，再按需 fetch 各书文件并缓存（同一书只拉一次）。**任何一步失败都返回 `null`，不得抛错中断对话。**
- 检索用中文 n-gram（2–4 字）重叠计分 + 长命中加权，不引入分词库、不引入新依赖。
- 停用词至少覆盖：`的、了、是、为、什么、怎么、为什么、请问、一下、解释`。
- `limit` 默认 5，命中少于 2 条时返回空数组（避免噪声硬塞给模型）。
- `buildClassicContext()` 每条形如：`《伤寒论》第 12 条（辨太阳病脉证并治上）：太阳中风，阳浮而阴弱……`，总长不超过 4000 字。

## 2. 接入 `src/pages/TutorPage.tsx`

现有逻辑是 `loadFormulas()` + `retrieveFormulaContext()` 得到 `ragContext`。改为：

- `Promise.all([formulas, herbs, classicIndex])` 并行加载，任一失败不影响其它。
- `context = [formulaContext, classicContext].filter(Boolean).join('\n\n')`，总长控制在 10000 字以内（`functions/api/chat.ts` 上限 12000）。
- 失败时保持现有行为：没有 context 也照常对话。

## 3. 回答下方「参考原文」

- 每次发送时记住本次命中的 `ClassicHit[]`，在对应的助手回答卡片下方渲染小卡片：书名 + `ref` + 片段前 40 字。
- 点击跳转 `/classics/<bookId>?anchor=<encodeURIComponent(anchor)>`。
- 没有命中就不渲染，不要占位。

## 4. 阅读器支持定位 `src/pages/ClassicReaderPage.tsx`

- 读取 `?anchor=`，解析出 `ref` / `volume` / `section`。
- 能匹配到卷就直接展开该卷并滚动到对应段落；匹配不到就退化为打开该书第一卷顶部，**不要白屏、不要报错**。
- 这一步只做最小实现，不重构阅读器。

## 5. 顺手修正 `functions/api/chat.ts`

拼接 system prompt 时那句 `【方剂库检索上下文】` 已经名不副实（现在含本草原文与典籍片段），改为 `【检索上下文】`。

## 6. 测试

新增 `src/lib/classicSearch.test.ts`（不要依赖真实索引文件，用内联小样本）：

- n-gram 检索能命中，噪声短语返回空数组
- `buildClassicContext` 输出含书名与 `ref`，且长度受控
- 索引缺失（manifest 404）时 `loadClassicIndex()` 返回 `null` 而不是抛错

## 验收

```bash
pnpm test     # 全绿，且新增用例覆盖上面三条
pnpm build    # tsc + 构建通过
```

外加一条人工验收（索引生成后）：本地问「少阳枢机不利为什么用小柴胡汤」，回答下方出现《伤寒论》相关条文的可点卡片，点进去能定位到那一卷。

## 报告要求

回复里给出：改动文件清单、新增测试名、`pnpm test` 与 `pnpm build` 的实际输出结论、以及你认为还没做扎实的地方。**不要**顺手改无关文件。
