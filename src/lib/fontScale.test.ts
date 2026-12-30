import { describe, expect, it } from 'vitest'
import { FONT_STEPS, nextFontScale } from './fontScale'

describe('화면 위 글자 크기 단추', () => {
  it('한 단계씩 커지고 작아진다', () => {
    expect(nextFontScale(1, 1)).toBe(1.1)
    expect(nextFontScale(1, -1)).toBe(0.9)
  })
  it('슬라이더로 고른 사이 값에서도 가까운 단계로 간다', () => {
    expect(nextFontScale(1.15, 1)).toBe(1.2)
    expect(nextFontScale(1.15, -1)).toBe(1.1)
  })
  it('양 끝에서는 멈춘다', () => {
    expect(nextFontScale(FONT_STEPS.at(-1)!, 1)).toBeUndefined()
    expect(nextFontScale(FONT_STEPS[0], -1)).toBeUndefined()
  })
})
