import type { CorpusClause } from '../types'
import type { TutorPerspective } from '../config/aiPrompt'

export function buildMockTutorAnswer({
  question,
  perspective,
  bookTitle,
  clause,
}: {
  question: string
  perspective: TutorPerspective
  bookTitle: string
  clause?: CorpusClause
}): string {
  const source = clause
    ? `《${bookTitle}》第 ${clause.number} 条：“${clause.original}”`
    : `《${bookTitle}》原文（当前条目尚未定位，先以经典辨证框架作答）`

  const perspectiveLines =
    perspective === 'huangyuanyu'
      ? [
          '- 黄元御视角：以《四圣心源》的“一气周流”为纲，重点看中气枢轴与左升右降。中焦一虚，升降失序，木火不升、金水不降，症状虽多，仍要回到全局。',
          '- 柯琴视角：多从六经气化与方证对应入手，强调表里、寒热、虚实之间的层次，不把单一体征当作全部病机。',
        ]
      : perspective === 'modern'
        ? [
            '- 柯琴视角：先辨六经层次与方证对应，再把“气机”翻译为可观察的生理过程。',
            '- 黄元御视角：以中气为轴解释升降。现代医学可类比为神经—内分泌—循环—消化多个系统之间的耦合调节，但不能用单一指标替代整体辨证。',
          ]
        : [
            '- 柯琴：多从六经气化、方证对应处着眼，重视表里层次与证候演变。',
            '- 黄元御：多以中气枢轴、左升右降解释病机，强调一气周流不能只看局部症状。',
          ]

  const analogy =
    perspective === 'huangyuanyu'
      ? '把人体想成一座水车：中气是轴，肝木左升如轮上行，肺金右降如水下行。轴一松，轮转就滞；只修轮子不修轴，问题会反复出现。'
      : perspective === 'modern'
        ? '把人体想成一套闭环控制系统：传感、信号、执行与反馈互相牵制。局部指标异常，常常只是整个回路失衡后露出的一个端点。'
        : '把人体想成四季轮转：春生、夏长、秋收、冬藏。某一季的停滞，往往不是孤立的季节问题，而是整条气化链条的节律出了偏差。'

  return `### 【经典本源】
${source}

- **当前问题**：${question}
- **辨证抓手**：先定表里、寒热、虚实，再看气机升降与中焦枢轴，避免只盯住一个症状。

### 【名家争鸣】
${perspectiveLines.join('\n')}

### 【象数借喻】
※ *此为辅助理解的推演，非绝对标准答案*：${analogy}`
}
