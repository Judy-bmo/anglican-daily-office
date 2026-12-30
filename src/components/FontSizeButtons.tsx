import { useRef } from 'react'
import { applyFontScaleInPlace, nextFontScale } from '../lib/fontScale'

export interface FontSizeProps {
  fontScale: number
  onFontScale: (scale: number) => void
}

/** 설정 화면까지 가지 않고 읽던 자리에서 글자 크기를 바꾼다. 값은 설정과 같이 쓴다. */
export function FontSizeButtons({ fontScale, onFontScale }: FontSizeProps) {
  const box = useRef<HTMLDivElement>(null)
  const change = (scale: number) => {
    applyFontScaleInPlace(scale, (box.current?.getBoundingClientRect().bottom ?? 0) + 24)
    onFontScale(scale)
  }
  const button = (direction: 1 | -1) => {
    const next = nextFontScale(fontScale, direction)
    return (
      <button
        type="button"
        className="min-h-[42px] min-w-[48px] disabled:opacity-35"
        style={{ fontSize: direction === 1 ? '20px' : '15px' }}
        aria-label={direction === 1 ? '글자 크게' : '글자 작게'}
        disabled={next === undefined}
        onClick={() => next !== undefined && change(next)}
      >
        가<span aria-hidden className="ml-0.5 text-[17px]">{direction === 1 ? '+' : '−'}</span>
      </button>
    )
  }
  return (
    <div ref={box} role="group" aria-label="글자 크기" className="no-print flex shrink-0 items-center rounded-full border"
         style={{ color: 'var(--ink)', borderColor: 'var(--control)', background: 'var(--paper-raised)' }}>
      {button(-1)}
      <span aria-hidden className="h-6 w-px" style={{ background: 'var(--control)' }} />
      {button(1)}
      <span className="sr-only" aria-live="polite">글자 크기 {Math.round(fontScale * 100)}%</span>
    </div>
  )
}
