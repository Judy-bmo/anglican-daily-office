/**
 * 성무일과 성서정과 매칭 — 기도서 484~524쪽 표를 날짜에 연결한다.
 *
 * ⚠ 이 엔진은 아침기도·저녁기도에만 쓰인다. 낮기도·밤기도는 기도서 구조상
 *   날짜별 전례독서를 따르지 않는 고정/선택형 예식이다(OfficeDoc.lectionaryLinked).
 */
import type { ChurchDay } from './churchCalendar'
import { addDays, ascensionDay, baptismOfTheLord, isoDate, parseIso, pentecost, trinitySunday } from './churchCalendar'
import type { DayFeast, Observance } from './observance'
import type { LectionaryDay, OfficeReadings, ReadingSet, ReadingSlot, ReadingYear } from './types'

/* ─────────────────────────  시편 지정 파싱  ───────────────────────── */

export interface PsalmSpec {
  /** 시편 번호 */
  number: number
  /** '105-112'처럼 절 범위가 지정된 경우. '1-5(6-20)21-31'의 괄호 안은 생략할 수 있다 */
  verses?: string
  /** 대괄호로 묶여 생략 가능한 시편 */
  optional?: boolean
  /** '또는'으로 이어진 대체 시편 */
  alternative?: boolean
}

/** '[59, 60] 또는 33', '119:105-112', '109:1-5(6-20)21-31' 등을 해석한다. */
export function parsePsalmSpec(raw?: string | null): PsalmSpec[] {
  if (!raw) return []
  const out: PsalmSpec[] = []
  let optional = false
  let alternative = false
  const re = /또는|\[|\]|(\d+)(?::([\d\-,\s–()]+?))?(?=\s*(?:,|\[|\]|또는|$))/g
  let m: RegExpExecArray | null
  while ((m = re.exec(raw))) {
    const tok = m[0]
    if (tok === '[') { optional = true; continue }
    if (tok === ']') { optional = false; continue }
    if (tok === '또는') { alternative = true; continue }
    const spec: PsalmSpec = { number: Number(m[1]) }
    if (m[2]) spec.verses = m[2].trim().replace(/\s+/g, '')
    if (optional) spec.optional = true
    if (alternative) spec.alternative = true
    out.push(spec)
  }
  return out
}

/**
 * 지정된 절 범위에서 그 절의 자리. '105-112', '1-5(6-20)21-31' 형태를 다룬다.
 * 괄호 안은 생략할 수 있는 절이다.
 */
export function versePlace(n: string | null | undefined, verses?: string): 'in' | 'optional' | 'out' {
  if (!verses || !n) return 'in'
  const num = Number(n.split(',')[0])
  if (!Number.isFinite(num)) return 'in'
  for (const m of verses.matchAll(/(\()?(\d+)(?:\s*[-–]\s*(\d+))?/g)) {
    const from = Number(m[2])
    if (num >= from && num <= Number(m[3] ?? m[2])) return m[1] ? 'optional' : 'in'
  }
  return 'out'
}

/* ─────────────────────────  조회 색인  ───────────────────────── */

export interface LectionaryIndex {
  byKey: Map<string, LectionaryDay>
  byDate: Map<string, LectionaryDay>
  byLabel: Map<string, LectionaryDay>
  /** 아침·저녁 독서가 따로 있는 축일 — '1-25' */
  byFeast: Map<string, LectionaryDay>
  all: LectionaryDay[]
}

const key = (season: string, week: number | null | undefined, weekday: number) =>
  `${season}|${week ?? '-'}|${weekday}`

export function buildIndex(days: LectionaryDay[]): LectionaryIndex {
  const byKey = new Map<string, LectionaryDay>()
  const byDate = new Map<string, LectionaryDay>()
  const byLabel = new Map<string, LectionaryDay>()
  const byFeast = new Map<string, LectionaryDay>()
  for (const d of days) {
    byLabel.set(d.label, d)
    const date = d.offices && d.label.match(/^(\d+)월 (\d+)일/)
    if (date) byFeast.set(`${date[1]}-${date[2]}`, d)
    if (d.season && d.weekday !== undefined) {
      const k = key(d.season, d.week, d.weekday)
      if (!byKey.has(k)) byKey.set(k, d)
    }
    if (d.kind === 'date' && d.month && d.day) {
      byDate.set(`${d.month}-${d.day}`, d)
    }
  }
  return { byKey, byDate, byLabel, byFeast, all: days }
}

/* ─────────────────────────  날짜 → 정과  ───────────────────────── */

export interface OfficeLectionary {
  day: LectionaryDay
  /** 어떤 규칙으로 찾았는지 (날짜 지정 / 절기·요일 / 특별일) */
  matchedBy: 'date' | 'special' | 'season' | 'label'
  year: ReadingYear
  readings: ReadingSet
  morningPsalms: PsalmSpec[]
  eveningPsalms: PsalmSpec[]
  /** 저녁기도에 쓰는 전일(前日) 정과. 성탄 전일·공현일 전일 등. */
  eve?: LectionaryDay
  /** 아침/저녁 독서가 따로 지정된 날(고난주일·부활주일) */
  offices?: LectionaryDay['offices']
}

const forYear = (o: OfficeReadings | undefined, year: ReadingYear) =>
  o?.byYear?.[year] ? { ...o, readings: o.byYear[year]! } : o

/** 인쇄·낭독에서 고를 수 있는 그날의 독서 */
export interface ReadingChoice {
  key: string
  /** 구약 · 서신 · 복음 */
  slot: string
  reference: string
  /** '또는'으로 이 독서를 갈음하는 것 */
  alternates?: string[]
}

const SLOTS: ReadingSlot[] = ['ot', 'epistle', 'gospel']

/** 독서의 갈래. 전일과 축일의 독서는 자리만으로 알 수 없으므로 책 이름으로 가른다. */
export function readingKind(reference: string): '구약' | '서신' | '복음' {
  if (/^(마태|마르|루가|요한)/.test(reference)) return '복음'
  return /^(사도|로마|[12]고린|갈라|에페|필립|골로|[12]데살|[12]디모|디도|필레|히브|야고|[12]베드|[123]요한|유다|묵시)/
    .test(reference) ? '서신' : '구약'
}

/**
 * 그날 읽을 독서 목록.
 *
 * 보통은 구약·서신·복음 셋이고, 고난주일·부활주일처럼 아침/저녁 독서가 따로 지정된
 * 날은 그 기도의 독서만 쓴다.
 */
export function readingChoices(lectionary: OfficeLectionary | null, isEvening: boolean): ReadingChoice[] {
  if (!lectionary) return []
  const eve = isEvening ? lectionary.eve : undefined
  const own = eve ? undefined : lectionary.offices?.[isEvening ? 'evening' : 'morning']
  if (own) {
    return own.readings.map((reference, i) => ({
      key: `own-${i}`, slot: readingKind(reference), reference,
      alternates: i === own.readings.length - 1 ? own.alternates : undefined,
    }))
  }
  // 큰 축일 전날 저녁기도에는 「전일」 정과의 독서를 읽는다
  const set: ReadingSet = (eve ? Object.values(eve.readings)[0] : lectionary.readings) ?? {}
  const at = (slot: ReadingSlot) => (isEvening ? set.evening?.[slot] : undefined) ?? set[slot]
  return SLOTS.filter(at).map((slot) => ({
    key: eve ? `eve-${slot}` : slot,
    slot: readingKind(at(slot)!), reference: at(slot)!, alternates: set.alternates?.[slot],
  }))
}

/** 오늘 화면과 달력에 적는 시편 번호. '113, 114 또는 118', '49, [53]' — 대괄호는 생략할 수 있는 시편 */
export const psalmList = (specs: PsalmSpec[]) =>
  specs.map((p, i) => {
    const prev = specs[i - 1]
    const joint = !prev ? '' : p.alternative && !prev.alternative ? ' 또는 ' : ', '
    const open = p.optional && !prev?.optional ? '[' : ''
    const close = p.optional && !specs[i + 1]?.optional ? ']' : ''
    return `${joint}${open}${p.number}${close}`
  }).join('')

/** 오늘 화면과 달력에 적는 독서. 아침과 저녁이 통째로 다른 날은 기도별로 적는다. */
export function readingRows(lectionary: OfficeLectionary | null | undefined): Array<[string, string]> {
  if (!lectionary) return []
  const { offices, readings, eve } = lectionary
  const eveRow: Array<[string, string]> = eve
    ? [['전일', readingChoices(lectionary, true).map((c) => c.reference).join(' / ')]] : []
  if (offices) {
    return [
      ...([['아침', offices.morning], ['저녁', eve ? undefined : offices.evening]] as const)
        .flatMap(([name, o]) => (o ? [[name, o.readings.join(' / ')] as [string, string]] : [])),
      ...eveRow,
    ]
  }
  return SLOTS.flatMap((slot) => {
    const day = readings[slot]
    if (!day) return []
    const evening = readings.evening?.[slot]
    return [[readingKind(day), evening ? `${day} (저녁 ${evening})` : day] as [string, string]]
  }).concat(eveRow)
}

/** 기도서 484쪽: 12월 17일~1월 12일은 요일이 아니라 날짜로 지정된다. */
export function isDateRuleWindow(month: number, day: number): boolean {
  return (month === 12 && day >= 17) || (month === 1 && day <= 12)
}

/** ChurchDay의 절기·주차를 성서정과 표의 색인 키로 옮긴다. */
function seasonKeyOf(day: ChurchDay): string | null {
  switch (day.season) {
    case 'advent':
      return key('advent', day.week, day.weekday)
    case 'christmas':
      return day.week ? key('christmas', day.week, day.weekday) : null
    case 'lent':
      // 재의 수요일 다음 목~토는 표에서 '재의 수요일' 묶음(week 0)에 들어 있다
      return key('lent', day.week ?? 0, day.weekday)
    case 'holyweek':
      return key('holyweek', 1, day.weekday)
    case 'easter':
      return key('easter', day.week, day.weekday)
    case 'ordinary':
      return key('ordinary', day.week, day.weekday)
    default:
      return null
  }
}

/** 이튿날이 이 축일이면 저녁기도에 쓰는 정과 (524쪽 「주요축일」) */
const EVES: Record<string, string> = {
  '1-1': '거룩한 이름 예수 전일', '2-2': '주의 봉헌 전야', '3-25': '성모수태고지전야', '5-31': '성모방문 전야',
  '6-24': '성 세례요한 탄생 전야', '8-6': '주의 변모 전야', '9-14': '성십자가 전야', '11-1': '모든 성인의 날 전야',
}
const feastKey = (f: DayFeast) => `${f.month}-${f.day}`

/** 그날 저녁기도에 쓰는 전일(前日) 정과가 있으면 돌려준다. */
function eveOf(day: ChurchDay, idx: LectionaryIndex, next?: Observance): LectionaryDay | undefined {
  if (next?.official && EVES[feastKey(next.official)]) return idx.byLabel.get(EVES[feastKey(next.official)])
  if (next && !next.official && next.day.name === '그리스도의 성체일') return idx.byLabel.get('그리스도의 성체 전일')
  const d = parseIso(day.date)
  const y = d.getUTCFullYear()
  const tomorrow = isoDate(addDays(d, 1))
  const pick = (label: string) => idx.byLabel.get(label)
  if (day.date.endsWith('-12-24')) return pick('성탄전일')
  if (day.date.endsWith('-01-05')) return pick('공현일 전일')
  if (tomorrow === isoDate(baptismOfTheLord(y))) return pick('주의 세례 전일')
  if (tomorrow === isoDate(ascensionDay(y))) return pick('승천일 전일')
  if (tomorrow === isoDate(pentecost(y))) return pick('강림 전일')
  if (tomorrow === isoDate(trinitySunday(y))) return pick('성삼 전일')
  return undefined
}

/**
 * 그날의 성무일과 성서정과를 찾는다.
 * @param day  교회력 정보(describeDay 결과)
 * @param idx  buildIndex로 만든 색인
 * @param official  그날을 차지한 축일. 제 정과가 있으면 평일 정과 대신 쓴다
 * @param next  이튿날. 큰 축일이면 저녁기도에 그 전일 정과를 쓴다
 */
export function resolveLectionary(
  day: ChurchDay, idx: LectionaryIndex, official?: DayFeast | null, next?: Observance,
): OfficeLectionary | null {
  const d = parseIso(day.date)
  const month = d.getUTCMonth() + 1
  const date = d.getUTCDate()
  let found: LectionaryDay | undefined
  let matchedBy: OfficeLectionary['matchedBy'] = 'season'

  // 0) 축일 — 옮겨 지키는 날에도 정과가 함께 간다
  if (official && (official.rank === 'major' || official.rank === 'principal')) {
    found = idx.byFeast.get(feastKey(official))
    if (found) matchedBy = 'special'
  }

  // 1) 이동축일 중 표에 고유 항목이 있는 날
  const namedMovable: Array<[boolean, string]> = [
    [day.name === '재의 수요일', '재의 수요일'],
    [day.name === '승천일', '승천일'],
    [day.name === '성령강림주일', '성령강림주일'],
    [day.name.includes('삼위일체주일'), '삼위일체주일'],
  ]
  for (const [cond, label] of namedMovable) {
    if (!found && cond && idx.byLabel.has(label)) {
      found = idx.byLabel.get(label)
      matchedBy = 'special'
      break
    }
  }

  // 2) 날짜 지정 구간 안에서도 성탄 1·2주일과 주의 세례주일은 표에 제 항목이 있다 (487~500쪽).
  //    거룩한 이름 예수(1/1)와 공현일(1/6)은 주일보다 앞선다 (28쪽).
  const ownSunday = day.isSunday && !(month === 1 && (date === 1 || date === 6))
    && ((day.season === 'christmas' && day.week) || (day.season === 'ordinary' && day.week === 1))
  if (!found && ownSunday) {
    found = idx.byKey.get(seasonKeyOf(day)!)
  }

  // 3) 날짜 지정 구간 (12/17 ~ 주의 세례 전날). 주의 세례주일 다음 날부터는 연중 1주간의 정과를 읽는다
  if (!found && day.season !== 'ordinary' && isDateRuleWindow(month, date)) {
    const fixed: Record<string, string> = { '12-25': '성탄일', '1-1': '거룩한 이름 예수(1월 1일)', '1-6': '공현일' }
    const label = fixed[`${month}-${date}`]
    found = label ? idx.byLabel.get(label) : idx.byDate.get(`${month}-${date}`)
    if (found) matchedBy = label ? 'special' : 'date'
  }

  // 4) 절기·주차·요일
  if (!found) {
    const k = seasonKeyOf(day)
    if (k) found = idx.byKey.get(k)
  }

  // 5) 승천일 다음 금·토처럼 표가 별도 이름으로 묶어 둔 경우
  if (!found && day.season === 'easter' && day.week === 6 && day.weekday >= 5) {
    found = idx.byLabel.get(`승천일 ${day.weekdayName}`)
    if (found) matchedBy = 'label'
  }

  if (!found) return null

  const eve = eveOf(day, idx, next)
  const year: ReadingYear = found.readings['both'] ? 'both' : (String(day.weekdayCycle) as ReadingYear)
  const readings = found.readings[year] ?? found.readings['1'] ?? {}
  return {
    day: found,
    matchedBy,
    year,
    readings,
    // 성탄주간 축일처럼 아침/저녁 시편이 따로 지정된 날은 그쪽을 쓴다
    morningPsalms: parsePsalmSpec(found.psalms?.morning ?? found.offices?.morning?.psalms),
    // 큰 축일 전날 저녁에는 「전일」 정과의 시편을 쓴다
    eveningPsalms: parsePsalmSpec(
      eve?.psalms?.morning ?? found.psalms?.evening ?? found.offices?.evening?.psalms ?? found.psalms?.morning),
    eve,
    offices: found.offices && {
      morning: forYear(found.offices.morning, year),
      evening: forYear(found.offices.evening, year),
    },
  }
}
