import type { ReactNode } from 'react'

/** 긴 글을 읽는 동안 화면 위에 머무는 줄 */
export function TopBar({ children }: { children: ReactNode }) {
  return (
    <div
      className="no-print sticky top-0 z-10 -mx-5 -mt-8 mb-6 flex items-center justify-between border-b px-5 pt-[env(safe-area-inset-top)] backdrop-blur"
      style={{ borderColor: 'var(--rule)', background: 'color-mix(in srgb, var(--paper) 94%, transparent)' }}
    >
      {children}
    </div>
  )
}
