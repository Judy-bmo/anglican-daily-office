import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { usesFeastCanticles } from './canticles'
import { collectChoices } from './collects'
import { observe } from './observance'
import { addDays, describeDay, isoDate, utc } from './churchCalendar'

const read = (f: string) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'))
const data = {
  collects: read('collects').collects,
  calendar: read('feasts'),
  feastCollects: read('feast-collects'),
}
const on = (iso: string) => observe(data.calendar, iso)
const labels = (iso: string) => collectChoices(data, on(iso)).map((c) => c.label)
const first = (iso: string) => labels(iso)[0]

describe('송가의 「대축일, 주의 축일」 항목을 쓰는 날 (181쪽)', () => {
  const cases: Array<[string, boolean]> = [
    ['2026-05-14', true],    // 승천일
    ['2026-06-04', true],    // 그리스도의 성체일
    ['2027-03-25', false],   // 성목요일에 밀린 성모수태고지
    ['2027-04-05', true],    // 옮겨 지키는 성모수태고지
    ['2026-12-06', false],   // 대림 2주일에 밀린 성 니콜라
    ['2026-12-07', false],
    ['2026-01-26', false],   // 디모테오와 디도는 주요축일이 아니다
    ['2026-09-29', true],
    ['2026-10-28', false],   // 사도의 축일에는 그 요일의 송가를 쓴다
    ['2026-08-06', true],    // 주의 변모
  ]
  it.each(cases)('%s → %s', (iso, expected) => {
    expect(usesFeastCanticles(on(iso))).toBe(expected)
  })
})

it('성탄일에는 낮·밤·새벽 본기도를 고를 수 있다', () => {
  expect(collectChoices(data, on('2026-12-25')).map((c) => c.title))
    .toEqual(['성탄 낮', '성탄 밤', '성탄 새벽'])
})

describe('축일 본기도 (기도서 85~102쪽)', () => {
  it('날짜가 정해진 마흔다섯 기도, 해마다 바뀌는 스물한 기도, 성인 공통 여섯 갈래가 실려 있고 끝까지 맺어진다', () => {
    const { feasts, commons } = data.feastCollects
    expect(feasts.filter((f: { month?: number }) => f.month)).toHaveLength(45)
    expect(feasts).toHaveLength(66)
    expect(commons).toHaveLength(6)
    for (const c of [...feasts, ...commons]) {
      expect(c.text.endsWith('아멘'), c.name).toBe(true)
      expect(c.name).not.toMatch(/[홍백자]색|사이의/)
    }
  })

  it('실린 날은 모두 월별 축일표에 있는 날이다', () => {
    for (const c of data.feastCollects.feasts) {
      expect(c.month
        ? data.calendar.feasts.some((f: typeof c) => f.month === c.month && f.day === c.day)
        : data.calendar.movable.some((f: typeof c) => f.name === c.name), c.name).toBe(true)
    }
  })

  it('평일의 축일에는 축일 본기도가 먼저 오고 그 주간의 기도도 남는다', () => {
    const got = labels('2026-10-28')
    expect(got[0]).toBe('축일 · 사도 성 시몬과 유다')
    expect(got[1]).toMatch(/^연중 30주일 · 주간/)
  })

  it('연중 주일에는 그보다 앞서는 축일만 먼저 온다 (28쪽)', () => {
    expect(first('2025-06-29')).toMatch(/^연중/)            // 이튿날로 옮긴다
    expect(first('2025-06-30')).toBe('축일 · 사도 성 베드로와 바울로')
    expect(first('2027-10-31')).toMatch(/^연중/)
    expect(first('2026-10-18')).toMatch(/^연중/)            // 성 루가
    expect(first('2026-10-19')).toBe('축일 · 성 루가')
    expect(first('2025-02-02')).toBe('축일 · 주의 봉헌')
    expect(first('2026-11-01')).toBe('축일 · 모든 성인의 날')
  })

  it('절기 주일과 겹친 주요축일은 월요일로 옮긴다 (29쪽)', () => {
    expect(first('2025-11-30')).toMatch(/^대림 1주일/)
    expect(first('2025-12-01')).toBe('축일 · 사도 성 안드레아')
    expect(collectChoices(data, on('2025-12-01'))[0].note).toBe('11월 30일에서 옮겨 지킵니다.')
  })

  it('성주간·부활주간과 겹친 주요축일은 그 주간 뒤로 옮긴다 (29쪽)', () => {
    // 2027년 부활주일은 3월 28일 — 성모수태고지가 성목요일이다
    expect(first('2027-03-25')).toMatch(/^성목요일/)
    expect(first('2027-04-05')).toBe('축일 · 성모수태고지')
    // 2008년에는 성 요셉과 성모수태고지가 함께 밀린다
    expect(first('2008-03-31')).toBe('축일 · 성모수태고지')
    expect(first('2008-04-01')).toBe('축일 · 성 요셉')
  })

  it('제 본기도가 없는 성인의 날에는 성인 공통을 고를 수 있다 (85쪽)', () => {
    const got = labels('2026-01-21')                        // 아그네스(순교자)
    expect(got[0]).toMatch(/^연중 2주일/)
    expect(got[1]).toBe('성인 공통 · 순교자')
    expect(got).toHaveLength(7)
    const agnes = collectChoices(data, on('2026-01-21'))[1]
    expect(agnes.note).toContain('아그네스')
    expect(agnes.text).toContain('( )')
  })

  it('기념일과 기도일에는 성인 공통을 내놓지 않는다 (30쪽)', () => {
    expect(labels('2026-07-06').some((l) => l.startsWith('성인'))).toBe(false)   // 토마스 모어
    expect(labels('2026-02-11').some((l) => l.startsWith('성인'))).toBe(false)   // 병자를 위한 기도일
  })

  it('2024~2035년에 주요축일마다 첫자리에 오는 날이 하루 있다', () => {
    const 연중주일에_비켜나는_날 = (iso: string) => describeDay(iso).isSunday
    for (let y = 2024; y <= 2035; y++) {
      const seen = new Set<string>()
      for (let d = utc(y, 1, 1); d <= utc(y, 12, 31); d = addDays(d, 1)) {
        const l = first(isoDate(d))
        expect(l, isoDate(d)).toBeTruthy()
        if (l.startsWith('축일')) seen.add(l.slice(5))
      }
      for (const c of data.feastCollects.feasts) {
        const major = data.calendar.feasts.some((f: { month: number; day: number; rank: string }) =>
          f.month === c.month && f.day === c.day && f.rank === 'major')
        if (major && !c.secondary && !연중주일에_비켜나는_날(isoDate(utc(y, c.month, c.day)))) {
          expect(seen.has(c.name), `${y} ${c.name}`).toBe(true)
        }
      }
    }
  })

  it('노동자의 날과 광복절은 그날 축일 뒤에 고를 수 있다', () => {
    expect(labels('2026-05-01')[0]).toBe('축일 · 사도 성 필립보와 성 야고보')
    expect(labels('2026-05-01')).toContain('축일 · 노동자의 날')
    expect(labels('2026-08-15')[0]).toBe('축일 · 성모안식')
    expect(labels('2026-08-15')).toContain('축일 · 광복절')
    expect(labels('2027-03-01').some((l) => l.startsWith('축일 · 삼일절'))).toBe(true)
  })
})
