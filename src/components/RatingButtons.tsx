import type { ItemProgress, Rating } from '../types'
import { formatReviewPlan } from '../lib/scheduler'
import { cn } from '../lib/cn'
import { IconCheck, IconFlame, IconRotate, IconSparkle } from './Icons'

const options: Array<{
  rating: Rating
  label: string
  icon: typeof IconCheck
  className: string
  iconClass: string
}> = [
  {
    rating: 'unfamiliar',
    label: '不熟',
    icon: IconRotate,
    className: 'border-cinnabar/20 bg-[#fbf0ed] text-cinnabar-deep hover:bg-[#f8e8e4]',
    iconClass: 'text-cinnabar',
  },
  {
    rating: 'fuzzy',
    label: '模糊',
    icon: IconFlame,
    className: 'border-amber/25 bg-[#f9f2e5] text-[#7f5a20] hover:bg-[#f6eddb]',
    iconClass: 'text-amber',
  },
  {
    rating: 'familiar',
    label: '已背熟',
    icon: IconSparkle,
    className: 'border-jade/25 bg-[#edf4ef] text-jade hover:bg-[#e6efe9]',
    iconClass: 'text-jade',
  },
]

export function RatingButtons({
  previous,
  onRate,
  practice = false,
}: {
  previous?: ItemProgress
  onRate: (rating: Rating) => void
  practice?: boolean
}) {
  return (
    <div>
      <div className="mb-2.5 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">这条背得怎么样？</h2>
          <p className="mt-0.5 text-[11px] text-ink-faint">
            {practice ? '自由练习，不计入复习排期' : '如实自评，系统据此安排复习'}
          </p>
        </div>
        <span className="hidden text-[10px] text-ink-faint sm:inline">三档自评</span>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        {options.map((option) => {
          const Icon = option.icon
          const hint = practice ? '仅练习' : formatReviewPlan(previous, option.rating)
          return (
            <button
              key={option.rating}
              type="button"
              onClick={() => onRate(option.rating)}
              className={cn(
                'group flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-3 transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinnabar/35',
                option.className,
              )}
              aria-label={`${option.label}，${hint}`}
            >
              <Icon className={cn('h-[18px] w-[18px]', option.iconClass)} />
              <span className="text-[13px] font-semibold">{option.label}</span>
              <span className="text-[10px] leading-none opacity-70">{hint}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
