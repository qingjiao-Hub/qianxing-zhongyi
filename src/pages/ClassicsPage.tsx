import { Link } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { ClassicsCatalog } from '../components/ClassicsCatalog'
import { IconChevronLeft, IconSearch } from '../components/Icons'

export function ClassicsPage() {
  return (
    <AppShell showNav={false}>
      <header className="shrink-0 border-b border-paper-line/60 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <Link
            to="/books?tab=classics"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="返回书库"
          >
            <IconChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-[0.24em] text-ink-faint">CLASSICS</p>
            <h1 className="mt-0.5 font-serif text-[18px] font-semibold text-ink">医家典籍</h1>
          </div>
          <Link
            to="/classics/search"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-paper-line/80 bg-paper-light text-ink-soft"
            aria-label="典籍全文查找"
          >
            <IconSearch className="h-4 w-4" />
          </Link>
        </div>
      </header>
      <main className="flex-1 px-4 pb-8 pt-3">
        <ClassicsCatalog />
      </main>
    </AppShell>
  )
}
