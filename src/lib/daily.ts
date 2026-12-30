/** 하루에 필요한 것을 한데 모은다 — 교회력, 축일, 정과, 전일 */
import { addDays, isoDate, parseIso } from './churchCalendar'
import { resolveLectionary, type LectionaryIndex, type OfficeLectionary } from './lectionary'
import { observe, type Observance } from './observance'
import type { FeastCalendar } from './types'

export interface Daily extends Observance {
  lectionary: OfficeLectionary | null
  /** 이튿날이 큰 축일이라 저녁기도에 전일 정과를 쓰면 그 이튿날 */
  eveOf?: Observance
}

export function resolveDaily(data: { calendar: FeastCalendar; lectionary: LectionaryIndex }, iso: string): Daily {
  const today = observe(data.calendar, iso)
  const next = observe(data.calendar, isoDate(addDays(parseIso(iso), 1)))
  const lectionary = resolveLectionary(today.day, data.lectionary, today.official, next)
  return { ...today, lectionary, eveOf: lectionary?.eve && next }
}
