import type { ReactNode } from 'react'

const PATHS = {
  book: <><path d="M12 7c-2-1.6-4.9-2.2-8.5-2.2v13.4c3.6 0 6.5.6 8.5 2.2 2-1.6 4.9-2.2 8.5-2.2V4.8C16.9 4.8 14 5.4 12 7z" /><path d="M12 7v13.4" /></>,
  calendar: <><rect x="3.8" y="5" width="16.4" height="15.2" rx="3.2" /><path d="M3.8 10h16.4M8.3 2.8V6.5M15.7 2.8V6.5" /></>,
  star: <path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />,
  sliders: <><path d="M3.5 7.5h8.5M17 7.5h3.5M3.5 16.5h3M11.5 16.5h9" /><circle cx="14.5" cy="7.5" r="2.5" /><circle cx="9" cy="16.5" r="2.5" /></>,
  left: <path d="M14.5 5.5L8 12l6.5 6.5" />,
  right: <path d="M9.5 5.5L16 12l-6.5 6.5" />,
  check: <path d="M5 12.5l4.7 4.7L19 7.5" />,
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />,
  morning: <path d="M2.5 18.5h19M7 18.5a5 5 0 0 1 10 0M12 9.5V4M9.5 6.3L12 3.8l2.5 2.5M4.2 11.5l1.7 1.4M19.8 11.5l-1.7 1.4" />,
  noon: <><circle cx="12" cy="12" r="4" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" /></>,
  evening: <path d="M2.5 18.5h19M7 18.5a5 5 0 0 1 10 0M12 4v5.5M9.5 7.2L12 9.7l2.5-2.5M4.2 11.5l1.7 1.4M19.8 11.5l-1.7 1.4" />,
  night: <path d="M20 14.3A8.3 8.3 0 1 1 9.7 4a6.7 6.7 0 0 0 10.3 10.3z" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof PATHS

/** 선으로 그린 아이콘. 뜻은 곁의 글이나 aria-label이 전하므로 화면 낭독기에는 숨긴다. */
export function Icon({ name, size = '1.35em', className = '' }: { name: IconName; size?: string; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`shrink-0 ${className}`} style={{ width: size, height: size }}
         fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name]}
    </svg>
  )
}
