/**
 * 备案信息（全站页脚展示）。
 *
 * 法规要求：网站底部展示 ICP 备案号，并链接到工信部备案系统；
 * 通过公安联网备案后，还要展示公安备案号，并链接到全国互联网安全管理服务平台。
 *
 * 留空则对应那一项不渲染。号码下来以后只改这里，不用动页面。
 */

/** ICP 备案号，例如：京ICP备2026012345号-1 */
export const ICP_NUMBER = '黔ICP备2026024286号'

/** 公安联网备案号，例如：京公网安备 11010502041234号 */
export const POLICE_NUMBER = ''

/**
 * 公安备案号里的数字部分（14 位），用于生成查询链接。
 * 例如备案号「京公网安备 11010502041234号」里的 11010502041234。
 */
export const POLICE_CODE = ''

export const ICP_LINK = 'https://beian.miit.gov.cn/'

/**
 * 备案号只在这些域名上展示。
 * 个人版（qianxing-personal.cn）走境外节点、不备案，不能挂别人的备案号。
 */
export const ICP_DOMAINS = ['qianxingtcm.cn']

export function isIcpHostAllowed(hostname: string, domains: string[] = ICP_DOMAINS): boolean {
  const host = String(hostname ?? '').toLowerCase().trim()
  if (!host) return true // 服务端/测试环境无法判断，按展示处理
  if (domains.length === 0) return true
  return domains.some((domain) => {
    const value = String(domain ?? '').toLowerCase()
    return host === value || host.endsWith(`.${value}`)
  })
}

/** 公安备案查询链接：官方只认这个带 code 的地址。 */
export function policeLink(code: string): string {
  const value = String(code ?? '').replace(/\D/g, '')
  return value
    ? `https://beian.mps.gov.cn/#/query/webSearch?code=${value}`
    : 'https://beian.mps.gov.cn/'
}
