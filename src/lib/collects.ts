/**
 * 오늘의 본기도를 고른다.
 *
 * 성무일과 예식문은 「교회력에 따른 오늘의 본기도를 드린다」고만 적어 두고, 기도문은
 * 41~84쪽 「주일 본기도」에 따로 실려 있다. 주일에는 그해 주기(가·나·다해)의 기도를,
 * 평일에는 그 주간의 기도를 드린다. 축일에는 85~102쪽 「축일 본기도」를 쓴다.
 */
import type { CollectDay, CommonCollect, FeastCollect } from './types'
import type { ChurchDay } from './churchCalendar'
import type { DayFeast, Observance } from './observance'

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
    if (day.week === undefined) return date < 29 ? SPECIAL['성탄일'] : '성탄 1주일'
  }
  // 「승천일 후 주일 전까지 이 본기도를 사용한다」 (56쪽)
  if (day.season === 'easter' && day.week === 6 && day.weekday > 4) return SPECIAL['승천일']
  return undefined
}

/** 본기도 둘을 함께 두는 평일 — 12월 17일~24일, 12월 29일~1월 5일 */
function pairOf(day: ChurchDay): Array<[string, string]> | undefined {
  if (day.isSunday || day.principalFeast) return undefined
  const [, month, date] = day.date.split('-').map(Number)
  if (day.season === 'advent' && month === 12 && date >= 17) return [['대림 3주일', '주간'], ['대림 4주일', '주간']]
  if (day.season === 'christmas' && (month === 12 ? date >= 29 : date <= 5)) return [['성탄 1주일', '주간'], ['성탄 2주일', '전부']]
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

export interface CollectData {
  collects: CollectDay[]
  feastCollects: { feasts: FeastCollect[]; commons: CommonCollect[] }
}

/** 축일표의 축일에 딸린 본기도 */
function collectOf(f: DayFeast, list: FeastCollect[], weekday: number): FeastCollect[] {
  if (f.movable) return list.filter((c) => c.name === f.name && (c.weekday ?? weekday) === weekday)
  const same = list.filter((c) => c.month === f.month && c.day === f.day)
  const named = same.filter((c) => f.name.startsWith(c.name))
  return named.length ? named : f.proper ? same.filter((c) => !c.secondary) : []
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
  page?: number
  rubric: string | null
  note?: string
  text: string
}

/**
 * 그날 드릴 수 있는 본기도 — 첫째가 처음에 보이는 것이다.
 *
 * 축일이 그날을 차지하면 축일 본기도가 앞에 오고, 주일이나 절기에 밀리면 뒤에 온다.
 * 제 본기도가 없는 성인의 날에는 성인 공통 본기도를 뒤에 덧붙인다 (85쪽).
 * 큰 축일의 전일 저녁에는 이튿날(eveOf)의 본기도가 맨 앞에 온다.
 */
export function collectChoices(data: CollectData, today: Observance, eveOf?: Observance): CollectChoice[] {
  const { feastCollects } = data
  const { day, official } = today

  const hit = resolveCollect(data.collects, day)
  const daily: CollectChoice[] = (hit?.texts ?? []).map((text, i) => {
    const cycle = hit!.cycle === '전부' ? '' : ` · ${hit!.cycle}${hit!.cycle === '주간' ? '' : '해'}`
    const title = hit!.source.name + cycle
    return {
      title, text, page: hit!.source.page, rubric: hit!.source.rubric,
      label: hit!.texts.length > 1 ? `${title} ${i + 1}) ${text.slice(0, 20)}…` : title,
    }
  })

  // 성탄을 앞둔 8일(12월 17일부터)과 성탄주간의 평일에는 두 기도 가운데 골라 드린다
  const other = pairOf(day)
  if (other && hit) {
    for (const [name, cycle] of other) {
      const c = data.collects.find((x) => x.day === name)!
      const text = c.cycles.find((x) => x.cycle === cycle)!.texts[0]
      const title = c.name + (cycle === '전부' ? '' : ` · ${cycle}`)
      if (text !== hit.texts[0]) daily.push({ label: title, title, page: c.page, rubric: c.rubric, text })
    }
  }

  if (day.name === '성탄일') {
    for (const name of CHRISTMAS_DAY.slice(1)) {
      const c = data.collects.find((x) => x.day === name)
      if (c) daily.push({ label: c.name, title: c.name, page: c.page, rubric: c.rubric, text: c.cycles[0].texts[0] })
    }
  }

  const first: CollectChoice[] = []
  const last: CollectChoice[] = []
  const saints: DayFeast[] = []
  for (const f of today.feasts) {
    // 다른 날로 옮긴 축일의 기도는 옮긴 날에 드린다
    if (f.status === 'moved_out') continue
    const own = collectOf(f, feastCollects.feasts, day.weekday)
    const note = f.status === 'moved_in' && f.other
      ? `${Number(f.other.slice(5, 7))}월 ${Number(f.other.slice(8))}일에서 옮겨 지킵니다.` : undefined
    for (const c of own) {
      ;(f === official && !f.keepsColor ? first : last).push({
        label: `축일 · ${c.title ?? c.name}`, title: c.title ?? c.name, page: c.page, rubric: c.rubric, text: c.text, note,
      })
    }
    // 기념일은 특정한 본기도를 쓰지 않는다 (30쪽)
    if (!own.length && f.rank === 'feast' && f.status === 'kept' && !NOT_A_SAINT.test(f.name)) saints.push(f)
  }

  // 축일표에는 없고 본기도만 있는 날 (노동자의 날)
  const [, month, date] = day.date.split('-').map(Number)
  for (const c of feastCollects.feasts) {
    if (!c.secondary || c.month !== month || c.day !== date || last.some((x) => x.text === c.text)) continue
    last.push({ label: `축일 · ${c.name}`, title: c.name, page: c.page, rubric: c.rubric, text: c.text })
  }

  if (saints.length) {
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

  const all = [...first, ...daily, ...last]
  if (!eveOf) return all
  const [vigil] = collectChoices(data, eveOf)
  return vigil && vigil.text !== all[0]?.text
    ? [{ ...vigil, label: `내일 · ${vigil.title}`, note: '큰 축일의 전일 저녁이므로 내일의 본기도를 드립니다.' }, ...all]
    : all
}
