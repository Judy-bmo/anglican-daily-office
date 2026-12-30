import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { collectChoices } from './collects'
import { resolveDaily } from './daily'
import { buildIndex, psalmList, readingChoices } from './lectionary'

const read = (f: string) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'))
const data = {
  calendar: read('feasts'), lectionary: buildIndex(read('lectionary').days),
  collects: read('collects').collects, feastCollects: read('feast-collects'),
}
const on = (iso: string) => resolveDaily(data, iso)
const official = (iso: string) => on(iso).official?.name.replace(/\(.*$/, '')
const evening = (iso: string) => readingChoices(on(iso).lectionary, true).map((c) => c.reference)
const morning = (iso: string) => readingChoices(on(iso).lectionary, false).map((c) => c.reference)

describe('축일 옮기기', () => {
  it.each([
    ['2026-12-28', '사도 성 요한'], ['2026-12-29', '죄 없는 아기들의 순교'],
    ['2027-04-05', '성모수태고지'], ['2027-07-26', '사도 성 장 야고보'],
    ['2027-12-27', '성 스테파노'], ['2027-12-28', '사도 성 요한'], ['2027-12-29', '죄 없는 아기들의 순교'],
  ])('%s에 %s', (iso, name) => {
    expect(official(iso)).toBe(name)
  })

  it('옮겨 간 날에는 축일이 남아 있되 그날을 차지하지 않는다', () => {
    const d = on('2027-03-25')
    expect(d.official).toBeFalsy()
    expect(d.feasts.find((f) => f.name.startsWith('성모수태고지'))).toMatchObject({ status: 'moved_out', other: '2027-04-05' })
    expect(on('2027-04-05').feasts[0]).toMatchObject({ status: 'moved_in', other: '2027-03-25' })
  })

  it('독서와 전례색이 옮긴 날로 함께 간다', () => {
    expect(on('2027-04-05').lectionary?.day.label).toMatch(/^3월 25일/)
    expect(on('2027-04-05').day.color).toBe('white')
    expect(on('2027-07-26').day.color).toBe('red')
    expect(on('2027-07-25').day.color).toBe('green')
  })

  it('설날과 추석은 음력으로 정한다', () => {
    for (const [iso, name] of [['2027-02-07', '설날'], ['2028-01-27', '설날'], ['2027-09-15', '추석 명절'], ['2028-10-03', '추석 명절']]) {
      expect(on(iso).feasts.map((f) => f.name), iso).toContain(name)
    }
  })
})

describe('축일의 독서', () => {
  it('주요축일에는 축일 정과를 읽는다', () => {
    expect(on('2027-06-24').lectionary?.day.label).toBe('6월 24일 성 세례 요한 탄생')
    expect(evening('2027-06-24')).toEqual(['말라 3:19-24', '마태 11:2-19'])
    expect(on('2026-10-23').lectionary?.day.label).toBe('10월 23일 예루살렘의 성 야고보')
  })

  it('큰 축일 전날 저녁에는 전일 정과와 이튿날의 본기도를 쓴다', () => {
    const d = on('2027-06-23')
    expect(d.lectionary?.eve?.label).toBe('성 세례요한 탄생 전야')
    expect(collectChoices(data, d, d.eveOf)[0].label).toMatch(/^내일 · /)
    expect(collectChoices(data, d)[0].label).not.toMatch(/^내일/)
  })

  it('주의 세례주일 다음 날부터는 날짜가 아니라 연중 1주간의 정과를 읽는다', () => {
    expect(on('2027-01-09').lectionary?.matchedBy).toBe('date')
    expect(on('2027-01-11').lectionary?.day.label).toMatch(/^연중 1주일/)
    expect(morning('2027-01-11')[0]).toBe('이사 40:12-23')
  })

  it('생략할 수 있는 시편은 대괄호로 적는다', () => {
    expect(psalmList(on('2025-01-29').lectionary!.eveningPsalms)).toBe('49, [53]')
    expect(psalmList(on('2025-03-13').lectionary!.eveningPsalms)).toBe('[59, 60] 또는 19, 46')
  })
})

it('성탄 앞 8일과 성탄주간의 평일에는 본기도 둘 가운데 고른다', () => {
  const titles = (iso: string) => collectChoices(data, on(iso)).slice(0, 2).map((c) => c.title)
  expect(titles('2026-12-18')).toEqual(['대림 3주일 · 주간', '대림 4주일 · 주간'])
  expect(titles('2026-12-23')).toEqual(['대림 4주일 · 주간', '대림 3주일 · 주간'])
  expect(titles('2028-12-30')).toEqual(['성탄 1주일 · 주간', '성탄 2주일'])
  expect(titles('2027-01-04')).toEqual(['성탄 2주일', '성탄 1주일 · 주간'])
})
