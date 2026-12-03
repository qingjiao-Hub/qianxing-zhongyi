import { Link, useLocation } from 'react-router-dom'
import { useStudy } from '../context/StudyContext'
import { useBooks } from '../context/BooksContext'
import { getDueCount } from '../lib/scheduler'
import { cn } from '../lib/cn'
import { IconBook, IconBooks, IconStudy } from './Icons'

export function BottomNav() {
  const location = useLocation()
  const { progress } = useStudy()
  const { currentBook } = useBooks()
  const itemIds = currentBook.clauses.map((item) => item.id)
  const dueCount = getDueCount(new Date(), progress, itemIds)
  const isReciteArea = ['/', '/recite', '/library', '/stats'].includes(location.pathname)

  const items = [
    {
      to: '/books',
      label: '书库',
      icon: IconBooks,
      active: location.pathname === '/books' || location.pathname.startsWith('/classics'),
    },
    {
      to: '/',
      label: '背诵',
      icon: IconBook,
      active: isReciteArea,
      badge: dueCount,
    },
    {
      to: '/study',
      label: '学习',
      icon: IconStudy,
      active:
        location.pathname === '/study' ||
        location.pathname === '/settings' ||
        location.pathname === '/read',
    },
  ]

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[560px] border-t border-paper-line/70 bg-paper-light/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
      aria-label="主导航"
    >
      <div className="flex items-stretch px-2">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.label}
              to={item.to}
              className={cn(
                'relative flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] tracking-wide transition-colors',
                item.active ? 'text-cinnabar' : 'text-ink-faint hover:text-ink-soft',
              )}
              aria-current={item.active ? 'page' : undefined}
            >
              {item.active ? (
                <span className="absolute top-0 h-[2px] w-7 rounded-full bg-cinnabar" />
              ) : null}
              <span className="relative">
                <Icon className="h-[21px] w-[21px]" />
                {item.badge && item.badge > 0 ? (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-cinnabar px-1 text-[9px] font-semibold leading-none text-paper-light">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                ) : null}
              </span>
              <span className={item.active ? 'font-medium' : ''}>{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
