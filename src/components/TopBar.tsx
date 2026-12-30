import type { ReactNode } from 'react'

/** 긴 글을 읽는 동안 화면 위에 머무는 줄 */
export function TopBar({ children }: { children: ReactNode }) {
  return (
    <div
      className="top-bar no-print sticky top-0 z-10 -mx-5 -mt-8 mb-6 flex items-center justify-between gap-2 border-b px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-2"
      style={{ borderColor: 'color-mix(in srgb, var(--control) 45%, transparent)', background: 'var(--bar)' }}
    >
      {children}
    </div>
  )
}
