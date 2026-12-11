import { SITE_NAME } from '../lib/compliance'
import {
  ICP_DOMAINS,
  ICP_LINK,
  ICP_NUMBER as CONFIGURED_ICP,
  POLICE_CODE as CONFIGURED_POLICE_CODE,
  POLICE_NUMBER as CONFIGURED_POLICE,
  isIcpHostAllowed,
  policeLink,
} from '../config/site'

interface SiteLegalFooterProps {
  /** 覆盖配置里的 ICP 备案号，主要给测试用 */
  icpNumber?: string
  /** 覆盖配置里的公安备案号 */
  policeNumber?: string
  /** 覆盖配置里的公安备案数字码 */
  policeCode?: string
  /** 覆盖允许展示备案号的域名列表 */
  icpDomains?: string[]
}

/**
 * 全站页脚：站点名 + 备案号。
 * 号码没配置时只显示站点名，不会出现空的备案占位。
 * 备案号只在已备案域名上显示（个人版走境外节点，不挂别人的备案号）。
 */
export function SiteLegalFooter({
  icpNumber = CONFIGURED_ICP,
  policeNumber = CONFIGURED_POLICE,
  policeCode = CONFIGURED_POLICE_CODE,
  icpDomains = ICP_DOMAINS,
}: SiteLegalFooterProps) {
  const host = typeof window === 'undefined' ? '' : window.location.hostname
  const configuredIcp = String(icpNumber ?? '').trim()
  const icp = isIcpHostAllowed(host, icpDomains) ? configuredIcp : ''
  const police = String(policeNumber ?? '').trim()
  const entries = [
    icp
      ? {
          key: 'icp',
          label: icp,
          href: ICP_LINK,
          aria: '工业和信息化部政务服务平台备案查询',
        }
      : null,
    police
      ? {
          key: 'police',
          label: police,
          href: policeLink(policeCode || police),
          aria: '全国互联网安全管理服务平台备案查询',
        }
      : null,
  ].filter((entry): entry is { key: string; label: string; href: string; aria: string } =>
    Boolean(entry),
  )

  return (
    <footer className="border-t border-paper-line/60 px-4 pb-16 pt-4 text-center text-[10px] leading-relaxed text-ink-faint">
      <p>{SITE_NAME} · 仅供中医经典古籍学习与背诵</p>
      {entries.length > 0 ? (
        <p className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          {entries.map((entry) => (
            <a
              key={entry.key}
              href={entry.href}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={entry.aria}
              className="underline decoration-paper-line underline-offset-2 hover:text-ink-soft"
            >
              {entry.label}
            </a>
          ))}
        </p>
      ) : null}
    </footer>
  )
}
