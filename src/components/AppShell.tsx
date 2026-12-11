import type { ReactNode } from 'react'
import { BottomNav } from './BottomNav'
import { SiteLegalFooter } from './SiteLegalFooter'

export function AppShell({
  children,
  showNav = true,
}: {
  children: ReactNode
  showNav?: boolean
}) {
  return (
    <div className="relative min-h-dvh bg-[#e6dccb]">
      <div
        className="pointer-events-none fixed inset-0 opacity-70"
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 10%, rgba(255,255,255,0.7), transparent 32%), radial-gradient(circle at 85% 78%, rgba(166,59,44,0.08), transparent 36%)',
        }}
      />
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[560px] flex-col border-paper-line/50 bg-paper shadow-[0_0_90px_rgba(72,54,32,0.16)] sm:border-x">
        <div
          className="flex min-h-dvh flex-1 flex-col pt-[env(safe-area-inset-top)]"
          style={showNav ? { paddingBottom: 'calc(62px + env(safe-area-inset-bottom))' } : undefined}
        >
          {children}
          <div className="mt-auto">
            <SiteLegalFooter />
          </div>
        </div>
        {showNav ? <BottomNav /> : null}
      </div>
    </div>
  )
}
