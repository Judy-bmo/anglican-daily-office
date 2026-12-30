import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { addDays, describeDay, isoDate, parseIso } from './churchCalendar'
import { composeEucharist, properFor, takesPreface } from './eucharist'
import type { EucharistDoc, Feast } from './types'

const read = (f: string) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'))
const doc: EucharistDoc = read('eucharist')
const feasts: Feast[] = read('feasts').feasts
const on = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number)
  return properFor(describeDay(iso), feasts.filter((f) => f.month === m && f.day === d))
}

describe('감사성찬례 1형식 (기도서 247~260쪽)', () => {
  it('네 양식과 스물네 가지 특정문이 빠짐없이 실려 있다', () => {
    expect(doc.prayers.map((p) => p.n)).toEqual([1, 2, 3, 4])
    expect(doc.sections.map((s) => s.n)).toEqual([16, 17, 18, 19])
    expect(doc.propers).toHaveLength(24)
    for (const p of doc.propers) {
      for (const x of [...p.prefaces.items, ...p.postCommunions.items]) {
        expect(x.text.length, p.name).toBeGreaterThan(20)
      }
    }
    expect(doc.propers.find((p) => p.name === '연중주일')!.postCommunions.items).toHaveLength(10)
  })

  it('절기와 축일에 맞는 특정문을 고른다', () => {
    const cases: Array<[string, string | null]> = [
      ['2026-12-24', '대림 1주부터 성탄일 전까지'],
      ['2026-12-25', '성탄일부터 공현일 전까지'],
      ['2026-12-30', '성탄일부터 공현일 전까지'],
      ['2027-01-05', '성탄일부터 공현일 전까지'],
      ['2027-01-06', '공현일부터 주의 세례까지'],
      ['2027-01-10', '공현일부터 주의 세례까지'],
      ['2027-01-11', '연중주일'],
      ['2026-02-18', '재의 수요일부터 사순 3주까지'],
      ['2026-03-14', '재의 수요일부터 사순 3주까지'],
      ['2026-03-15', '사순 4주부터 성주간 수요일까지'],
      ['2026-04-01', '사순 4주부터 성주간 수요일까지'],
      ['2026-04-02', '성체제정일'],
      ['2026-04-03', null],
      ['2026-04-05', '부활일부터 승천일 전까지'],
      ['2026-05-13', '부활일부터 승천일 전까지'],
      ['2026-05-14', '승천일부터 승천 후 주일까지'],   // 성 마티아보다 승천일이 앞선다
      ['2026-05-17', '승천일부터 승천 후 주일까지'],
      ['2026-05-18', '승천후주일 다음부터 성령강림주일까지'],
      ['2026-05-24', '승천후주일 다음부터 성령강림주일까지'],
      ['2026-05-31', '삼위일체주일'],
      ['2026-06-04', '그리스도의 성체일/성체성사'],
      ['2026-03-25', '성탄일부터 공현일 전까지'],      // 성모 수태고지 (292쪽)
      ['2026-08-15', '성모 마리아 축일'],
      ['2026-08-24', '사도, 복음사가 축일 및 서품식'],
      ['2026-10-18', '연중주일'],                       // 성 루가지만 주일
      ['2026-12-26', '성인축일'],
      ['2026-11-01', '모든 성인의 날'],
      ['2026-11-02', '별세성찬례'],
      ['2026-08-06', '연중주일'],                       // 주의 변모
    ]
    for (const [iso, name] of cases) expect(on(iso), iso).toBe(name)
  })

  it('고른 이름은 모두 책에 있는 특정문이고, 없는 날은 성 금·토요일뿐이다', () => {
    const names = new Set(doc.propers.map((p) => p.name))
    for (let d = parseIso('2026-01-01'); isoDate(d) < '2029-01-01'; d = addDays(d, 1)) {
      const name = on(isoDate(d))
      if (name === null) expect(describeDay(isoDate(d)).name).toMatch(/^성 (금|토)요일/)
      else expect(names.has(name), `${isoDate(d)} ${name}`).toBe(true)
    }
  })

  it('특송은 1~3양식에만 끼우고, 영성체 후 기도는 고른 것으로 바뀐다', () => {
    const proper = doc.propers[0]
    const texts = (prayer: number, postCommunion: number) =>
      composeEucharist(doc, { prayer, proper: 0, preface: 0, postCommunion }).map((b) => b.text)
    expect([0, 1, 2, 3].map((i) => takesPreface(doc, i))).toEqual([true, true, true, false])
    expect(texts(0, 0)).toContain(proper.prefaces.items[0].text)
    expect(texts(3, 0)).not.toContain(proper.prefaces.items[0].text)
    expect(texts(0, 0).at(-1)).toBe(proper.postCommunions.items[0].text)
    expect(texts(0, -1).at(-1)).toMatch(/^전능하신 하느님, 주께서는 그리스도의 성체와 보혈을.*아멘$/)
  })
})
