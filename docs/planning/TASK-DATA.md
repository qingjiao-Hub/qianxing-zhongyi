# 任务书 · 数据线（P0：典籍检索索引）

**执行者**：数据工作区
**产出目录**：`public/data/index/`、`scripts/`
**禁止**：修改 `src/`、`functions/`、`README.md`；不执行 `git commit` / `git push`。

---

## 一句话目标

把下面 8 部书切成可检索的片段，产出前端能直接加载的索引文件，让 AI 能引用经典原文。

## 8 部书与来源

| id | 书 | 来源 |
| --- | --- | --- |
| `shanghan` | 伤寒论（宋本 398 条） | 项目 `data/shanghan.json` |
| `jingui` | 金匮要略（520 条） | 项目 `data/jingui.json` |
| `shennong` | 神农本草经（355 条） | 项目 `data/shennong.json` |
| `sishengxinyuan` | 四圣心源 | `D:\中医古籍数据处理\classics\TCM-014-四圣心源.json` |
| `changshayaojie` | 长沙药解 | `…\TCM-015-长沙药解.json` |
| `benjingshuzheng` | 本经疏证 | `…\TCM-050-本经疏证.json` |
| `zhubingyuanhou` | 诸病源候论 | `…\TCM-048-诸病源候论.json` |
| `suwenxuanjie` | 素问悬解 | `…\TCM-021-素问悬解.json` |

源文件字段先自己 `Get-Content … | ConvertFrom-Json` 看清再写脚本，不要凭猜测。

## 输出格式（这是契约，代码线按此对接，不要自行改字段名）

`public/data/index/manifest.json`

```json
{
  "version": 1,
  "generated_at": "2026-12-04",
  "totals": { "books": 8, "segments": 12345, "bytes": 4567890 },
  "books": [
    {
      "id": "shanghan",
      "title": "伤寒论",
      "author": "张仲景",
      "dynasty": "汉",
      "source": "项目 data/shanghan.json（宋本 398 条）",
      "file": "shanghan.json",
      "segments": 398,
      "bytes": 456789
    }
  ]
}
```

`public/data/index/<id>.json`

```json
{
  "id": "shanghan",
  "title": "伤寒论",
  "segments": [
    {
      "anchor": "shanghan#12",
      "ref": "第 12 条",
      "volume": "辨太阳病脉证并治上",
      "section": "",
      "text": "太阳中风，阳浮而阴弱，阳浮者热自发，阴弱者汗自出……"
    }
  ]
}
```

### 字段规则

- `anchor`：`<id>#<ref>`，同一书内唯一。`ref` 用人能读的定位（`第 12 条` / `卷一·伤寒总论` / `上品·丹沙`）。
- `volume` / `section`：尽量对齐阅读器的 `volume` / `section` 字段，供跳转定位；没有就留空字符串，不要编。
- `text`：纯正文，**不要混进注文和现代译文**。超过 1200 字的段落按句号切开，同 `ref` 用 `anchor` 后缀 `-1`、`-2` 区分。
- 清理 HTML 标签、全角空格、连续空白、原书页码行。

### 体积红线

- 单文件 ≤ 1.5 MB，8 个文件合计 ≤ 8 MB。
- 超限时依次处理：① 去掉注文只留白文 ② 截断最长片段 ③ 都不行就报告，不要偷偷删整本。

## 交付物

1. `scripts/build-classic-index.mjs`：读源数据 → 写 `public/data/index/`。可重复运行（幂等），支持 `--dry` 只打印统计。
2. `scripts/validate-classic-index.mjs`：校验 8 本齐全、字段非空、`anchor` 唯一、体积上限，失败 `exit 1`。
3. 生成的 9 个 JSON 文件。
4. 在任务回复里报告：每本书的片段数、字节数、切分规则、被截断或丢弃的内容及原因。

## 验收

```bash
node scripts/build-classic-index.mjs --dry   # 打印统计，不写文件
node scripts/build-classic-index.mjs         # 生成索引
node scripts/validate-classic-index.mjs      # 全部通过
```

抽查三条：`shanghan#12` 的 `text` 是否为桂枝汤条原文；`shennong` 里能否检索到「桂枝」；`benjingshuzheng` 片段是否带卷次。
