/**
 * 备案期合规工具：站点名称、免责声明、问诊/开方类输入的前端拦截。
 *
 * 背景：本站在 ICP 备案中以「千星经典学习」为服务名称、以「其他（非医疗）」为服务内容，
 * 因此站内不得出现任何在线问诊、诊断、开方或用药指导的实际功能。
 * 这里的拦截服务于「合规优先」，宁可误拦，也要保证审核期内站内没有求医问药的落点。
 */

/** 备案填写的服务名称，必须与站点显示的标题一致。 */
export const SITE_NAME = '千星经典学习'

/**
 * 备案审核期开关（按构建环境自动判定，不需要改代码）：
 * - 本地开发 `pnpm dev`：可见，方便自己跟诊整理医案。
 * - 线上默认：隐藏「跟师方研习 / 处方复盘」这类带病案、辨证、剂量复核色彩的模块，
 *   页面不显示入口，直接访问对应路由会被重定向回学习页。
 * - 只有「个人版」部署项目里配置了环境变量 VITE_MEDICAL_MODULES=on 时才显示。
 *
 * 这样备案站（www/app 正式域名）永远安全，个人版（平台默认域名）可以正常用。
 */
export const REVIEW_MODE =
  !import.meta.env.DEV && import.meta.env.VITE_MEDICAL_MODULES !== 'on'

/**
 * 公开站（备案站）关闭 AI：
 * - 线上公开站（未配置 VITE_MEDICAL_MODULES=on）一律关闭，所有 AI 入口隐藏，/api 也不可用；
 * - 个人版（配置 VITE_MEDICAL_MODULES=on）与本地开发保持开启。
 */
export const AI_ENABLED = !REVIEW_MODE

/** 公开站关闭 AI 后的统一引导语：只做知识库检索、自行查阅原文/教材，不生成回答。 */
export const AI_DISABLED_NOTICE =
  '当前是公开学习网站，暂不开放 AI 问答，也不收集用户信息；后续需要的人多了再考虑开放。请先写下自己的理解，再自行查阅《伤寒论》原文、教材或权威资料对照；也可用本机知识库检索原文。'

/**
 * 服务端判断某个域名是否允许调用 AI 接口（与 functions/api/*.ts 里的逻辑保持一致）。
 * 只有个人版域名与本地调试可以调用；公开站 www.qianxingtcm.cn 等其他域名一律拒绝。
 */
export function isAiHostAllowed(hostname: string): boolean {
  const host = String(hostname ?? '').trim().toLowerCase()
  if (!host) return false
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]') return true
  return host === 'qianxing-personal.cn' || host.endsWith('.qianxing-personal.cn')
}

/** 常驻免责声明文案。 */
export const COMPLIANCE_NOTICE =
  '⚠️ 本工具仅供个人中医经典古籍学习与背诵使用，AI 生成内容仅作学术探讨，不构成任何医疗诊断及用药建议。如有身体不适，请前往正规医院就诊。'

/** 拦截后的提示语，含学术提问引导，避免把学习用户挡在门外。 */
export const MEDICAL_BLOCK_MESSAGE = `⚠️ 系统已拦截：本平台为中医经典古籍学习工具，不提供在线问诊、诊断、开方或用药指导服务。如身体不适，请及时前往正规医疗机构就诊。

如果你是在学习原文，可以换个问法，例如：
- 《伤寒论》第 12 条讲的是什么？
- 桂枝汤的方义怎么拆解？
- 太阳病提纲条的历代注解有哪些？`

export interface ComplianceCheck {
  blocked: boolean
  message: string
}

const PASS: ComplianceCheck = { blocked: false, message: '' }

/** 症状词。 */
const SYMPTOM_PATTERN =
  /(发烧|发热|高烧|低烧|头痛|头晕|嗓子疼|喉咙痛|咳嗽|流鼻涕|鼻塞|肚子疼|腹痛|腹泻|拉肚子|呕吐|恶心|失眠|便秘|心慌|胸闷|胸痛|乏力|出汗|怕冷|畏寒|感冒|皮疹|瘙痒|水肿|尿频|尿急|尿痛|便血|血压高|血压低|血糖高|抽筋|月经|阳痿|早泄|脱发|上火)/

/** 直接求药、求方：只要出现就拦截。 */
const SEEK_DRUG_PATTERN =
  /(吃什么药|吃啥药|用什么药|用啥药|开个方|开个方子|开副药|开点药|处方给我|偏方|怎么调理|吃什么好|泡什么喝|煲什么汤)/

/** 求治意图：需同时带上症状或第一人称，避免误伤「太阳病怎么治」这类学术提问。 */
const SEEK_TREAT_PATTERN =
  /(怎么治|如何治|咋治|怎么治疗|怎么办|能治好吗|能治么|救救我|看什么科|挂什么科|去医院|上医院|看医生)/

/** 明确的自我指涉。 */
const SELF_PATTERN = /(我|帮我|给我|自己|家人|孩子|老人|老婆|老公|爸|妈)/

/** 学术语境豁免词：出现这些词时，视为学习原文而非求医。 */
const STUDY_PATTERN =
  /(条文|原文|古籍|伤寒论|金匮|内经|神农本草|方义|拆解|注解|医案|第\s*\d+\s*条|方证|本草|经方|六经|辨证|纲要|释义|原文里|书中|书里)/

/**
 * 判断一条用户输入是否属于「求医问药」。
 * 命中则前端直接拦截，不发送到后端。
 */
export function checkMedicalRequest(input: string): ComplianceCheck {
  const text = (input ?? '').replace(/\s+/g, '')
  if (!text) return PASS
  if (STUDY_PATTERN.test(text)) return PASS

  if (SEEK_DRUG_PATTERN.test(text)) return { blocked: true, message: MEDICAL_BLOCK_MESSAGE }
  if (!SEEK_TREAT_PATTERN.test(text)) return PASS
  if (SYMPTOM_PATTERN.test(text) || SELF_PATTERN.test(text)) {
    return { blocked: true, message: MEDICAL_BLOCK_MESSAGE }
  }
  return PASS
}
