# 伤寒论背诵

一个手机浏览器优先的单页 PWA：默认收录宋本《伤寒论》398 条、10 篇，也可以导入自己的 CSV / JSON 词库。书库另收《金匮要略》520 条、《黄帝内经》290 段（素问、灵枢各 81 篇）、《神农本草经》355 条，四本书各自独立保存背诵进度。

**书库选书 → 隐藏原文默背 → 独立提示开关 → 三档自评 → 录音对照 → 简单复习 → 经文库自由重背 → 统计 → 本地保存。**

![首页](docs/preview-home.png)
![原文与学习提示独立开关](docs/preview-recite.png)
![经文库多选](docs/preview-library.png)
![自由练习](docs/preview-practice.png)

## 已实现

- 底部三 Tab：书库 / 背诵 / 学习；书库选书后自动回到背诵。
- 书库：四本书分别标注底本版本：
  - 伤寒论 · 宋本（赵开美复刻）· 398 条 / 10 篇
  - 金匮要略 · 二十五篇本 · 520 条 / 25 篇
  - 黄帝内经 · 素问 · 灵枢白文 · 290 段 / 162 篇
  - 神农本草经 · 孙星衍辑本 · 355 条 / 上中下三品
- 古籍数据由独立工作区清洗后导入：`data/classics-raw/*.json`（扁平条文数组）经 `scripts/import-classics.mjs` 转为书库格式，源文件与转换脚本一并入库，便于复现与复核。
- 版本号在书库卡片书名下方和背诵页顶部都会显示。
- 多书隔离：伤寒论沿用旧进度 key；金匮/黄帝/神农分别使用独立 key，切换书籍不会串进度。
- 学习：占位页 + 右上角设置入口；设置页收纳座右铭、读音词典、统计和经文库。
- 默写挑战：学习区可从已背熟/模糊的条文中抽题，支持按原文顺序/随机、序号/首字/note 提示可多选（全不选为盲背）、5/10 条或自定义数量；逐字 diff 核对，独立结算，不写入复习排期。
- 首页：今日待新背 / 待复习 / 已完成、总进度、连续打卡；每日新背数量支持快捷 5 / 10 / 20 条，也支持 1–999 的自定义数字，并保存在本地。
- 首页「背书法」卡片：默认收起，点击展开；内容为滚雪球背法（背第 1 条 → 第 2 条 → 1、2 条连背 → 第 3 条 → 1、2、3 条连背……晚上把今天和昨天连起来复习）与复习提示顺序（看条文序号 → 学习提示 → 首字提示 → 关键词挖空 → 原文）。
- 关键词挖空：《伤寒论》398 条全部重做，由 `scripts/build-cloze-keywords.mjs` 生成 `cloze-keywords.json`。只挖方名（含加减方）、关键症状、动作词；不挖六经病名（太阳病、阳明病…）、药名、剂量。每条配两套不同的挖空，背诵页点「换一组」切换。
- 背诵页「方剂组成与用法」：当前条文涉及方剂时显示按钮，点开看到原文组成、用法（方后注）和来源。数据由 `scripts/build-formula-original.mjs` 从《伤寒论》注本（伤寒论条辨、注解伤寒论、长沙方歌括）提取到 `formula-original.json`，113 首全覆盖。
- 起始条号：可切换「默认进度」或「指定条号」；指定后本次新背从该条开始顺序推进，超出总条数自动回到第 1 条；经文库点任一条可直接从该条开始。伤寒论等按条规划的书籍另支持「正序 / 倒序」：选倒序并从第 99 条开始，队列为 99 → 98 → … → 1（每组条数仍按「每次新背」设置，背完一组后首页起始条号自动往前推进；复习队列也按倒序排列）。
- 按篇规划：黄帝内经/金匮要略自动切换为「整篇背」或「拆分篇（均分到 X 天）」；首页与背诵页显示「当前进度：正在背 第 X 篇」，起始控件变为「起始篇目」。伤寒论/神农本草经仍按条规划。
- 座右铭：首次进入先写一句座右铭，显示在背诵页顶部；连续打卡满 3 天或首次使用满 3 天后可修改。
- 温故知新：点「开始背诵」时若昨天有自评记录，先提示去复习昨天的条文，也可直接开始新背。
- 读音提示：条文支持可选 `pinyin` 字段，多个读音用 `/` 分隔；背诵卡片有独立「读音提示」开关。
- 生僻字读音词典：可在经文库或读音提示面板里自建词条，自建读音优先于内置读音。
- 背诵页：原文默认隐藏；「显示原文」「首字提示」「关键词挖空」「读音提示」是四个独立开关。
- 「查看学习提示」也是独立开关：可以单独展开 note / translation，不需要先显示原文；默认隐藏。提示面板右侧有小铅笔，可为当前条文添加/覆盖本机自定义提示，也可恢复内建提要。
- 切到下一条时，原文、首字、挖空、读音、学习提示全部恢复默认隐藏；支持一键「全部关闭」。
- 卡片底部有「上一条 / 下一条」：第 1 条时上一条禁用；切换时提示状态自动重置。
- 三档自评：不熟 / 模糊 / 已背熟，评价后自动进入下一条，并更新复习计划。
- 打字默写：卡片可切换到默写模式，输入框按键盘输入；提交后逐字比对，写错标红、漏写加下划线、多写加删除线，并显示正确率；核对后仍可三档评分。
- 经文库：按篇章列出全部条文和状态，点单条即可重背，重背自评会更新复习计划。
- 背诵首页新增「自由勾选背诵」：底部抽屉按篇展开目录，逐条/按篇勾选，底部固定「开始背诵选中的 X 条」；未选中置灰，超过 50 条提示疲劳。
- 经文库支持复选框、悬浮操作栏（已选 X 条 / 全选当前篇 / 清空选择），以及「开始自选背诵」正式队列。
- 自选队列复用完整背诵卡片，三档自评真实写入进度与复习排期；中途退出可保存，下次从断点继续；超过 50 条会提示疲劳。
- 数据导入：支持 `.csv` / `.json`，可替换或追加词库，导入后持久化到 localStorage；刷新、重启浏览器后优先读取自定义词库。
- CSV 兼容 Excel 导出的 GBK / GB18030 中文编码，也支持 UTF-8 BOM。
- 默认词库之外的内容由用户自己提供；导入的词条会自动生成用于挖空的关键词。
- 录音对照：MediaRecorder 录音、回放、原文对照，手动标记漏句 / 错字 / 不熟，可写备注、可删除。
- 统计：已背 / 今日已背 / 待复习 / 连续打卡、最近 7 天柱状图、条文状态清单。
- PWA：manifest、离线缓存、可添加到主屏幕。
- 合规：学习区顶部有完整医疗免责声明；书库底部注明古籍公有领域与现代注解版权；导入词库前必须先确认“用户导入的内容需自行承担版权责任”。
- 合规：每本书底部标注各自的底本与数据来源，页面底部有免责声明与纠错反馈入口。

## 快速开始

需要 Node.js 20.19+（推荐 22 LTS）。

```bash
pnpm install
pnpm dev
```

打开终端提示的地址（通常是 `http://localhost:5173`），建议用手机尺寸的浏览器窗口查看。

没有 pnpm 时：

```bash
corepack enable
pnpm install
```

或者把命令里的 `pnpm` 换成 `npm`。

### 新增依赖

数据导入使用 Papa Parse 解析 CSV：

```bash
pnpm add papaparse
pnpm add -D @types/papaparse
```

本项目的 `package.json` 已经包含这两个依赖，正常执行 `pnpm install` 即可。

### 常用命令

```bash
pnpm dev            # 本地开发
pnpm test           # 复习调度 + 词库解析 + 进度持久化 + 书库路由/数据 + 打字比对 + 提示覆盖 + 起始条号 + 按篇规划 + 挑战队列 + 自选队列（78 项）
pnpm validate:data  # 校验默认 398 条数据、关键词、底本比对
pnpm validate:books # 校验四本书的 version、条数下限、数据文件与 id 唯一性
pnpm build          # 类型检查 + 生产构建，输出 dist/
pnpm preview        # 预览生产构建，通常为 http://localhost:4173
```

PWA 的 Service Worker 只在生产构建中注册。想验证离线安装，请运行：

```bash
pnpm build
pnpm preview
```

然后打开 `http://localhost:4173`。

## 目录结构

```text
data/
  shanghan.json              # 默认词库（398 条、10 篇）
  jingui.json                # 金匮要略（520 条、25 篇）
  huangdi.json               # 黄帝内经（290 段、素问+灵枢各 81 篇）
  shennong.json              # 神农本草经（355 条、上中下三品）
  books.json                 # 书库配置：书名、底本、配色、数据文件
  classics-raw/              # 古籍清洗工作区交付的原始扁平条文数组
    jingui.json / neijing.json / shennong.json
source/
  shanghan-full.txt          # 从底本导出的长文本（含序、注音等噪声）
  shanghan-398.txt           # 脚本清洗后的 398 条审计文本
  proofreading-report.md     # 赵开美宋本系统校勘记录
public/
  manifest.webmanifest       # PWA 配置
  sw.js                      # 离线缓存
  icons/                     # 应用图标
src/
  components/
    ImportCorpusDialog.tsx   # 导入词库弹层
    ...
  context/StudyContext.tsx   # 全局学习进度与写入入口
  context/BooksContext.tsx   # 当前书切换；切书即切换独立进度域
  data/index.ts              # 启动时读取本地词库，无则回退默认 JSON
  data/books.ts              # 书库路由：BookId → 数据 / 篇 / 条 索引
  lib/
    scheduler.ts             # 复习调度、到期判断、连续打卡
    corpusImport.ts          # CSV/JSON 解析、GBK 解码、词库构建与合并
    corpusStorage.ts         # 自定义词库 localStorage / 导入成功标记
    storage.ts               # 学习进度 localStorage（按书分 key）
    recordings.ts            # 录音 IndexedDB / Dexie
    date.ts                  # 本地日期工具
  pages/
    HomePage.tsx
    RecitePage.tsx
    LibraryPage.tsx          # 经文库 / 单条重背 + 正式自选队列
    StatsPage.tsx
  types.ts
scripts/
  build-full-data.py         # 清洗长文本并生成完整 shanghan.json
  import-classics.mjs        # 古籍扁平条文数组 → 书库数据格式
  validate-data.mjs          # 伤寒论数据校验
  validate-books.mjs         # 四本书的版本、条数下限、id 唯一性校验
  make-icons.py              # 生成 PWA 图标
```

## 数据导入

首页「词库」卡片 → **导入自定义词库**。支持点击选择或拖入文件，最大 5 MB、最多 2000 条。

![导入词库](docs/preview-import.png)

### CSV 格式

表头必须为：

```csv
篇章名称,条文序号,条文内容
辨太阳病脉证并治上,1,太阳之为病，脉浮，头项强痛而恶寒。
```

### JSON 格式

```json
[
  {
    "chapter": "辨太阳病脉证并治上",
    "number": "1",
    "original": "太阳之为病，脉浮，头项强痛而恶寒。"
  }
]
```

JSON 还接受可选的 `keywords`、`note`、`translation`、`pinyin` 字段；不提供 `keywords` 时会自动从原文生成挖空关键词。`pinyin` 是「词条 → 读音」对象，多读音用 `/` 分隔：

```json
{
  "pinyin": {
    "几几": "shū shū / jǐ jǐ",
    "恶风": "wù fēng / è fēng"
  }
}
```

### 替换与追加

- **替换当前词库**：只使用导入文件里的条文。学习进度仍保留在本机，但只对 id 相同的条文继续生效。
- **追加到当前词库**：保留现有条文；同篇章、同条文号会更新原文，并保留原 id 和学习进度。
- 导入成功后页面会刷新，并在首页显示成功提示。
- 自定义词库保存在 `localStorage` 的 `shanghan.customCorpus.v1`。启动时优先读取它，没有或损坏时才回退到 `data/shanghan.json`。
- 书库配置在 `data/books.json`，四本书分别对应 `data/shanghan.json`、`data/jingui.json`、`data/huangdi.json`、`data/shennong.json`；每本书的 `version` 字段就是书库和背诵页显示的底本版本。
- 自定义词库生效后，首页「词库」卡片会显示「自定义」，导入弹层里可以「恢复默认词库」。
- 文件格式不对（缺表头、JSON 语法错误、重复条文号等）会弹窗显示「导入失败，请检查文件格式」，并附带具体原因。

### 中文乱码处理

读取文件时先按严格 UTF-8 解码；若失败，会自动尝试 GB18030 / GBK。因此中文 Windows 上 Excel 直接导出的 GBK CSV 也可以导入。UTF-8 BOM、UTF-16 LE/BE BOM 也会被处理。

## 默认数据与底本

- 默认词库底本：**宋本《伤寒论》**，共 **398 条、10 篇**。
- 原始长文本：`source/shanghan-full.txt`，由工作区提供的 `伤寒论-2014.doc` 导出，包含序言、注音、校注等噪声。
- 生成后的默认词库：`data/shanghan.json`，格式与 App 读取的格式完全一致。
- 审计副本：`source/shanghan-398.txt`，只保留 `条文序号 + 原文`，方便逐条核对。
- 条文序号采用 1–398 的通行编号；篇章、条文内容和标点来自底本，并参校赵开美宋本系统及《金匮玉函经》《注解伤寒论》相关异文。
- 明确属于古今字、异体字的用字已作规范（如“痸疭→瘛疭”“旋复→旋覆”“恊热→协热”）；存在版本差异的条文保留底本选择并单独备案。
- 398 条均已补齐极简学习提要（`note`），正文和关键词不变；提示面板可直接显示，并可用小铅笔在本机覆盖或恢复内建提要。
- 详细校勘记录见 [`source/proofreading-report.md`](source/proofreading-report.md)。

### 其余三部经典

《金匮要略》《黄帝内经》《神农本草经》的正文来自独立的古籍清洗工作区，交付物是扁平条文数组：

```json
{ "id": "jingui-001", "chapter": "脏腑经络先后病脉证第一", "number": "1", "original": "…" }
```

原样保存在 `data/classics-raw/`，由 `scripts/import-classics.mjs` 转成 App 的书库格式（`data/{jingui,huangdi,shennong}.json`）：

```bash
node scripts/import-classics.mjs          # 重新生成三本书的数据
node scripts/import-classics.mjs --check  # 只校验源文件，不写入
```

转换规则：

1. 按 `chapter` 字段分组，平铺的「条 → 篇」变成应用的「篇 → 条」两级；
2. 条 id 改写为 `jg-001` / `hd-001` / `sn-001`，与 `sh-001` 的既有约定一致，且跨书全局唯一；
3. 原数据没有 `keywords` / `note` / `translation`，一律置空；
4. 《神农本草经》源数据把药名放在 `chapter`（如「上品·甘草」），应用把篇名放在章节层，故按卷次收成上品 / 中品 / 下品三篇，药名回填到条文开头（`甘草 味甘，平。…`），与本经的刻本行款一致。

数据限制（源文本决定，未作臆改）：

- 三部书均无人工标注的关键词，故「关键词挖空」按钮显示为「暂无关键词」；`note` / `translation` 为空时，学习提示面板显示「本条文暂无学习提示」。
- 底本为旧式电子文本，超出 GB2312 的罕用字在源头已被删除，句中会保留一个空格作为缺字标记（如「恬 虚无」）。
- 神农本草经的药名有十余处残缺，残缺者标为「佚名」；判定与清单见清洗工作区的 README。

### 重新生成完整数据

项目自带 Python 标准库脚本，不需要安装第三方包：

```bash
python scripts/build-full-data.py
```

默认读取 `source/shanghan-full.txt`，生成：

- `data/shanghan.json`
- `source/shanghan-398.txt`

也可以处理你手里的其他长文本：

```bash
python scripts/build-full-data.py --input your-book.txt --output data/shanghan.json
```

脚本会：

1. 统一换行、去掉 BOM；
2. 删除独立页码、`第 x 页`、页码横线等；
3. 删除拼音/注音行和行内拼音括号；
4. 识别「辨……脉证并治」篇章标题；
5. 用正则提取 `1. 条文` 格式的序号与正文，并合并跨行条文；
6. 校验条文号必须从 1 连续到 398，数量不对会直接报错；
7. 生成与当前 App 完全一致的数据结构和 `sh-001`–`sh-398` 稳定 id。

生成后运行：

```bash
pnpm validate:data
```

会检查 398 条、10 篇、id/条文号唯一、序号连续、关键词都在原文中，并与 `source/shanghan-398.txt` 逐字比对。

> 如果浏览器里之前导入过自定义词库，App 会继续优先显示自定义词库。打开「导入自定义词库」→「恢复默认词库」，即可切回这次生成的 398 条版本。

## 典籍库与互链

典籍库（`/classics`）收录 70 部公有领域古籍，其中四部原典为白文全本：

| 原典 | source_id | 篇 / 品 | 段 |
| --- | --- | --- | --- |
| 黄帝内经（素问·灵枢） | `ORIGINAL-HUANGDI` | 162 篇 | 290 |
| 伤寒论（宋本） | `ORIGINAL-SHANGHAN` | 10 篇 | 398 |
| 金匮要略 | `ORIGINAL-JINGUI` | 25 篇 | 520 |
| 神农本草经 | `ORIGINAL-SHENNONG` | 3 品 | 355 |

路由：`/classics` → `/classics/:sourceId` → `/classics/:sourceId/:sectionId`，正文页支持 `?q=关键词&p=篇内段号` 定位并高亮。

**互链方向**

- 药物作用 → 《神农本草经》药条（`/classics/ORIGINAL-SHENNONG/...`）、以及每味药涉及的《伤寒论》方剂条文。
- 方剂作用 → 《伤寒论》主方条文；若同方见于《金匮要略》，再给一条金匮篇目入口。
- 原典阅读页 ← 反向：《伤寒论》《金匮要略》篇首列出「本篇方剂」，《神农本草经》每条药下挂「药物作用」，《黄帝内经》每篇给出「在背诵库读本篇」。

**药物 / 方剂**

- 列表搜索词写在 URL（`/study/herbs?q=发热`），点进详情再返回不会丢筛选结果；详情页会**自动展开并滚动到命中的那条主治**并描边，命中优先级：完全同名 → 以关键词开头 → 包含。
- 药名合并规则在 `src/config/herb-synonyms.json`：只合并**药名**（浓朴/厚朴、卮子/栀子、术/白术、牡桂/桂枝，以及「石膏如鸡子大」「泽泻等分」这类剂量残句），合并后异名显示在「别名」里。
- **症状与病机的词条一律不合并**：发热、身热、潮热是三条独立主治，不做同义词归一，也不改写任何 target 文本。

**原典定位索引**

互链的锚点由 `src/config/original-links.json` 提供，脚本生成、不要手改：

```bash
node scripts/build-original-links.mjs    # 生成索引
node scripts/validate-original-links.mjs # 校验每个锚点在本篇正文里真实存在
```

索引来源：`formulas.json` 的 `related_clauses`（《伤寒论》条文号）+ 正文匹配（异体字、加味方都做了剥离，避免「白虎加桂枝汤」被当成「桂枝汤」）。药条优先用 `herbs.json` 的 `original` 原文全等匹配，其次按药名在段首定位。

修改药物 / 方剂数据后的完整顺序：

```bash
node scripts/build-herb-claims.mjs
node scripts/build-formula-claims.mjs
node scripts/merge-extra-claims.mjs
node scripts/build-original-links.mjs
pnpm validate
```

> 《神农本草经》底本缺「茯苓」「厚朴」等条（原文里写作「浓朴」等），这些药不会生成药条链接，不做人工补字。

## 学习进度存储

- 每次三档自评会**立即**写入 `localStorage`，不等页面刷新。
- 伤寒论沿用 `shanghan.progress.v1`；金匮要略使用 `shanghan.progress.v1.jingui`；黄帝内经使用 `shanghan.progress.v1.huangdi`；神农本草经使用 `shanghan.progress.v1.shennong`。每本书另有对应的 `.backup` 备份键，主键损坏或被清空时会尝试恢复。
- 当前选中的书保存在 `shanghan.currentBook.v1`，刷新后继续停留在同一本书。
- 页面隐藏、关闭时还会再保存一次，降低“评完立刻关页面”导致丢失的概率。
- 进度按「同一浏览器 + 同一网址」隔离。换浏览器、换域名、无痕模式、清除站点数据，都会看不到旧进度；这不是被默认数据覆盖。
- 更新 Netlify 站点时，请进入已有站点的 **Deploys** 页拖入新的 `dist`，不要再次使用 `app.netlify.com/drop` 创建新站点，否则网址改变会得到一套全新的空存储。

## 复习规则

调度逻辑集中在 `src/lib/scheduler.ts`，刻意保持简单、可替换：

| 自评 | 下次复习 |
| --- | --- |
| 不熟 | 明天 |
| 模糊 | 明天 |
| 已背熟 | 1 天 → 3 天 → 7 天 → 15 天，之后维持 15 天 |

- 所有日期按浏览器本地时区计算，不依赖 UTC 零点。
- 首页「待复习」= 当前词库中 `nextReviewAt <= 今天` 的条文。
- 复习或单条重背时再次自评都会重新计算：模糊 / 不熟会把递进阶段归零。
- 连续打卡按「当天有任意自评记录」计算；今天还没学时，从昨天开始算，避免零点断签。
- 替换自定义词库后，旧词库中已不存在的条目不会计入总进度和待复习。

## 经文库与自选背诵

经文库提供两种背诵入口：

- **点条文本身**：进入单条重背，三档自评会更新这条的复习计划。
- **勾选复选框 → 开始自选背诵**：创建一个正式自选队列：
  - 复用完整背诵卡片（提示、拼音、打字默写、录音、三档自评）；
  - 三档自评真实写入本地进度，更新首页任务与复习排期；
  - 支持跨篇章勾选；
  - 中途点返回会询问是否保存，保存后可在经文库「继续」；
  - 超过 50 条会提示「一次背太多容易疲劳哦」。
- 悬浮栏支持「全选当前篇」（选中最后勾选那一条所在篇的当前筛选条文）和「清空选择」。

## 录音说明

- 使用浏览器 `MediaRecorder`，不需要后端，不上传。
- 录音 Blob 存在 IndexedDB；每个条文只保留最近一次录音，可删除。
- 手动标记（漏句 / 错字 / 不熟）和备注也保存在 IndexedDB，输入后自动保存。
- 浏览器要求安全上下文：**HTTPS 或 localhost** 才能请求麦克风。手机通过局域网 IP 打开时，可能因不是 HTTPS 而无法录音。
- 当前版本**不做**自动语音识别、发音评分或自动纠错，只做录音回放 + 人工标记。
- 清除浏览器站点数据、换浏览器或换设备，录音、进度和自定义词库都会丢失。

## 部署

构建产物在 `dist/`，是纯静态文件。

### 备案信息

站点已通过 ICP 备案，服务名称「千星经典学习」，服务内容按「其他（非医疗）」申报。备案号集中在 `src/config/site.ts`：

- `ICP_NUMBER`：黔ICP备2026024286号（审核通过日 2026-12-11）
- `ICP_DOMAINS`：备案号只在 `qianxingtcm.cn` 及其子域展示；个人版 `qianxing-personal.cn` 走境外节点不备案，页脚不挂这个号
- `POLICE_NUMBER` / `POLICE_CODE`：公安联网备案通过后填这里，留空则不显示

页脚组件 `src/components/SiteLegalFooter.tsx` 挂在 `AppShell`，全站所有页面底部可见：ICP 号链接工信部备案系统，公安备案号链接全国互联网安全管理服务平台。

**合规红线**：备案口径是非医疗，因此正式域名上不得出现在线问诊、诊断、开方、用药指导功能。病案与处方复盘模块由 `src/lib/compliance.ts` 的 `REVIEW_MODE` 控制，只有配置 `VITE_MEDICAL_MODULES=on` 的个人版部署才显示。

**公开站关闭 AI**：`AI_ENABLED = !REVIEW_MODE`。线上公开站（未配置 `VITE_MEDICAL_MODULES=on`）不显示 AI 导师、全局 AI 助手、训练判定、医案 AI 入口，`/tutor` 重定向回学习页，学习页改为「知识库检索」入口（本机检索条文/方剂/药物/典籍原文，不联网）；服务端 `functions/api/chat.ts` 与 `functions/api/websearch.ts` 只允许 `qianxing-personal.cn` 及其子域、本地调试和 `VITE_MEDICAL_MODULES=on` 的项目调用，其余域名一律 403。个人版（`VITE_MEDICAL_MODULES=on`）行为保持不变。公开站部署时还应移除 `DEEPSEEK_API_KEY`、`TAVILY_API_KEY` 作为双保险。

### Vercel

1. 把项目推到 GitHub / GitLab。
2. Vercel 导入仓库，Framework 选 Vite。
3. Build Command：`pnpm build`；Output Directory：`dist`。
4. 部署后使用 Vercel 提供的 HTTPS 域名即可安装 PWA。

### Netlify

1. 导入仓库。
2. Build Command：`pnpm build`；Publish Directory：`dist`。

### GitHub Pages

项目使用 `base: './'` 和 `HashRouter`，部署到仓库子路径也能正常打开。

1. `pnpm build`。
2. 把 `dist/` 发布到 GitHub Pages（例如 `gh-pages` 分支，或用 `actions/upload-pages-artifact` + `actions/deploy-pages`）。
3. 不需要额外配置 SPA 404 回退，因为路由在 URL hash 中。

> 本地直接双击 `dist/index.html` 不保证可用；请用静态服务器或 `pnpm preview`。

## 反馈入口

页面底部的「纠错反馈」会打开一个模板弹窗，并提供 `mailto:` 链接。当前链接**不预设收件人**，避免写死一个不存在的邮箱；如需固定反馈邮箱，请修改 `src/components/FeedbackDialog.tsx` 中的 `mailto`。

## 当前版本没有做

- 账号、登录、后端、云同步
- 自动语音识别、发音评测
- 官方维护的多词书内容
- 支付、会员、排行榜、社区
- 复杂 FSRS / SM-2 算法
- 任何医疗建议或诊疗功能

## 免责声明

本应用仅用于《伤寒论》学习背诵，不构成医疗建议。请勿依据本应用自行用药或诊断。默认条文已完成第一轮文字校勘，仍建议用纸本或校勘本复核；用户导入的内容由其自行负责校对。
