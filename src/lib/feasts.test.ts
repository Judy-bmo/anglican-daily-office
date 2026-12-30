import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import type { Feast } from './types'

const feasts: Feast[] =
  JSON.parse(readFileSync('public/data/feasts.json', 'utf8')).feasts

const 이름 = (month: number, day: number) =>
  feasts.filter((f) => f.month === month && f.day === day).map((f) => f.name)

/**
 * 자간이 넓은 줄에서는 날짜가 「1 3 일」처럼 벌어져 나온다. 날짜로 읽히지 않으면
 * 그 줄은 앞 날짜에 딸린 항목이 되어, 축일이 엉뚱한 날에 붙고 이름 앞에 숫자가 남는다.
 * 서울교구 「성공회사목예식서」와 대조해 일곱 곳을 찾았다.
 */
describe('월별 축일 (기도서 32~38쪽)', () => {
  const 벌어졌던_날짜: Array<[number, number, string]> = [
    [1, 13, '이비비'],
    [3, 21, '토마스 크랜머'],
    [5, 24, '존 웨슬리'],
    [5, 27, '이천환'],
    [10, 10, '남득시'],
    [10, 31, '마틴 루터'],
    [12, 21, '김희준'],
  ]

  for (const [month, day, 조각] of 벌어졌던_날짜) {
    it(`${month}월 ${day}일 — ${조각}`, () => {
      expect(이름(month, day).some((n) => n.includes(조각))).toBe(true)
    })
  }

  it('이름 앞에 날짜 숫자가 남아 있지 않다', () => {
    expect(feasts.filter((f) => /^\d/.test(f.name)).map((f) => f.name)).toEqual([])
  })

  it('한 날에 둘이 있는 축일이 한 이름으로 붙어 있지 않다', () => {
    expect(이름(2, 14)).toHaveLength(2)   // 키릴과 메토디우스 · 발렌틴
    expect(이름(6, 9)).toHaveLength(2)    // 콜룸바 · 에프렘
    expect(이름(12, 31)).toHaveLength(2)  // 실베스터 · 위클리프
  })

  it('괄호가 닫히지 않은 채 잘린 이름이 없다', () => {
    const 잘린것 = feasts
      .filter((f) => (f.name.match(/\(/g)?.length ?? 0) !== (f.name.match(/\)/g)?.length ?? 0))
      .map((f) => f.name)
    expect(잘린것).toEqual([])
  })

  it('이름과 날짜가 viamedia.anglican.kr을 따른다', () => {
    expect(이름(2, 6)).toEqual(['도로테아(순교자, 311년경)'])
    expect(이름(2, 13)).toEqual([])
    expect(이름(6, 28)).toEqual(['이레네우스(리옹의 주교, 순교자, 202년경)'])
    expect(이름(12, 25)).toEqual(['성탄일'])
    // 사이트의 1592년은 오자다
    expect(이름(10, 15)).toEqual(['아빌라의 데레사(1582년)'])
  })

  it('고딕으로 찍힌 날만 주요축일이다', () => {
    const 등급 = (m: number, d: number) => feasts.filter((f) => f.month === m && f.day === d).map((f) => f.rank)
    for (const [m, d] of [[9, 14], [9, 26], [9, 29], [10, 23]]) expect(등급(m, d)).toContain('major')
    for (const [m, d] of [[1, 26], [5, 6]]) expect(등급(m, d)).not.toContain('major')
  })
})
