import { applyFontScale } from './theme'

/** 화면 위 단추로 오가는 글자 크기. 양 끝은 설정 화면의 슬라이더와 같다. */
export const FONT_STEPS = [0.85, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6]

/** 지금 크기에서 한 단계 크거나 작은 값. 더 갈 곳이 없으면 undefined */
export function nextFontScale(scale: number, direction: 1 | -1): number | undefined {
  return direction === 1
    ? FONT_STEPS.find((s) => s > scale + 0.001)
    : FONT_STEPS.filter((s) => s < scale - 0.001).pop()
}

/** 글자 크기를 바꾸면서, 화면 위쪽에서 읽던 글이 제자리에 남도록 스크롤을 맞춘다. */
export function applyFontScaleInPlace(scale: number, y: number) {
  const root = document.documentElement
  const reading = window.scrollY > 0
    ? document.elementFromPoint(window.innerWidth / 2, y)
    : null
  const before = reading?.getBoundingClientRect()
  // 브라우저가 스스로 맞추는 기능과 겹치면 두 번 움직인다
  root.style.setProperty('overflow-anchor', 'none')
  applyFontScale(scale)
  if (reading && before && before.height > 0) {
    const after = reading.getBoundingClientRect()
    const part = (y - before.top) / before.height
    window.scrollBy(0, after.top + after.height * part - y)
  }
  requestAnimationFrame(() => requestAnimationFrame(() => root.style.removeProperty('overflow-anchor')))
}
