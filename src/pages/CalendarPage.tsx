import { useMemo, useRef, useState } from 'react'
import {
  addDays, isoDate, liturgicalYearStart, parseIso,
  sundayCycleOf, utc, weekdayCycleOf,
} from '../lib/churchCalendar'
import { resolveDaily, type Daily } from '../lib/daily'
import { psalmList, readingRows, type OfficeLectionary } from '../lib/lectionary'
import type { DayFeast } from '../lib/observance'
import { SEASON_COLORS } from '../lib/theme'

const DOW = ['일', '월', '화', '수', '목', '금', '토']

/** 열 머리글이나 옆칸에 요일이 이미 있으므로 덜어 낸다 — "연중 18주 월요일" → "연중 18주". "성 토요일"은 그날의 이름이다 */
const stripWeekday = (name: string) => (name === '성 토요일' ? name : name.replace(/\s*[월화수목금토]요일$/, ''))

/** 같은 주인지 견주는 열쇠 — "연중 18주일"과 "연중 18주 월요일"은 같은 주다 */
const weekKey = (name: string) => stripWeekday(name).replace(/주일$/, '주')
import { monthPrintTitle, printWithTitle } from '../lib/print'
import type { AppData } from '../lib/useApp'

/** 목록 한 줄에 적는 독서. 아침, 저녁, 전일로 나뉘는 것만 이름을 붙인다 */
const listReadings = (lect: OfficeLectionary) => {
  const rows = readingRows(lect)
  const daily = rows.filter(([name]) => !/아침|저녁|전일/.test(name)).map(([, text]) => text)
  const named = rows.filter(([name]) => /아침|저녁|전일/.test(name)).map(([name, text]) => `${name} ${text}`)
  return [daily.join(' / '), ...named].filter(Boolean).join(' · ')
}

const isBig = (f?: DayFeast) => f?.rank === 'principal' || f?.rank === 'major' || f?.rank === 'festival'
const originDay = (f: DayFeast) => Number(f.other!.slice(8))

interface Props {
  date: string
  data: AppData
  onPick: (date: string) => void
}

/** 달력에서 지난 날·앞날의 교회력과 독서를 미리 본다. 날짜를 누르면 그날 화면으로 간다. */
export function CalendarPage({ date, data, onPick }: Props) {
  const [cursor, setCursor] = useState(() => date.slice(0, 7))
  const [mode, setMode] = useState<'grid' | 'list'>('grid')
  const [year, month] = cursor.split('-').map(Number)

  /** 그 달의 하루하루 — 옮긴 축일과 전례색까지 정한 것 */
  const days = useMemo(() => {
    const first = utc(year, month, 1)
    const last = new Date(Date.UTC(year, month, 0))
    const out: Array<Daily & { iso: string }> = []
    for (let d = first; d <= last; d = addDays(d, 1)) out.push({ iso: isoDate(d), ...resolveDaily(data, isoDate(d)) })
    return out
  }, [year, month, data])

  const selected = useMemo(() => resolveDaily(data, date), [data, date])

  /** 날짜 → 달력에 적을 축일. 옮겨 간 축일은 옮긴 날에 적는다 */
  const feastByDay = useMemo(() => {
    const m = new Map<number, DayFeast>()
    for (const { iso, official, feasts } of days) {
      const f = official ?? feasts.find((x) => x.status !== 'moved_out' && x.status !== 'omitted')
      if (f) m.set(Number(iso.slice(8)), f)
    }
    return m
  }, [days])

  /** 목록에 적어 줄 이번 달 대축일·주요축일 */
  const monthFeasts = useMemo(
    () => days.flatMap(({ iso, feasts }) => feasts
      .filter((f) => isBig(f) && f.status !== 'moved_out')
      .map((f) => ({ ...f, day: Number(iso.slice(8)) }))),
    [days],
  )

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(year, month - 1 + delta, 1))
    setCursor(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`)
  }

  const selectedFeast = useMemo(() => {
    const [, mm, dd] = date.split('-').map(Number)
    return mm === month ? feastByDay.get(dd) : undefined
  }, [date, month, feastByDay])

  const printRef = useRef<HTMLDivElement>(null)

  const lead = parseIso(days[0].iso).getUTCDay()

  // 그 달 한가운데를 기준으로 독서 주기를 적어 둔다
  const cycle = useMemo(() => {
    const y = liturgicalYearStart(parseIso(`${cursor}-15`))
    return { sunday: sundayCycleOf(y), weekday: weekdayCycleOf(y) }
  }, [cursor])

  // 인쇄용 달력: 주 단위로 칸을 채우고, 앞뒤 빈칸은 null로 둔다
  const weeks = useMemo(() => {
    const cells: Array<(typeof days)[number] | null> = [
      ...Array.from({ length: lead }, () => null), ...days,
    ]
    while (cells.length % 7) cells.push(null)
    return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
  }, [days, lead])

  return (
    <div>
      <div className="no-print">
      <div className="mb-5 flex items-center justify-between">
        <button className="tap px-3" style={{ color: 'var(--ink-muted)' }} onClick={() => shiftMonth(-1)}>←</button>
        <h1 className="text-[1.3em] font-semibold">{year}년 {month}월</h1>
        <button className="tap px-3" style={{ color: 'var(--ink-muted)' }} onClick={() => shiftMonth(1)}>→</button>
      </div>

      {/* 보기 전환은 왼쪽에 묶고 인쇄는 오른쪽에 따로 둔다 — 좁은 화면에서도 한 줄에 들어간다 */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="flex gap-2">
          {(['grid', 'list'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className="tap shrink-0 whitespace-nowrap rounded-full px-4 py-1.5"
              style={mode === m
                ? { background: 'var(--accent)', color: 'var(--paper)' }
                : { border: '1px solid var(--rule)', color: 'var(--ink-muted)' }}
            >{m === 'grid' ? '달력' : '독서 목록'}</button>
          ))}
        </div>
        <button
          className="tap shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5"
          style={{ borderColor: 'var(--rule)', color: 'var(--ink-muted)' }}
          aria-label={mode === 'grid'
            ? '이번 달 독서를 달력 모양으로 인쇄'
            : '이번 달 독서를 날짜별 목록으로 인쇄'}
          // 달력 표는 종이를 눕혀야 칸이 살고, 목록은 세로로 똑바로 들어간다
          onClick={() => printWithTitle(
            monthPrintTitle(cursor),
            mode === 'grid'
              ? { landscape: printRef.current }
              : { fitPortrait: printRef.current },
          )}
        >인쇄 · PDF</button>
      </div>

      {mode === 'grid' ? (
        <>
          <div className="mb-1 grid grid-cols-7 text-center text-xs" style={{ color: 'var(--ink-faint)' }}>
            {DOW.map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: lead }, (_, i) => <div key={`pad-${i}`} />)}
            {days.map(({ iso, day }) => {
              const c = SEASON_COLORS[day.color]
              const isSelected = iso === date
              const dd = Number(iso.slice(8))
              const feast = feastByDay.get(dd)
              // 대축일·주요축일은 점을 키우고 날짜를 굵게 해 눈에 띄게 한다
              const big = isBig(feast)
              return (
                <button
                  key={iso}
                  onClick={() => onPick(iso)}
                  className="tap-y flex flex-col items-center rounded-xl py-2 text-sm"
                  aria-label={`${iso} ${day.name}${feast ? ` · ${feast.name}` : ''}`}
                  aria-current={isSelected ? 'date' : undefined}
                  style={{
                    background: isSelected ? 'var(--accent-soft)' : 'transparent',
                    outline: isSelected ? '1px solid var(--accent)' : 'none',
                  }}
                >
                  {/* 축일은 붉은 글씨로 적는다. 대축일·주요축일은 더 짙고 굵게. */}
                  <span
                    className="tabular-nums"
                    style={feast
                      ? {
                          color: big ? 'var(--feast-strong)' : 'var(--feast)',
                          fontWeight: big ? 600 : 400,
                        }
                      : undefined}
                  >{dd}</span>
                  <span
                    aria-hidden
                    className="mt-1 rounded-full"
                    style={{
                      background: document.documentElement.dataset.theme === 'dark' ? c.dark : c.light,
                      width: '0.375rem',
                      height: '0.375rem',
                    }}
                  />
                </button>
              )
            })}
          </div>
        </>
      ) : (
        <ul className="space-y-4">
          {days.map(({ iso, day, lectionary: lect }) => {
            return (
              <li key={iso} className="office-section border-b pb-3" style={{ borderColor: 'var(--rule)' }}>
                <button className="text-left" onClick={() => onPick(iso)}>
                  <p className="text-sm">
                    <span className="tabular-nums" style={{ color: 'var(--ink-faint)' }}>{Number(iso.slice(8))}일</span>
                    <span className="ml-2">{day.name}</span>
                  </p>
                </button>
                {lect && (
                  <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
                    시편 {psalmList(lect.morningPsalms)}
                    <span style={{ color: 'var(--ink-faint)' }}> ✛ </span>
                    {psalmList(lect.eveningPsalms)}
                    {' · '}
                    {listReadings(lect)}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <p className="mt-6 text-sm" style={{ color: 'var(--ink-muted)' }}>
        고른 날: {date} · {selected.day.name}
        {selectedFeast && (
          <span style={{ color: 'var(--feast-strong)' }}> · {selectedFeast.name}</span>
        )}
      </p>
      <p className="mt-1 text-sm" style={{ color: 'var(--ink-faint)' }}>
        날짜를 누르면 그날 성무일과로 갑니다
      </p>
      <p className="mt-1 text-sm" style={{ color: 'var(--ink-faint)' }}>
        인쇄하면 지금 보고 있는 모양 그대로 나옵니다 —
        달력은 가로로, 독서 목록은 세로로 인쇄됩니다
      </p>

      {mode === 'grid' && (
        <section className="mt-6 border-t pt-4" style={{ borderColor: 'var(--rule)' }}>
          <p className="mb-3 text-xs" style={{ color: 'var(--ink-faint)' }}>
            날짜 아래 점은 그날의 전례색입니다. 축일은 예로부터 붉은 글씨로 적었기에
            같은 방식으로 표시했고, 대축일·주요축일은 더 짙고 굵게 적었습니다.
          </p>
          {monthFeasts.length > 0 && (
            <ul className="space-y-1 text-sm">
              {monthFeasts.map((f) => (
                <li key={`${f.day}-${f.name}`} className="flex gap-3">
                  <span
                    className="shrink-0 tabular-nums"
                    style={{ color: 'var(--feast-strong)', fontWeight: 600, minWidth: '2.4rem' }}
                  >{f.day}일</span>
                  <span>
                    {f.name}
                    {f.other && (
                      <span style={{ color: 'var(--ink-faint)' }}> {f.month}월 {originDay(f)}일에서 옮김</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      </div>

      {/* 인쇄용 — 달력 모양으로 그 달의 독서를 한눈에 */}
      <div className="print-only" ref={printRef}>
        <div className="month-head">
          <h1 className="month-title">{year}년 {month}월 성무일과 독서</h1>
          <p className="month-legend">
            <b>시</b> 시편(아침 ✛ 저녁) · <b>구</b> 구약 · <b>서</b> 서신 · <b>복</b> 복음 · <b>아</b> 아침 · <b>저</b> 저녁 · <b>전</b> 전일 저녁
            <span className="bar">│</span>
            평일 독서 <b>{cycle.sunday}해 / {cycle.weekday}해</b>
            <span className="bar">│</span>
            왼쪽 띠는 전례색 · 붉은 글씨는 대축일·주요축일
          </p>
        </div>
        {mode === 'grid' ? (<>
        <table className="month-grid">
          <thead>
            <tr>{DOW.map((d) => <th key={d}>{d}</th>)}</tr>
          </thead>
          <tbody>
            {weeks.map((week, wi) => (
              <tr key={wi}>
                {week.map((cell, ci) => {
                  if (!cell) return <td key={ci} className="empty" />
                  const lect = cell.lectionary
                  const dd = Number(cell.iso.slice(8))
                  const cellFeast = feastByDay.get(dd)
                  const feast = cellFeast?.rank === 'memorial' ? undefined : cellFeast
                  const majorFeast = isBig(feast)
                  // 한 줄은 곧 한 주이므로 절기 이름을 일곱 번 되풀이할 까닭이 없다.
                  // 왼쪽 칸과 달라질 때만 적어 준다 (성탄 무렵처럼 주 안에서 바뀌는 때도 있다).
                  const season = stripWeekday(cell.day.name)
                  const prev = ci > 0 ? week[ci - 1] : null
                  const showSeason = !prev || weekKey(prev.day.name) !== weekKey(cell.day.name)
                  const readings = readingRows(lect)
                  return (
                    <td
                      key={ci}
                      className={[cell.day.isSunday && 'sunday', majorFeast && 'major']
                        .filter(Boolean).join(' ') || undefined}
                      style={{ borderLeft: `1.2mm solid ${SEASON_COLORS[cell.day.color].light}` }}
                    >
                      <div className="cell-head">
                        <span className="date">{dd}</span>
                        {showSeason && <span className="season">{season}</span>}
                      </div>
                      {/* 칸이 좁으므로 축일은 이름만 적는다 (괄호 안 설명은 덜어 낸다) */}
                      {feast && (
                        <div className={`cell-feast cell-feast--${majorFeast ? 'major' : 'minor'}`}>
                          {feast.name.replace(/\s*\(.*$/, '')}
                        </div>
                      )}
                      {lect && (
                        <>
                          <div className="cell-line cell-psalms">
                            <span className="tag">시</span>
                            <span className="ref">
                              {psalmList(lect.morningPsalms)}
                              {' ✛ '}
                              {psalmList(lect.eveningPsalms)}
                            </span>
                          </div>
                          {readings.map(([name, ref]) => (
                            <div className="cell-line" key={name}>
                              <span className="tag">{name[0]}</span>
                              <span className="ref">{ref}</span>
                            </div>
                          ))}
                        </>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        </>) : (<>
        <div className="month-list">
          {days.map(({ iso, day, lectionary: lect }) => {
            const dd = Number(iso.slice(8))
            const feast = feastByDay.get(dd)
            const majorFeast = isBig(feast)
            const readings = readingRows(lect)
            return (
              <div
                key={iso}
                className={['day', day.isSunday && 'sunday', majorFeast && 'major']
                  .filter(Boolean).join(' ')}
                style={{ borderLeftColor: SEASON_COLORS[day.color].light }}
              >
                <div className="day-head">
                  <span className="date">{dd}</span>
                  <span className="dow">{DOW[parseIso(iso).getUTCDay()]}</span>
                  <span className="season">{stripWeekday(day.name)}</span>
                </div>
                {feast && (
                  <div className={`cell-feast cell-feast--${majorFeast ? 'major' : 'minor'}`}>
                    {feast.name.replace(/\s*\(.*$/, '')}
                  </div>
                )}
                {lect && (
                  <>
                    <div className="cell-line cell-psalms">
                      <span className="tag">시</span>
                      <span className="ref">
                        {psalmList(lect.morningPsalms)}
                        {' ✛ '}
                        {psalmList(lect.eveningPsalms)}
                      </span>
                    </div>
                    {readings.map(([name, ref]) => (
                      <div className="cell-line" key={name}>
                        <span className="tag">{name[0]}</span>
                        <span className="ref">{ref}</span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )
          })}
        </div>
        </>)}
      </div>
    </div>
  )
}
