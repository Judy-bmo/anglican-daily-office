import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { adventSunday, describeDay, isoDate, addDays } from './churchCalendar'
import { buildIndex, parsePsalmSpec, psalmList, readingChoices, resolveLectionary, versePlace } from './lectionary'
import type { LectionaryDay, Psalm } from './types'

const days: LectionaryDay[] = JSON.parse(readFileSync('public/data/lectionary.json', 'utf8')).days
const index = buildIndex(days)

describe('시편 지정 표기 해석', () => {
  it('쉼표·절범위·대괄호·또는 표기를 나눈다', () => {
    expect(parsePsalmSpec('146, 147')).toEqual([{ number: 146 }, { number: 147 }])
    expect(parsePsalmSpec('119:105-112')).toEqual([{ number: 119, verses: '105-112' }])
    expect(parsePsalmSpec('50[59, 60]')).toEqual([
      { number: 50 }, { number: 59, optional: true }, { number: 60, optional: true },
    ])
    expect(parsePsalmSpec('113, 114, 또는 118')).toEqual([
      { number: 113 }, { number: 114 }, { number: 118, alternative: true },
    ])
    expect(parsePsalmSpec(null)).toEqual([])
  })
})

describe('성무일과 성서정과 매칭', () => {
  const walk = (startYear: number) => {
    const out: Array<{ date: string; name: string; hit: ReturnType<typeof resolveLectionary> }> = []
    let d = adventSunday(startYear)
    const end = adventSunday(startYear + 1)
    while (d < end) {
      const info = describeDay(d)
      out.push({ date: isoDate(d), name: info.name, hit: resolveLectionary(info, index) })
      d = addDays(d, 1)
    }
    return out
  }

  it('한 교회력 연도의 모든 날에 정과가 매칭된다 (2025/2026)', () => {
    const rows = walk(2025)
    const misses = rows.filter((r) => !r.hit)
    if (misses.length) console.log('매칭 실패:', misses.map((m) => `${m.date} ${m.name}`).join('\n'))
    expect(misses).toHaveLength(0)
    expect(rows.length).toBeGreaterThan(360)
  })

  it('여러 해에 걸쳐도 빠짐이 없다 (2004~2044)', () => {
    const misses: string[] = []
    for (let y = 2004; y <= 2044; y++) {
      for (const r of walk(y)) if (!r.hit) misses.push(`${r.date} ${r.name}`)
    }
    if (misses.length) console.log(`매칭 실패 ${misses.length}건:\n` + misses.slice(0, 30).join('\n'))
    expect(misses).toHaveLength(0)
  })

  it('모든 날에 아침·저녁 시편이 지정된다', () => {
    const bad = walk(2025).filter((r) => !r.hit!.morningPsalms.length || !r.hit!.eveningPsalms.length)
    if (bad.length) console.log('시편 없음:', bad.map((b) => `${b.date} ${b.name} → ${b.hit!.day.label}`).slice(0, 20))
    expect(bad).toHaveLength(0)
  })

  it('평일에는 1해·2해 중 그 해의 독서가 붙는다', () => {
    const weekdays = walk(2025).filter((r) => !r.date.endsWith('X') && r.hit!.day.kind === 'weekday')
    for (const r of weekdays.slice(0, 40)) {
      expect(r.hit!.readings.gospel, `${r.date} ${r.hit!.day.label}`).toBeTruthy()
    }
    // 2025/2026 교회력은 2해
    expect(describeDay('2026-01-20').weekdayCycle).toBe(2)
    expect(resolveLectionary(describeDay('2026-01-20'), index)!.year).toBe('2')
  })

  it('12월 17일 ~ 1월 12일은 요일이 아니라 날짜로 지정된다 (기도서 484쪽)', () => {
    const dec18 = resolveLectionary(describeDay('2025-12-18'), index)!
    expect(dec18.matchedBy).toBe('date')
    expect(dec18.day.label).toBe('12월 18일')
    const jan9 = resolveLectionary(describeDay('2026-01-09'), index)!
    expect(jan9.matchedBy).toBe('date')
    expect(jan9.day.label).toBe('1월 9일')
    // 창 밖은 절기·요일 규칙
    expect(resolveLectionary(describeDay('2025-12-16'), index)!.matchedBy).toBe('season')
  })

  it('특별한 날은 고유 정과를 쓴다', () => {
    expect(resolveLectionary(describeDay('2026-02-18'), index)!.day.label).toBe('재의 수요일')
    expect(resolveLectionary(describeDay('2026-05-24'), index)!.day.label).toBe('성령강림주일')
    expect(resolveLectionary(describeDay('2026-05-14'), index)!.day.label).toBe('승천일')
    expect(resolveLectionary(describeDay('2025-12-25'), index)!.day.label).toBe('성탄일')
  })

  it('부활주일·고난주일은 아침/저녁 독서가 따로 지정된다', () => {
    const easter = resolveLectionary(describeDay('2026-04-05'), index)!
    expect(easter.day.label).toBe('부활주일')
    expect(easter.offices?.morning).toBeTruthy()
    expect(easter.offices?.evening).toBeTruthy()
  })

  it('전일(前日) 정과를 저녁기도용으로 찾아 준다', () => {
    expect(resolveLectionary(describeDay('2025-12-24'), index)!.eve?.label).toBe('성탄전일')
    expect(resolveLectionary(describeDay('2026-01-05'), index)!.eve?.label).toBe('공현일 전일')
    expect(resolveLectionary(describeDay('2026-05-23'), index)!.eve?.label).toBe('강림 전일')
  })

  it('전일 저녁에는 전일 정과의 시편을 쓴다', () => {
    const r = resolveLectionary(describeDay('2025-12-24'), index)!
    expect(r.eveningPsalms).toEqual(parsePsalmSpec(r.eve!.psalms!.morning))
    expect(r.eveningPsalms).not.toEqual(r.morningPsalms)
  })

  it('날짜 지정 구간의 주일에도 제 항목이 있으면 그것을 쓴다', () => {
    const label = (iso: string) => resolveLectionary(describeDay(iso), index)!.day.label
    expect(label('2026-12-27')).toContain('성탄 1주일')
    expect(label('2027-01-03')).toContain('성탄 2주일')
    expect(label('2027-01-10')).toContain('연중 1주일')
    expect(label('2028-01-02')).toContain('성탄 2주일')
    expect(label('2030-01-06')).toBe('공현일')
  })

  it('괄호로 묶인 절은 생략할 수 있는 절로 가려낸다', () => {
    const [spec] = parsePsalmSpec('109:1-5(6-20)21-31')
    expect(spec).toMatchObject({ number: 109, verses: '1-5(6-20)21-31' })
    const at = (n: string) => versePlace(n, spec.verses)
    expect([at('5'), at('6'), at('20'), at('21'), at('32')]).toEqual(['in', 'optional', 'optional', 'in', 'out'])
    expect(versePlace('16', '1-8, 15-17')).toBe('in')
    expect(versePlace('9', '1-8, 15-17')).toBe('out')
  })

  it('실린 시편은 모두 읽히고 적힌 절이 실제로 있다', () => {
    const psalms: Psalm[] = JSON.parse(readFileSync('public/data/psalter.json', 'utf8')).psalms
    const bad: string[] = []
    for (const d of days) {
      const raws = [d.psalms?.morning, d.psalms?.evening, d.offices?.morning?.psalms, d.offices?.evening?.psalms]
      for (const raw of raws) {
        if (!raw) continue
        const specs = parsePsalmSpec(raw)
        // 적힌 숫자가 하나도 빠지지 않고 차례대로 읽혔는가
        const read = specs.flatMap((s) => [String(s.number), ...(s.verses?.match(/\d+/g) ?? [])])
        if (read.join() !== (raw.match(/\d+/g) ?? []).join()) bad.push(raw)
        for (const s of specs) {
          const p = psalms.find((x) => x.number === s.number)
          if (!p) { bad.push(raw); continue }
          const last = Math.max(...p.verses.map((v) => Number(v.n?.split(',').at(-1)) || 0))
          for (const n of s.verses?.match(/\d+/g) ?? []) if (Number(n) > last) bad.push(`${raw} (${s.number}편은 ${last}절)`)
        }
      }
    }
    expect([...new Set(bad)]).toEqual([])
  })

  /** '갈래 장절 (또는 …)' 꼴로 적은 그날의 독서 */
  const read = (iso: string, evening = false) =>
    readingChoices(resolveLectionary(describeDay(iso), index), evening)
      .map((c) => `${c.slot} ${c.reference}${c.alternates ? ` (또는 ${c.alternates.join(', ')})` : ''}`)

  it('대체 독서는 갈음하는 독서 곁에, 그 해의 것만 보인다', () => {
    expect(read('2025-12-23')[2]).toBe('복음 루가 1:67-79 (또는 마태 1:1-17)')   // 2해
    expect(read('2026-12-23')[2]).toBe('복음 루가 1:57-66')                      // 1해
    expect(read('2027-12-31')).toEqual(['구약 열왕상 3:5-14', '서신 야고 4:13-17 (또는 야고 5:7-11)', '복음 요한 5:1-15'])
    expect(read('2026-01-10', true)).toEqual(['구약 이사 61:1-9', '서신 갈라 3:23-29 (또는 갈라 4:4-7)'])
  })

  it('성주간과 부활주일은 아침과 저녁의 독서가 다르다', () => {
    expect(read('2027-03-21')).toEqual(['구약 즈가 9:9-12', '서신 1디모 6:12-16'])
    expect(read('2027-03-21', true)).toEqual(['구약 즈가 12:9-11, 13:1, 7-9', '복음 마태 21:12-17'])
    expect(read('2026-03-29', true)[1]).toBe('복음 루가 19:41-48')               // 2해
    expect(read('2027-03-26')).toEqual(
      ['구약 지혜 1:16-2:1, 12-22 (또는 창세 22:1-14)', '서신 1베드 1:10-20', '복음 요한 13:36-38'])
    expect(read('2027-03-26', true)[2]).toBe('복음 요한 19:38-42')
    expect(read('2027-03-27')).toEqual(['구약 욥기 19:21-27상', '서신 히브 4:1-16'])
    expect(read('2027-03-27', true)).toEqual(['구약 욥기 19:21-27상', '서신 로마 8:1-11'])
    expect(read('2027-03-28')).toEqual(['구약 출애 12:1-14', '복음 요한 1:1-18'])
    expect(read('2027-03-28', true)).toEqual(['구약 이사 51:9-11', '복음 루가 24:13-35 (또는 요한 20:19-23)'])
    expect(psalmList(resolveLectionary(describeDay('2027-03-28'), index)!.eveningPsalms)).toBe('113, 114 또는 118')
  })
})
