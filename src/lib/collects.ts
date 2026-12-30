/**
 * 오늘의 본기도를 고른다.
 *
 * 성무일과 예식문은 「교회력에 따른 오늘의 본기도를 드린다」고만 적어 두고, 기도문은
 * 41~84쪽 「주일 본기도」에 따로 실려 있다. 주일에는 그해 주기(가·나·다해)의 기도를,
 * 평일에는 그 주간의 기도를 드린다. 축일에는 85~102쪽 「축일 본기도」를 쓴다.
 */
import type { CollectDay, CommonCollect, Feast, FeastCollect } from './types'
import { addDays, describeDay, isoDate, utc, type ChurchDay } from './churchCalendar'

/** 주차로 정해지지 않는 날들 — 교회력 이름과 본기도 표제를 이어 준다 */
const SPECIAL: Record<string, string> = {
  '성탄일': '성탄 낮',
  '공현일': '공현일 1월 6일',
  '고난주일(성지주일)': '사순 6주일 / 고난주일 또는 성지주일',
  '성 목요일(성체제정일)': '성목요일 / 성체제정일',
  '성 금요일(주의 수난일)': '성금요일 / 주의 수난일',
  '성 토요일': '성토요일',
  '재의 수요일': '사순 첫날 / 재축복식',
  '승천일': '예수 승천일',
  '성령강림주일': '성령강림주일',
  '삼위일체주일': '삼위일체주일',
  '그리스도의 성체일': '그리스도의 성체일 Corpus Christi',
}

export interface ResolvedCollect {
  source: CollectDay
  /** 어느 기도를 골랐는지 — 가·나·다해, 주간, 전부 */
  cycle: string
  texts: string[]
}

/** 성주간 월·화·수요일은 고난주일의 주간 기도를 이어 쓴다 */
const HOLY_WEEK_DAYS = /^성주간 [월화수]요일$/
/** 「이 본기도는 사순 1주일 전까지 사용한다」 — 재의 수요일이 든 주간의 목·금·토 */
const AFTER_ASH = /^재의 수요일 후 /
/** 성탄일에 함께 고를 수 있는 본기도 (44쪽) */
const CHRISTMAS_DAY = ['성탄 낮', '성탄 밤', '성탄 새벽']

/** 앞 축일의 본기도를 이어 쓰는 평일들 */
function carriedOver(day: ChurchDay): string | undefined {
  if (day.isSunday || day.principalFeast) return undefined
  // 「공현일 본기도는 연중 1주일 전까지 사용한다」 (46쪽)
  if (day.season === 'christmas') {
    const [, month, date] = day.date.split('-').map(Number)
    if (month === 1 && date > 6) return SPECIAL['공현일']
    // 성탄일과 성탄 1주일 사이는 책에 따로 말이 없어 성탄일 본기도를 잇는다
    if (day.week === undefined) return SPECIAL['성탄일']
  }
  // 「승천일 후 주일 전까지 이 본기도를 사용한다」 (56쪽)
  if (day.season === 'easter' && day.week === 6 && day.weekday > 4) return SPECIAL['승천일']
  return undefined
}

export function resolveCollect(list: CollectDay[], day: ChurchDay): ResolvedCollect | null {
  const wanted = SPECIAL[day.principalFeast ?? '']
    ?? SPECIAL[day.name]
    ?? (HOLY_WEEK_DAYS.test(day.name) ? SPECIAL['고난주일(성지주일)'] : undefined)
    ?? (AFTER_ASH.test(day.name) ? SPECIAL['재의 수요일'] : undefined)
    ?? carriedOver(day)

  const source = wanted
    ? list.find((c) => c.day === wanted)
    : list.find((c) => c.key && c.key.season === day.season && c.key.week === day.week)
  if (!source || !source.cycles.length) return null

  // 주일에는 그해 주기의 기도를, 평일에는 그 주간의 기도를 드린다
  const want = day.weekday === 0 ? day.sundayCycle : '주간'
  const pick = source.cycles.find((c) => c.cycle === want)
    ?? source.cycles.find((c) => c.cycle === '전부')
    ?? source.cycles[0]
  return { source, cycle: pick.cycle, texts: pick.texts }
}

/* ─────────────────────────  축일 본기도 (85~102쪽)  ───────────────────────── */

/** 「모든 주일보다 우선하여 지킨다」 (28쪽) — 거룩한 이름 예수 · 주의 봉헌 · 주의 변모 */
const ABOVE_SUNDAYS = new Set(['1-1', '2-2', '8-6'])
/** 「연중 주일보다는 우선하며 절기 주일에는 … 이동하여 지킨다」 (28쪽) */
const ABOVE_ORDINARY = new Set(['6-24', '6-29', '8-15', '9-26', '9-29'])

type FeastData = { feasts: Feast[]; feastCollects: { feasts: FeastCollect[]; commons: CommonCollect[] } }

const keyOf = (f: { month: number; day: number }) => `${f.month}-${f.day}`

function rankOf(c: FeastCollect, feasts: Feast[]): 'principal' | 'major' | 'feast' {
  const ranks = feasts.filter((f) => keyOf(f) === keyOf(c)).map((f) => f.rank)
  if (ranks.includes('principal')) return 'principal'
  return ranks.includes('major') ? 'major' : 'feast'
}

/** 주요축일을 옮겨야 하는 날 — 대축일, 대림·성탄·사순·부활절기 주일, 성주간, 부활주간 */
function mustMove(day: ChurchDay): boolean {
  return day.principalFeast !== undefined
    || day.season === 'holyweek'
    || (day.season === 'easter' && day.week === 1)
    || (day.isSunday && ['advent', 'christmas', 'lent', 'easter'].includes(day.season))
}

const movedByYear = new WeakMap<FeastData['feastCollects'], Map<number, Map<string, FeastCollect>>>()

/**
 * 그해에 제날 지키지 못하고 옮겨 지키는 주요축일 — 옮긴 날짜 → 축일.
 *
 * 절기 주일과 겹치면 다음 날인 월요일에, 성주간·부활주간과 겹치면 그 주간이 지난 뒤에
 * 지킨다 (29쪽). 옮긴 자리에 다른 주요축일이 있으면 그다음 날로 미룬다.
 */
export function movedFeasts(year: number, { feasts, feastCollects }: FeastData): Map<string, FeastCollect> {
  // 해마다 한 번만 셈한다
  const years = movedByYear.get(feastCollects) ?? new Map<number, Map<string, FeastCollect>>()
  movedByYear.set(feastCollects, years)
  const known = years.get(year)
  if (known) return known
  const majors = feastCollects.feasts.filter((c) => !c.secondary && rankOf(c, feasts) !== 'feast')
  const taken = new Set(majors.map((c) => isoDate(utc(year, c.month, c.day))))
  const moved = new Map<string, FeastCollect>()
  for (const c of majors) {
    if (ABOVE_SUNDAYS.has(keyOf(c)) || rankOf(c, feasts) === 'principal') continue
    let d = utc(year, c.month, c.day)
    if (!mustMove(describeDay(isoDate(d)))) continue
    do d = addDays(d, 1)
    while (mustMove(describeDay(isoDate(d))) || taken.has(isoDate(d)))
    taken.add(isoDate(d))
    moved.set(isoDate(d), c)
  }
  years.set(year, moved)
  return moved
}

/**
 * 송가 배정표의 「대축일, 주의 축일」 항목을 쓰는 날인가 (181쪽).
 *
 * 날짜가 정해진 대축일·주요축일과, 해마다 옮겨 다니는 승천일·성체일이 든다. 절기 주일이나
 * 성주간에 밀린 축일은 제날이 아니라 옮겨 지키는 날에 이 항목을 쓴다.
 */
export function isFeastDay(data: FeastData, day: ChurchDay): boolean {
  if (day.name === '승천일' || day.name === '그리스도의 성체일') return true
  const [year, month, date] = day.date.split('-').map(Number)
  if (movedFeasts(year, data).has(day.date)) return true
  const today = data.feasts.filter((f) => f.month === month && f.day === date)
  if (today.some((f) => f.rank === 'principal') || ABOVE_SUNDAYS.has(`${month}-${date}`)) return true
  return today.some((f) => f.rank === 'major') && !mustMove(day)
}

/** 성인의 직함으로 보아 먼저 권할 성인 공통 본기도 */
function likelyCommon(name: string): string {
  if (/순교자/.test(name)) return '순교자'
  if (/선교사/.test(name)) return '선교사'
  if (/수도|수녀|수사|은수자|성녀/.test(name)) return '수도자'
  if (/학자|번역가|역사가/.test(name)) return '신학자 및 교육자'
  if (/주교|사제|부제/.test(name)) return '성직자'
  return '다른 성인들'
}

/** 축일표에 있으나 성인의 축일이 아닌 날 */
const NOT_A_SAINT = /기도일|기념\s*일|삼일절|광복절/

export interface CollectChoice {
  /** 고르는 목록에 적을 말 */
  label: string
  /** 본문 위에 적을 말 */
  title: string
  page: number
  rubric: string | null
  note?: string
  text: string
}

/**
 * 그날 드릴 수 있는 본기도 — 첫째가 처음에 보이는 것이다.
 *
 * 축일이 그날을 차지하면 축일 본기도가 앞에 오고, 주일이나 절기에 밀리면 뒤에 온다.
 * 제 본기도가 없는 성인의 날에는 성인 공통 본기도를 뒤에 덧붙인다 (85쪽).
 */
export function collectChoices(
  data: FeastData & { collects: CollectDay[] }, day: ChurchDay,
): CollectChoice[] {
  const { feasts, feastCollects } = data
  const [year, month, date] = day.date.split('-').map(Number)
  const today = `${month}-${date}`

  const hit = resolveCollect(data.collects, day)
  const daily: CollectChoice[] = (hit?.texts ?? []).map((text, i) => {
    const cycle = hit!.cycle === '전부' ? '' : ` · ${hit!.cycle}${hit!.cycle === '주간' ? '' : '해'}`
    const title = hit!.source.name + cycle
    return {
      title, text, page: hit!.source.page, rubric: hit!.source.rubric,
      label: hit!.texts.length > 1 ? `${title} ${i + 1}) ${text.slice(0, 20)}…` : title,
    }
  })

  if (day.name === '성탄일') {
    for (const name of CHRISTMAS_DAY.slice(1)) {
      const c = data.collects.find((x) => x.day === name)
      if (c) daily.push({ label: c.name, title: c.name, page: c.page, rubric: c.rubric, text: c.cycles[0].texts[0] })
    }
  }

  const first: CollectChoice[] = []
  const last: CollectChoice[] = []
  const proper = (c: FeastCollect, note?: string): CollectChoice => ({
    label: `축일 · ${c.name}`, title: c.name, page: c.page, rubric: c.rubric, text: c.text, note,
  })

  const moved = movedFeasts(year, data).get(day.date)
  if (moved) first.push(proper(moved, `${moved.month}월 ${moved.day}일에서 옮겨 지킵니다.`))

  // 축일(주요축일이 아닌)은 주일·대축일·성주간·부활주간과 겹치면 생략한다 (29쪽)
  const omitted = day.isSunday || mustMove(day)
  const own = feastCollects.feasts.find((c) => keyOf(c) === today && !c.secondary)
  if (own) {
    const rank = rankOf(own, feasts)
    const kept = rank === 'principal' || ABOVE_SUNDAYS.has(today)
      || (rank === 'major' && !mustMove(day) && (!day.isSunday || ABOVE_ORDINARY.has(today)))
      || (rank === 'feast' && !omitted && !moved)
    ;(kept ? first : last).push(proper(own))
  }

  // 같은 날의 다른 기도 — 노동자의 날, 광복절
  last.push(...feastCollects.feasts.filter((c) => keyOf(c) === today && c.secondary).map((c) => proper(c)))

  // 제 본기도가 없는 성인 — 기념일은 특정한 본기도를 쓰지 않는다 (30쪽)
  const saints = feasts.filter((f) =>
    keyOf(f) === today && (f.rank === 'feast' || f.rank === 'major') && !NOT_A_SAINT.test(f.name))
  if (!own && !omitted && saints.length) {
    const names = saints.map((f) => f.name.replace(/\([^)]*\)/g, '').trim()).join(', ')
    const likely = saints.map((f) => likelyCommon(f.name))
    const at = (c: CommonCollect) => (likely.includes(c.name) ? 0 : 1)
    for (const c of [...feastCollects.commons].sort((a, b) => at(a) - at(b))) {
      last.push({
        label: `성인 공통 · ${c.name}`, title: `성인 공통 · ${c.name}`, page: c.page, rubric: null,
        note: `( )에는 오늘 기리는 성인의 이름을 넣습니다: ${names}`, text: c.text,
      })
    }
  }

  return [...first, ...daily, ...last]
}
