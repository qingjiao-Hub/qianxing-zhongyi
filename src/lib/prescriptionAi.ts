import { buildTutorSystemPrompt } from '../config/aiPrompt'
import type { PrescriptionAnalysis } from './prescriptionAnalysis'
import { describeDosageDiff, type FormulaMatch } from './prescriptionMatch'
import { formatPrescriptionHerb } from './prescriptionParse'
import { streamTutorChat } from './tutorApi'

/**
 * 跟师方研习的 AI 层：整个功能里唯一联网的地方。
 *
 * 关掉方式：把 PRESCRIPTION_AI_ENABLED 改成 false，或在设置里以后加总开关。
 * 页面只负责调用本模块，不直接碰 /api/chat。
 */
export const PRESCRIPTION_AI_ENABLED = true

/** 供页面显示「AI 层已关闭」时用的说明。 */
export const PRESCRIPTION_AI_DISABLED_MESSAGE =
  'AI 复盘已关闭：本地拆药、本经药条、近似成方与加减差异仍可正常使用。'

const STRUCTURE = `## 一、病机推断
## 二、病位与影响
## 三、与相似病机/症状的鉴别
## 四、选方与出处
## 五、方义与君臣佐使
## 六、逐味剂量
## 七、加减分析
## 八、替代方
## 九、辨证复核：这个方对不对症
## 十、学习总结
## 十一、病案记录
## 十二、出处清单`

export function buildPrescriptionSystemPrompt(): string {
  return `${buildTutorSystemPrompt('integrated')}

【本次任务：跟师方研习 · 处方复盘】
学生给出他自己开的方（药味、用量，可能与知识库原方不同）和症状/舌脉。你要像严格的临床带教老师一样复盘，不写泛泛的套话。

【硬性规则】
1. 只依据学生提供的症状、舌脉、方药，以及上下文中「本地库事实」。不要虚构患者性别、年龄、病程、检查结果；学生没写的信息写「未提供」。
2. 每条结论都要给依据：症状的哪一句、哪味药、哪个剂量。没有依据就写「依据不足」，不要用想象补。
3. 出处只能引用上下文中给出的本地库条目，格式固定为《伤寒论》第X条、《金匮要略》某篇、《神农本草经》某品·某药。上下文没有的写「本地库未收录」，严禁编造条文号、篇名、药条或原文。
4. 学生实际用量与知识库原方不一致时，一律按学生用量分析；先指出差异，再解释这个差异可能意味着什么，不要默认套原方。
5. 辨证复核要敢下判断：这个方对症状是否对证、哪里对、哪里可能不对、有没有辨错的可能（六经/脏腑定位、寒热虚实、表里、兼夹证）。不确定就给出两种可能和鉴别点，并说明还需要问什么。
6. 不要开新的具体剂量处方，不给患者诊断结论。这是学习复盘，不是诊疗。
7. 分析要严，宁可指出「证据不足」，也不要把通行说法冒充经典原文。
8. 第十一节「病案记录」是留档件，允许与前面各节重复，不要为了简洁省掉鉴别、加减和思考；学生可以自己删，你不要先替他删。

【输出结构】严格使用下面的 Markdown 二级标题，顺序不变；每节宁多勿少，但不要重复。
${STRUCTURE}

【各节要求】
- 一、病机推断：从症状与舌脉推出核心病机，写清推理链。
- 二、病位与影响：病位（六经/脏腑/表里/上下焦）、影响了哪些功能，逐条对应症状。
- 三、鉴别：列出最相近的 1–3 个病机或证型，说明相同点、不同点、学生方里的哪些药支持/不支持。
- 四、选方与出处：方名、原方出处（用上下文给的书名与条号）、原方组成、原方用药比例；再列学生方与原方的加减和剂量差异。
- 五、方义与君臣佐使：逐味归位，说明依据（药量、药性、在方中的位置），不要只贴标签。
- 六、逐味剂量：每味药写「用量—在方中的作用—与学生实际用量的关系」；对超常或偏小的剂量单独说明。
- 七、加减分析：为什么加、为什么减；还能不能换别的药，换的代价是什么。
- 八、替代方：除当前方外还可考虑哪些方（只从上下文近似方和你的通行知识里选），各自适用条件与代价；给出你更倾向哪一个及理由。
- 九、辨证复核：明确回答「这个方对不对症」；列出可能辨错的地方、证据不足之处、需要补充的四诊信息。
- 十、学习总结：把「症状 → 病机 → 治法 → 方药 → 剂量」串成一条便于记忆和复用的线，写给学生的笔记，不要写成论文。
- 十一、病案记录：写成一份可以直接留档的完整病案，允许与前面重复，宁可详写，学生可自行删减。用 ### 子标题按下面顺序展开：
  ### 主诉与现症
  ### 舌脉与诊断
  ### 方药（逐味剂量）
  ### 病机分析
  ### 辨证依据（症状、舌脉逐条对应病机）
  ### 鉴别诊断（把第三节的鉴别完整收进来：相同点、不同点、哪些药支持/不支持）
  ### 方义与君臣佐使
  ### 逐味剂量思路
  ### 加减思路（为什么加、为什么减、还可以怎么换）
  ### 替代方与选择理由
  ### 辨证复核（对证与否、可能辨错、证据不足）
  ### 思考（其他可能、可去可加的药、下一步要问什么、要观察什么）
  ### 按语
  不要写患者姓名、年龄、住址、联系方式；年龄/体重/脉象未提供时，在病案里注明「未提供」。
- 十二、出处清单：逐条列出本节用到的出处，一行一条；本地库没有的明确标「未收录」。`
}

function describeMatch(match: FormulaMatch, index: number): string {
  const relation =
    match.relation === 'same'
      ? '组成与原方一致'
      : match.relation === 'modified'
        ? '在原方基础上加减'
        : '与原方相比有缺味'
  const lines = [
    `${index + 1}. ${match.formula.name}（${relation}；共有 ${match.matched.length}/${match.comparison.expectedCount} 味，相似度 ${Math.round(match.score * 100)}%）${
      match.isWeak ? ' —— 仅药对/局部参照，不能当底方' : ''
    }`,
  ]
  if (match.origins.length > 0) {
    lines.push(
      `   出处：${match.origins
        .map((origin) => `${origin.bookName} ${origin.label}（${origin.detail}）`)
        .join('；')}`,
    )
  } else {
    lines.push('   出处：本地库未收录原典锚点')
  }
  lines.push(`   原方组成：${match.formula.ingredients.join('、')}`)
  lines.push(
    `   原方比例：${match.ratio.text || '原方多为古法量，仅按组成与原文剂量对照，不强行换算'}`
  )
  lines.push(
    `   学生方加减：加 ${match.added.length > 0 ? match.added.join('、') : '无'}；减 ${
      match.omitted.length > 0 ? match.omitted.join('、') : '无'
    }`,
  )
  if (match.dosageDiffs.length > 0) {
    lines.push(
      `   剂量差异（以 ${
        match.comparison.ratioReference ?? '第一味共有药'
      } 为基准）：${match.dosageDiffs.map(describeDosageDiff).join('；')}`,
    )
  } else {
    lines.push('   剂量差异：共有药味里没有可比较的现代剂量差异（古法量只比对有无）')
  }
  return lines.join('\n')
}

export function buildPrescriptionContext(
  analysis: PrescriptionAnalysis,
  symptomText: string,
): string {
  const parts: string[] = []
  parts.push(
    `【学生方药】${
      analysis.herbs.length > 0
        ? analysis.herbs.map(formatPrescriptionHerb).join('、')
        : '未填写'
    }`,
  )
  parts.push(`【学生填写症状/舌脉】${symptomText.trim() || '未提供'}`)
  parts.push(
    '【本地库：逐味药事实】学生在方中的实际用量已按原文保留；异名已归一，但原文写法附在后面。主治词条是从原文抽取的片段，可能有断句或异体字，只作线索，不要当成规范证型名，也不要把片段当完整原文引用。',
  )

  if (analysis.herbDetails.length === 0) {
    parts.push('- 未拆出药味')
  } else {
    for (const detail of analysis.herbDetails) {
      if (!detail.found) {
        parts.push(
          `- ${detail.herb.raw}：药物库未收录，不要凭空补本经药条或主治；可提示学生核对药名。`,
        )
        continue
      }
      const aliases =
        detail.aliases.length > 0 ? `；别名：${detail.aliases.join('、')}` : ''
      const shennong = detail.shennong
        ? `${detail.shennong.bookName}·${detail.shennong.label}`
        : '本经未收录'
      parts.push(
        `- ${detail.herb.raw} → ${detail.entryName}${aliases}；本经：${shennong}；主治词条：${
          detail.indications.length > 0 ? detail.indications.join('、') : '无'
        }；见于经方：${detail.formulaNames.length > 0 ? detail.formulaNames.join('、') : '未载'}`,
      )
    }
  }

  parts.push('【本地库：最相近成方】按药味重合度排序，只作对照，不是辨证结论。')
  if (analysis.matches.length === 0) {
    parts.push('- 库中没有两味以上重合的成方，请基于原方与药对知识分析，并说明匹配不足。')
  } else {
    if (analysis.matches.every((match) => match.isWeak)) {
      parts.push(
        '- 注意：本地库没有与全方高度重合的成方。下面只是药对/局部参照，不能当作底方，也不要据此反推“原方”。',
      )
    }
    analysis.matches.forEach((match, index) => {
      parts.push(describeMatch(match, index))
    })
  }

  parts.push(
    '【口径】以上「本地库事实」可直接引用；AI 自己的通行认识要明确标【通行认识】，不要冒充经典原文。学生实际用量与知识库原方不同时，以学生用量为准。',
  )
  return parts.join('\n')
}

export function buildPrescriptionUserMessage(
  herbText: string,
  symptomText: string,
): string {
  return `请复盘下面这张方。学生填写如下，未写的信息不要补。

【症状/舌脉】
${symptomText.trim() || '未提供'}

【方药】
${herbText.trim() || '未填写'}

请严格按约定的十二节结构输出，重点回答：病机是什么、影响了哪些地方、与哪些病机/症状需要鉴别、选的什么方出自哪里、原方比例多少、为什么用这个方、可不可以用其他方、为什么这样加减、每味剂量起什么作用、这个方到底对不对症、有没有辨错的可能。最后给出学习总结和病案记录。病案记录要按约定子标题写成完整留档版，把鉴别、加减、替代方、辨证复核和你的思考都收进去，允许重复，学生自己删。`
}

export interface PrescriptionAiChunk {
  sections: string
  instruction: string
  /** 本段正文上限（字），接近 1800 token 的实际容量 */
  maxChars: number
}

/**
 * EdgeOne 的 /api/chat 单次输出大约只能到 1800 token（约 1100–1200 个汉字），
 * 再大会直接「Error return from script」。所以把十二节拆成十段：
 * 每段只负责一到两节，能用满单次额度，细节不会被挤掉；十段并发生成，总耗时反而更短。
 */
export const PRESCRIPTION_AI_CHUNKS: PrescriptionAiChunk[] = [
  {
    sections: '一、二',
    instruction:
      '先写 ## 一、病机推断（300–450 字，写清从症状到病机的推理链），再写 ## 二、病位与影响（300–450 字，逐条对应症状）。',
    maxChars: 1000,
  },
  {
    sections: '三',
    instruction:
      '只写 ## 三、鉴别：列出最相近的 1–3 个病机或证型，逐个写相同点、不同点、学生方里哪些药支持或不支持。',
    maxChars: 800,
  },
  {
    sections: '四',
    instruction:
      '只写 ## 四、选方与出处：写清底方、出处（书名与条号）、原方组成与比例、学生方与原方的加减和剂量差异。不要展开方义。',
    maxChars: 900,
  },
  {
    sections: '五',
    instruction:
      '只写 ## 五、方义与君臣佐使：逐味归位，每味都说明依据（药量、药性、在方中的位置），不要只贴标签，也不要重复第四节的原方组成。',
    maxChars: 1000,
  },
  {
    sections: '六',
    instruction:
      '只写 ## 六、逐味剂量：每味药一行，写「用量—在方中的作用—与学生实际用量的关系」；对超常或偏小的剂量单独说明。',
    maxChars: 1000,
  },
  {
    sections: '七',
    instruction: '只写 ## 七、加减分析：逐条写为什么加、为什么减，还能不能换别的药，换的代价是什么。',
    maxChars: 800,
  },
  {
    sections: '八',
    instruction:
      '只写 ## 八、替代方：列出可考虑的替代方，各自适用条件与代价，最后给出你更倾向哪一个及理由。',
    maxChars: 800,
  },
  {
    sections: '九、十',
    instruction:
      '先写 ## 九、辨证复核（明确回答这个方对不对症，列出可能辨错处、证据不足之处、还需补充的四诊信息），再写 ## 十、学习总结（把症状→病机→治法→方药→剂量串成一条便于复用的线）。',
    maxChars: 900,
  },
  {
    sections: '十一（主诉至鉴别诊断）',
    instruction:
      '只写 ## 十一、病案记录的前半部分：依次写 ### 主诉与现症、### 舌脉与诊断、### 方药（逐味剂量）、### 病机分析、### 辨证依据、### 鉴别诊断（把第三节的鉴别完整收进来）。写到 ### 鉴别诊断 结束就停。',
    maxChars: 1100,
  },
  {
    sections: '十一（方义至按语）、十二',
    instruction:
      '不要写 ## 十一 标题；从 ### 方义与君臣佐使 开始，依次写 ### 逐味剂量思路、### 加减思路、### 替代方与选择理由、### 辨证复核、### 思考、### 按语；最后写 ## 十二、出处清单。',
    maxChars: 1100,
  },
]

export const PRESCRIPTION_AI_CHUNK_MAX_TOKENS = 1800

/** 并发段数：太少仍慢，太多容易撞上游限流。 */
export const PRESCRIPTION_AI_CONCURRENCY = 4

export function buildChunkSystemPrompt(chunk: PrescriptionAiChunk): string {
  return `${buildPrescriptionSystemPrompt()}

【分批模式】本次只允许写「${chunk.sections}」。请用完整篇幅把本节写透，不必为其他节节省字数；但不得写任何未指定的 ## 标题，尤其不要提前写 ## 十二、出处清单（除非本次指定包含它）。违反会出现串节。
【篇幅】本节正文不超过 ${chunk.maxChars} 字。要写足、写到本次最后一个子标题结束；宁可展开说明，也不要提前收尾。`
}

export function buildChunkUserMessage(
  chunk: PrescriptionAiChunk,
  herbText: string,
  symptomText: string,
): string {
  return `【本次只写】${chunk.sections}
${chunk.instruction}

【症状/舌脉】
${symptomText.trim() || '未提供'}

【方药】
${herbText.trim() || '未填写'}

按系统提示的同一标准写，只写本次指定的节。正文不超过 ${chunk.maxChars} 字，必须把本次最后一个子标题写完。`
}

export interface PrescriptionAiInput {
  herbText: string
  symptomText: string
  analysis: PrescriptionAnalysis
  signal?: AbortSignal
  onDelta?: (delta: string) => void
  /** 每完成一段回调一次，用于显示进度 */
  onProgress?: (done: number, total: number) => void
}

/**
 * 模型偶尔会在前面的分段里抢写「十二、出处清单」，导致它在第十节之前
 * 出现。这里只保留最后一个出处清单块，保证十二节顺序。
 */
export function normalizePrescriptionAnswer(answer: string): string {
  const lines = answer.split('\n')
  const twelveIndexes: number[] = []
  lines.forEach((line, index) => {
    if (/^## 十二、出处清单/.test(line)) twelveIndexes.push(index)
  })
  if (twelveIndexes.length <= 1) return answer.trim()

  const remove = new Set<number>()
  for (const index of twelveIndexes.slice(0, -1)) {
    let end = lines.length
    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      if (/^## /.test(lines[cursor])) {
        end = cursor
        break
      }
    }
    for (let cursor = index; cursor < end; cursor += 1) remove.add(cursor)
  }

  return lines
    .filter((_line, index) => !remove.has(index))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** 唯一联网调用：走现有 /api/chat 代理，分批并发生成复盘全文。 */
export async function analyzePrescriptionWithAi({
  herbText,
  symptomText,
  analysis,
  signal,
  onDelta,
  onProgress,
}: PrescriptionAiInput): Promise<string> {
  if (!PRESCRIPTION_AI_ENABLED) {
    throw new Error(PRESCRIPTION_AI_DISABLED_MESSAGE)
  }

  const context = buildPrescriptionContext(analysis, symptomText)
  const chunks = PRESCRIPTION_AI_CHUNKS
  const parts = new Array<string>(chunks.length).fill('')
  let cursor = 0
  let done = 0

  // 各段互不依赖（每段只写指定章节），并发执行把总耗时从「七段相加」压到「两三轮」。
  const worker = async () => {
    while (!signal?.aborted) {
      const index = cursor
      cursor += 1
      if (index >= chunks.length) return
      const chunk = chunks[index]
      try {
        const answer = await streamTutorChat({
          messages: [
            {
              role: 'user',
              content: buildChunkUserMessage(chunk, herbText, symptomText),
            },
          ],
          systemPrompt: buildChunkSystemPrompt(chunk),
          context,
          temperature: 0.3,
          maxTokens: PRESCRIPTION_AI_CHUNK_MAX_TOKENS,
          stream: false,
          signal,
          onDelta,
        })
        if (answer.trim()) parts[index] = answer.trim()
      } catch (reason: unknown) {
        if (signal?.aborted) return
        const message = reason instanceof Error ? reason.message : '请求失败'
        parts[index] = `> 本节生成失败（${chunk.sections}）：${message}`
      } finally {
        done += 1
        onProgress?.(done, chunks.length)
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(PRESCRIPTION_AI_CONCURRENCY, chunks.length) },
    () => worker(),
  )
  await Promise.all(workers)

  const filled = parts.filter((part) => part.trim().length > 0)
  if (filled.length === 0) {
    throw new Error('AI 复盘没有返回内容，请稍后重试。')
  }
  return normalizePrescriptionAnswer(filled.join('\n\n'))
}
