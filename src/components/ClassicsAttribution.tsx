import { cn } from '../lib/cn'

export const CLASSICS_ATTRIBUTION =
  '本模块古籍文本来源于 Tao-Shanghan-Corpus (CC BY 4.0)，属于公有领域，仅供学术参考。'

export function ClassicsAttribution({ aboveNav = false }: { aboveNav?: boolean }) {
  return (
    <p
      className={cn(
        'fixed inset-x-0 z-20 mx-auto max-w-[560px] border-t border-paper-line/70 bg-paper/95 px-4 py-2 text-center text-[9px] leading-relaxed text-ink-faint backdrop-blur-md',
        aboveNav
          ? 'bottom-[calc(62px+env(safe-area-inset-bottom))]'
          : 'bottom-0 pb-[calc(8px+env(safe-area-inset-bottom))]',
      )}
    >
      {CLASSICS_ATTRIBUTION}
    </p>
  )
}
