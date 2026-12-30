/**
 * 그날 지키는 날을 정한다 — 축일을 옮기고, 겹치면 앞뒤를 가리고, 전례색을 고른다.
 *
 * 바탕은 기도서 26~31쪽 「교회력」이고, 등급의 앞뒤(order)와 색은 viamedia.anglican.kr의
 * 축일 자료를 따른다(tools/sync_feasts.py). 수가 작을수록 앞선다.
 *
 *   0 설·추석   1 대축일, 재의 수요일, 성삼일   1.5 주일보다 앞서는 주요축일
 *   2 절기 주일   3·4 주의 축일   5 연중 주일   6 사도와 복음사가   7 축일   8 평일   9 기념일
 *
 * 본기도, 시편과 독서, 송가, 전례색이 모두 여기서 정한 하나를 보고 움직인다.
 */
import type { Feast, FeastCalendar } from './types'
import {
  COLOR_NAMES, addDays, dayOfWeek, describeDay, easterSunday, isoDate, parseIso, utc, type ChurchDay,
} from './churchCalendar'

export type FeastStatus =
  | 'kept'          // 그날 지킨다
  | 'moved_in'      // 다른 날에서 옮겨 왔다
  | 'moved_out'     // 다른 날로 옮겨 갔다
  | 'commemorated'  // 앞서는 날에 밀려 기억만 한다
  | 'omitted'       // 성주간·부활주간이라 생략한다

export interface DayFeast extends Feast {
  status: FeastStatus
  /** moved_in이면 본디 날짜, moved_out이면 옮긴 날짜 */
  other?: string
}

export interface Observance {
  /** 전례색까지 그날 지키는 날에 맞춘 교회력 정보 */
  day: ChurchDay
  /** 그날의 축일들. 지키는 것이 앞에 온다 */
  feasts: DayFeast[]
  /** 그날을 차지한 축일. 주일이나 평일을 그대로 지키면 null */
  official: DayFeast | null
}

const WEEKDAY = 8
const MAX_SHIFT = 30

/* ─────────────────────────  해마다 날짜가 바뀌는 날  ───────────────────────── */

const weekdayIn = (d: Date, n: number) => addDays(d, n - dayOfWeek(d))

/** 「easter-49」, 「lunar:1-1」 같은 규칙을 그해의 날짜로 바꾼다 */
function datesOf(rule: string, year: number, lunar: FeastCalendar['lunar']): string[] {
  const [kind, a = '', b = ''] = rule.split(':')
  const out: Date[] = []
  if (kind === 'lunar') {
    const md = lunar[year]?.[a]
    if (md) return [`${year}-${md}`]
  } else if (kind === 'easter') {
    out.push(addDays(easterSunday(year), Number(a)))
  } else if (kind === 'nthSunday') {                       // 5:2 — 5월 둘째 주일
    const first = utc(year, Number(a), 1)
    out.push(addDays(first, (7 - dayOfWeek(first)) % 7 + (Number(b) - 1) * 7))
  } else if (kind === 'sundayBefore') {                    // 8:15 — 8월 15일 앞 주일
    const d = utc(year, Number(a), Number(b))
    out.push(addDays(d, -(dayOfWeek(d) || 7)))
  } else if (kind === 'ember') {                           // 사계재 — 그날 다음 수·금·토
    const from = b ? utc(year, Number(a), Number(b)) : addDays(easterSunday(year), Number(a))
    const wed = weekdayIn(addDays(from, dayOfWeek(from) >= 3 ? 7 : 0), 3)
    out.push(wed, addDays(wed, 2), addDays(wed, 3))
  }
  return out.map(isoDate)
}

/* ─────────────────────────  그날 자체의 무게  ───────────────────────── */

/** 주일·평일·이동 대축일이 갖는 순서. 축일은 이보다 앞서야 그날을 차지한다. */
function dayOrder(day: ChurchDay): number {
  if (day.season === 'holyweek' && !day.isSunday) return 1
  // 부활주간 8일에는 축일을 지키지 않는다 (29쪽)
  if (day.season === 'easter' && day.week === 1) return 1
  if (/^(재의 수요일|승천일|성령강림주일)$/.test(day.name) || day.name.includes('삼위일체주일')) return 1
  if (/주의 세례|왕이신 그리스도/.test(day.name) || day.name === '그리스도의 성체일') return 3
  if (!day.isSunday) return WEEKDAY
  return day.season === 'ordinary' ? 5 : 2
}

/** 성주간과 부활주간 — 밀린 축일은 이 기간이 다 지난 뒤에 지킨다 (29쪽) */
const inGuard = (day: ChurchDay) => day.season === 'holyweek' || (day.season === 'easter' && day.week === 1)

/** 앞의 것이 먼저다. 순서가 같으면 옮겨 온 것, 제 본기도가 있는 것이 앞선다. */
const compare = (a: DayFeast, b: DayFeast) =>
  a.order - b.order
  || Number(b.status === 'moved_in') - Number(a.status === 'moved_in')
  || Number(!!b.proper) - Number(!!a.proper)

/* ─────────────────────────  한 해의 축일 배치  ───────────────────────── */

interface Year { own: Map<string, DayFeast[]>; moved: Map<string, DayFeast[]>; gone: Map<string, DayFeast> }

const keyOf = (iso: string, f: Feast) => `${iso} ${f.name}`
const push = <K, V>(m: Map<K, V[]>, k: K, v: V) => { m.set(k, [...(m.get(k) ?? []), v]) }

const years = new WeakMap<FeastCalendar, Map<number, Year>>()

function layOut(cal: FeastCalendar, year: number): Year {
  const cache = years.get(cal) ?? new Map<number, Year>()
  years.set(cal, cache)
  const known = cache.get(year)
  if (known) return known

  const own = new Map<string, DayFeast[]>()
  const moved = new Map<string, DayFeast[]>()
  const gone = new Map<string, DayFeast>()
  for (const f of cal.feasts) push(own, isoDate(utc(year, f.month, f.day)), { ...f, status: 'kept' })
  for (const { rule, ...f } of cal.movable) {
    for (const iso of datesOf(rule, year, cal.lunar)) {
      const [, month, day] = iso.split('-').map(Number)
      push(own, iso, { ...f, month, day, status: 'kept' })
    }
  }

  const staying = (iso: string) => [
    ...(own.get(iso) ?? []).filter((f) => !gone.has(keyOf(iso, f))), ...(moved.get(iso) ?? []),
  ]
  const free = (iso: string, f: DayFeast) =>
    !moved.has(iso) && dayOrder(describeDay(iso)) >= f.order && !staying(iso).some((x) => x.order < f.order)
  const move = (f: DayFeast, from: string, start: Date) => {
    let to = start
    for (let i = 0; i < MAX_SHIFT && !free(isoDate(to), f); i++) to = addDays(to, 1)
    push(moved, isoDate(to), { ...f, status: 'moved_in', other: from })
    gone.set(keyOf(from, f), { ...f, status: 'moved_out', other: isoDate(to) })
  }

  const afterGuard = isoDate(addDays(easterSunday(year), 8))
  let held: Array<{ f: DayFeast; from: string }> = []
  for (let d = utc(year, 1, 1); d.getUTCFullYear() === year; d = addDays(d, 1)) {
    const iso = isoDate(d)
    if (iso === afterGuard) {
      for (const h of held.sort((a, b) => a.f.order - b.f.order)) move(h.f, h.from, d)
      held = []
    }
    for (const f of (own.get(iso) ?? []).filter((x) => x.moves).sort(compare)) {
      const day = describeDay(iso)
      const above = staying(iso).filter((x) => x.name !== f.name && compare(x, f) < 0)
      // 같은 날짜에 붙박인 축일끼리는 함께 지킨다
      const pushed = dayOrder(day) < f.order || (dayOrder(day) === f.order && f.order < WEEKDAY)
        || above.some((x) => x.status === 'moved_in' || x.movable)
      if (!pushed) continue
      if (inGuard(day)) {
        held.push({ f, from: iso })
        gone.set(keyOf(iso, f), { ...f, status: 'moved_out' })
      } else move(f, iso, addDays(d, 1))
    }
  }
  const result = { own, moved, gone }
  cache.set(year, result)
  return result
}

/* ─────────────────────────  하루  ───────────────────────── */

export function observe(cal: FeastCalendar, iso: string): Observance {
  const day = describeDay(iso)
  const { own, moved, gone } = layOut(cal, parseIso(iso).getUTCFullYear())
  const base = dayOrder(day)

  const here = [...(moved.get(iso) ?? []), ...(own.get(iso) ?? []).map((f) => gone.get(keyOf(iso, f)) ?? f)]
  const staying = here.filter((f) => f.status !== 'moved_out').sort(compare)
  const top = staying[0]
  // 순서가 같으면 해마다 움직이는 날(주일, 성체일)이 앞서고, 평일보다는 재일도 뒤에 선다
  const official = top && (top.order < base || (top.status === 'moved_in' && top.order === base)) ? top : null

  const feasts = staying.map((f): DayFeast => {
    if (f.order !== 7 || f === official) return f
    const pushed = base < 7 || (official && official.order < 7 && (official.status === 'moved_in' || official.movable))
    return pushed ? { ...f, status: inGuard(day) ? 'omitted' : 'commemorated' } : f
  })
  feasts.push(...here.filter((f) => f.status === 'moved_out'))

  const kept = feasts.find((f) => official && f.name === official.name) ?? null
  const fast = feasts.find((f) => f.rank === 'ember')
  const color = kept?.color && !kept.keepsColor ? kept.color : fast?.color ?? day.color
  const alternateColors = kept && color === kept.color && !kept.keepsColor ? kept.altColors ?? [] : day.alternateColors
  return { day: { ...day, color, alternateColors, colorName: COLOR_NAMES[color] }, feasts, official: kept }
}
