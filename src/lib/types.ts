import type { LiturgicalColor } from './churchCalendar'
export type OfficeId = 'morning' | 'noon' | 'evening' | 'night'
export type ReadingYear = '1' | '2' | 'both'

/** 성무일과 예식문 한 조각 */
export interface OfficeBlock {
  type: 'title' | 'rubric' | 'section' | 'option' | 'versicle' | 'response' | 'verse' | 'heading' | 'text'
  text?: string
  title?: string
  n?: number | string
  marker?: string
  page: number
}

export interface OfficeDoc {
  office: OfficeId | 'brief' | 'canticles'
  title: string
  pages: [number, number]
  /** 성서정과(날짜별 전례독서)를 따르는 예식인지. 낮기도·밤기도는 false. */
  lectionaryLinked: boolean
  blocks: OfficeBlock[]
}

export type ReadingSlot = 'ot' | 'epistle' | 'gospel'

export interface ReadingSet {
  ot?: string
  epistle?: string
  gospel?: string
  extra?: string[]
  /** 저녁기도에만 다르게 읽는 독서 (성금요일의 복음, 성토요일의 서신) */
  evening?: Partial<Record<ReadingSlot, string>>
  /** '또는'으로 함께 적힌 대체 독서. 갈음하는 독서의 자리에 둔다 */
  alternates?: Partial<Record<ReadingSlot, string[]>>
}

export interface OfficeReadings {
  psalms?: string | null
  readings: string[]
  /** 해에 따라 독서가 다른 경우 (고난주일 저녁) */
  byYear?: Partial<Record<ReadingYear, string[]>>
  /** 마지막 독서를 갈음하는 대체 독서 (부활주일 저녁) */
  alternates?: string[]
}

export interface LectionaryDay {
  label: string
  kind: 'sunday' | 'weekday' | 'date' | 'special' | 'feast'
  page: number
  season?: string
  week?: number | null
  weekday?: number
  month?: number
  day?: number
  psalms: { morning?: string | null; evening?: string | null; raw?: string }
  readings: Partial<Record<ReadingYear, ReadingSet>>
  /** 고난주일·부활주일·성탄주간 축일처럼 아침/저녁 독서가 따로 지정된 경우 */
  offices?: Partial<Record<'morning' | 'evening', OfficeReadings>>
  notes?: string[]
}

export interface PsalmVerse {
  n?: string | null
  text?: string
  section?: string
  /** 긴 시편을 나누어 낭송하도록 표시한 구분 (기도서 526쪽) */
  part?: string
}

export interface Psalm {
  number: number
  page: number
  verses: PsalmVerse[]
  gloria: string | null
}

/** 대축일 · 주요축일 · 축일 · 기념일, 그리고 명절 · 특별한 주일 · 사계재 */
export type FeastRank = 'principal' | 'major' | 'feast' | 'memorial' | 'festival' | 'sunday' | 'ember'

export interface Feast {
  month: number
  day: number
  dayEnd?: number
  name: string
  rank: FeastRank
  /** 월별 축일표의 쪽. 해마다 날짜가 바뀌는 날에는 없을 수 있다 */
  page?: number
  /** 겹칠 때의 앞뒤. 작을수록 앞선다 (observance.ts) */
  order: number
  /** 앞서는 날과 겹치면 다음 날로 옮겨 지킨다 */
  moves?: boolean
  /** 제 본기도가 있다 */
  proper?: boolean
  color?: LiturgicalColor
  /** 대신 쓸 수 있는 색 — 성모 축일의 청색 */
  altColors?: LiturgicalColor[]
  /** 그날을 차지해도 절기색과 그 주간의 기도를 그대로 쓴다 (삼일절, 병자를 위한 기도일) */
  keepsColor?: boolean
  /** 송가 배정표의 「대축일, 주의 축일」에 드는 날 */
  lord?: boolean
  /** 해마다 날짜가 바뀐다 */
  movable?: boolean
}

/** 축일표(feasts.json) */
export interface FeastCalendar {
  feasts: Feast[]
  /** 규칙으로 날짜를 셈하는 날 — 설, 추석, 사계재, 추수감사주일 들 */
  movable: Array<Omit<Feast, 'month' | 'day'> & { rule: string }>
  /** 음력 날짜의 양력 — 해 → { '1-1': '02-07' } */
  lunar: Record<string, Record<string, string>>
}

export interface BibleBook {
  id: string
  name_ko: string
  short_name_ko: string
  name_en: string
  division: 'old_testament' | 'deuterocanon' | 'new_testament'
  chapter_count: number
  has_prologue?: boolean
}

export interface BibleSegment {
  type: string
  text: string
  paragraph_break?: boolean
}

export interface BibleVerse {
  number: number
  /** 다른 장에서 옮겨 온 절이면 원래 장 번호 */
  chapter_ref?: number
  segments: BibleSegment[]
  notes?: Array<{ id: string; anchor: string; body: string }>
}

export interface BibleChapter {
  book_id: string
  book_name_ko: string
  chapter: number
  verses: BibleVerse[]
}

/** 성무일과 송가 한 편 (기도서 180~189쪽) */
export interface Canticle {
  name: string
  /** 라틴어 첫 구절 — 예) Benedictus Dominus Deus */
  latin: string | null
  /** 성서 출처 — 「당신은 하느님」처럼 출처가 없는 것도 있다 */
  ref: string | null
  page: number
  /** 「특별히 부활절기에 적합하다」 같은 안내 */
  rubric: string | null
  verses: Array<{ n: string; text: string }>
}

/** 요일·절기에 따라 어느 송가를 쓰는지 (기도서 180~181쪽 표) */
export interface CanticleRule {
  day: 'sunday' | 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'feast'
  office: 'morning' | 'evening'
  season: 'ordinary' | 'advent' | 'lent' | 'easter'
  /** 첫째는 1독서 뒤, 둘째는 2독서 뒤. 독서가 하나면 첫째만 한다 (180쪽) */
  canticles: string[]
}

/** 축일 본기도 (기도서 85~100쪽) */
export interface FeastCollect {
  /** 날짜가 붙박인 축일만 갖는다. 설·추석처럼 바뀌는 날은 이름으로 찾는다 */
  month?: number
  day?: number
  /** 이름과 표제가 다를 때 — 「성직자의 성소를 위한 춘계재」 */
  title?: string
  /** 요일마다 기도가 다른 사계재 — 3 수요일, 5 금요일, 6 토요일 */
  weekday?: number
  name: string
  page?: number
  rubric: string | null
  text: string
  /** 같은 날 다른 축일이 앞선다 (노동자의 날, 광복절) */
  secondary?: boolean
}

/** 성인 공통 본기도 (기도서 101~102쪽). 「( )」에는 성인의 이름을 넣는다 */
export interface CommonCollect {
  name: string
  page: number
  text: string
}

/** 교회력에 따른 오늘의 본기도 (기도서 41~84쪽 「주일 본기도」) */
export interface CollectDay {
  /** 대림절기 · 성탄절기 · 사순절기 · 부활절기 · 연중시기 */
  season: string | null
  /** 책에 적힌 표제 그대로 — 「연중 22주일(8월 28일과 9월 3일 사이의 주일)」 */
  day: string
  /** 괄호를 뗀 이름 — 「연중 22주일」 */
  name: string
  page: number
  rubric: string | null
  /** 교회력과 이어 붙일 열쇠. 축일처럼 주차로 정해지지 않는 날은 null */
  key: { season: string; week: number } | null
  /** 가·나·다해, 주간, 전부(주기 구분이 없는 날) */
  cycles: Array<{ cycle: string; texts: string[] }>
}
