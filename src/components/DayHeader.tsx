import { COLOR_NAMES, type ChurchDay } from '../lib/churchCalendar'
import type { DayFeast } from '../lib/observance'
import type { Feast } from '../lib/types'

const RANK_LABEL: Record<Feast['rank'], string> = {
  principal: '대축일', major: '주요축일', feast: '축일', memorial: '기념일',
  festival: '명절', sunday: '주일', ember: '사계재',
}

/** 옮기거나 밀린 축일에 덧붙이는 말 */
function statusNote({ status, other }: DayFeast): string {
  const date = other ? `${Number(other.slice(5, 7))}월 ${Number(other.slice(8))}일` : ''
  if (status === 'moved_in') return `${date}에서 옮겨 지킵니다`
  if (status === 'moved_out') return `${date}로 옮겨 지킵니다`
  if (status === 'commemorated') return '오늘은 기억만 합니다'
  if (status === 'omitted') return '올해는 생략합니다'
  return ''
}

export function formatKoreanDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const weekday = ['일', '월', '화', '수', '목', '금', '토'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
  return `${y}년 ${m}월 ${d}일 ${weekday}요일`
}

export function DayHeader({ day, feasts }: { day: ChurchDay; feasts: DayFeast[] }) {
  return (
    <header className="mb-7">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="inline-block h-2.5 w-2.5 rounded-full"
          style={{ background: 'var(--accent)' }}
        />
        <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
          {formatKoreanDate(day.date)}
        </p>
      </div>

      <h1 className="mt-2.5 text-[2em] leading-tight font-bold">{day.name}</h1>

      <p className="mt-1.5 text-sm" style={{ color: 'var(--ink-muted)' }}>
        {day.seasonName} · {day.colorName}
        {day.alternateColors.length > 0 && (
          <span style={{ color: 'var(--ink-faint)' }}>
            {' '}({day.alternateColors.map((c) => COLOR_NAMES[c]).join(', ')} 가능)
          </span>
        )}
        {' · '}{day.sundayCycle}해 / {day.weekdayCycle}해
      </p>

      {feasts.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {feasts.map((f, i) => (
            <li key={i} className="flex items-baseline gap-2 text-sm">
              <span
                className="shrink-0 rounded-full px-2.5 py-0.5 text-[0.82em]"
                style={{ background: 'var(--paper-raised)', color: 'var(--accent)', boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--accent) 35%, transparent)' }}
              >{RANK_LABEL[f.rank]}</span>
              <span>
              {f.name}
              {f.status !== 'kept' && (
                <span className="ml-1.5" style={{ color: 'var(--ink-faint)' }}>{statusNote(f)}</span>
              )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </header>
  )
}
