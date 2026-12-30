/**
 * 감사성찬례 1형식 — 그날의 특정문을 고르고, 고른 것으로 예식문을 엮는다.
 *
 * 기도서는 성찬기도 네 양식 가운데 하나를 쓰고, 「여기에서 절기에 따른 특송을 드린다」와
 * 「아래의 기도나 절기에 맞는 다른 영성체 후 기도를 선택한다」는 자리에 269~306쪽의
 * 특정문을 끼우게 한다.
 */
import { ascensionDay, addDays, parseIso, type ChurchDay } from './churchCalendar'
import type { EucharistDoc, Feast, OfficeBlock } from './types'

const SPECIAL: Record<string, string> = {
  '공현일': '공현일부터 주의 세례까지',
  '주의 세례': '공현일부터 주의 세례까지',
  '삼위일체주일': '삼위일체주일',
  '그리스도의 성체일': '그리스도의 성체일/성체성사',
  '성 목요일(성체제정일)': '성체제정일',
}

/** 날짜가 고정된 축일의 특정문. 주님의 축일처럼 따로 정해 두지 않은 날은 undefined. */
function properOfFeast(f: Feast): string | undefined {
  if (f.name === '모든 성인의 날') return '모든 성인의 날'
  if (f.name === '모든 별세자의 날') return '별세성찬례'
  if (f.rank !== 'major') return undefined
  // 「성모수태고지는 성탄절 특정문을 사용한다」 (292쪽)
  if (f.name === '성모 수태고지') return '성탄일부터 공현일 전까지'
  if (/^성모 /.test(f.name)) return '성모 마리아 축일'
  const bare = f.name.replace(/\(.*$/, '')
  if (bare.includes('사도') || f.name.includes('복음사가')) return '사도, 복음사가 축일 및 서품식'
  if (/천사/.test(bare)) return undefined
  if (/^성 |어린이들의 순교/.test(bare)) return '성인축일'
  return undefined
}

function properOfSeason(day: ChurchDay): string | null {
  switch (day.season) {
    case 'advent': return '대림 1주부터 성탄일 전까지'
    case 'christmas':
      return day.date.slice(5) >= '01-06' && day.date.slice(5) < '02-01'
        ? '공현일부터 주의 세례까지' : '성탄일부터 공현일 전까지'
    case 'lent':
      return (day.week ?? 0) >= 4 ? '사순 4주부터 성주간 수요일까지' : '재의 수요일부터 사순 3주까지'
    // 성 금요일과 성 토요일에는 책이 정해 둔 특정문이 없다
    case 'holyweek': return day.weekday <= 3 ? '사순 4주부터 성주간 수요일까지' : null
    case 'easter': {
      const ascension = ascensionDay(Number(day.date.slice(0, 4)))
      const date = parseIso(day.date)
      if (date < ascension) return '부활일부터 승천일 전까지'
      return date <= addDays(ascension, 3)
        ? '승천일부터 승천 후 주일까지' : '승천후주일 다음부터 성령강림주일까지'
    }
    default: return '연중주일'
  }
}

/** 그날 쓸 특정문의 이름. 정해진 것이 없으면 null. */
export function properFor(day: ChurchDay, feasts: Feast[]): string | null {
  const special = SPECIAL[day.principalFeast ?? ''] ?? SPECIAL[day.name]
  if (special) return special
  // 주일과 성주간, 부활 첫 주간, 이동 대축일에는 고정 축일보다 그날의 전례가 앞선다
  const seasonFirst = day.isSunday || day.principalFeast || day.season === 'holyweek'
    || (day.season === 'easter' && day.week === 1)
  const fixed = feasts.map((f) => ({ f, name: properOfFeast(f) })).filter((x) => x.name)
  const allSaints = fixed.find((x) => x.f.rank === 'principal')
  if (allSaints) return allSaints.name!
  if (!seasonFirst && fixed.length) return fixed[0].name!
  return properOfSeason(day)
}

export interface EucharistChoice {
  /** 성찬기도 양식 (순번) */
  prayer: number
  /** 특정문 (순번). -1이면 쓰지 않는다 */
  proper: number
  preface: number
  /** 영성체 후 기도. -1이면 260쪽에 실린 기본 기도 */
  postCommunion: number
}

/** 절기를 고르면 그 절기의 것을 쓰고, 주제별로 열 가지가 실린 연중주일만 기본 기도로 둔다. */
export function defaultPostCommunion(doc: EucharistDoc, proper: number): number {
  const p = doc.propers[proper]
  return !p || p.name === '연중주일' ? -1 : 0
}

export const PREFACE_RUBRIC = '여기에서 절기에 따른 특송을 드린다.'

/** 고른 양식에 특송 자리가 있는가 — 4양식에는 없다 */
export const takesPreface = (doc: EucharistDoc, prayer: number) =>
  doc.prayers[prayer].blocks.some((b) => b.text === PREFACE_RUBRIC)

/** 고른 것으로 예식문을 엮는다. 화면과 낭독이 같은 목록을 쓴다. */
export function composeEucharist(doc: EucharistDoc, c: EucharistChoice): OfficeBlock[] {
  const prayer = doc.prayers[c.prayer]
  const proper = doc.propers[c.proper]
  const out: OfficeBlock[] = [
    doc.heading, { type: 'heading', text: prayer.title, page: prayer.page },
  ]
  for (const b of prayer.blocks) {
    out.push(b)
    if (b.text === PREFACE_RUBRIC && proper) {
      out.push({ type: 'text', text: proper.prefaces.items[c.preface].text, page: proper.prefaces.page })
    }
  }
  for (const s of doc.sections) {
    for (const b of s.blocks) {
      const isDefaultPrayer = s.n === 19 && b.type === 'text'
      out.push(isDefaultPrayer && proper && c.postCommunion >= 0
        ? {
            type: 'text', page: proper.postCommunions.page,
            text: proper.postCommunions.items[c.postCommunion].text,
          }
        : b)
    }
  }
  return out
}
