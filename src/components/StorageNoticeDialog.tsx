import { Modal } from './Modal'

export function StorageNoticeDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="【你的进度存在这台手机上】"
      widthClass="sm:max-w-md"
    >
      <div className="px-5 pb-6 pt-5 text-[13px] leading-[1.85] text-ink-soft sm:px-6">
        <p>
          本站不保存任何数据。你背的每一条、每一次自评，都只存在你手机浏览器里，我们看不到，也无法帮你备份。
        </p>
        <p className="mt-4 font-medium text-ink">以下情况会让进度永久消失：</p>
        <ul className="mt-2 space-y-1 pl-1">
          <li>· 清理浏览器数据或缓存</li>
          <li>· 换手机、换浏览器、用无痕模式</li>
          <li>· 很久不打开（iPhone 可能清理不常用网站的本地存储）</li>
        </ul>
        <p className="mt-4 font-medium text-ink">建议两件事：</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 marker:text-cinnabar">
          <li>用「添加到主屏幕」打开，比在浏览器里直接访问更不容易被清理</li>
          <li>每周点一次「导出备份」，存到网盘或微信收藏</li>
        </ol>
        <button
          type="button"
          onClick={onClose}
          className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-cinnabar px-5 text-sm font-medium text-paper-light shadow-seal transition active:scale-[0.99]"
        >
          我知道了
        </button>
      </div>
    </Modal>
  )
}
