import { Icon } from '../components/Icon'
import { DayHeader } from '../components/DayHeader'
import type { Daily } from '../lib/daily'
import { psalmList, readingRows } from '../lib/lectionary'
import type { OfficeId } from '../lib/types'

const OFFICES: Array<{ id: OfficeId; title: string; when: string; note: string }> = [
  { id: 'morning', title: '아침기도', when: '아침', note: '성서정과에 따른 시편과 독서' },
  { id: 'noon', title: '낮기도', when: '정오 전후', note: '시편과 성서소구를 고를 수 있습니다' },
  { id: 'evening', title: '저녁기도', when: '저녁', note: '성서정과에 따른 시편과 독서' },
  { id: 'night', title: '밤기도', when: '잠자기 전', note: '고정된 시편과 기도' },
]

/** 하루 가운데 지금 시각에 드리는 기도 */
function officeAt(hour: number): OfficeId {
  if (hour < 4 || hour >= 21) return 'night'
  if (hour < 11) return 'morning'
  if (hour < 16) return 'noon'
  return 'evening'
}

interface Props {
  daily: Daily
  completed: Set<string>
  streak: number
  threshold: number
  onOpen: (office: OfficeId) => void
  onShiftDay: (delta: number) => void
  onGuide: () => void
  isToday: boolean
}

export function TodayPage({ daily, completed, streak, threshold, onOpen, onShiftDay, onGuide, isToday }: Props) {
  const { day, feasts, lectionary } = daily
  const current = officeAt(new Date().getHours())
  return (
    <div>
      <nav className="no-print mb-5 flex items-center justify-between text-sm">
        <button className="btn" onClick={() => onShiftDay(-1)}><Icon name="left" size="1.15em" className="-ml-1" />어제</button>
        {!isToday && <span style={{ color: 'var(--accent)' }}>다른 날 보기</span>}
        <button className="btn" onClick={() => onShiftDay(1)}>내일<Icon name="right" size="1.15em" className="-mr-1" /></button>
      </nav>

      <DayHeader day={day} feasts={feasts} />

      {streak > 0 && (
        <p className="mb-6 text-sm" style={{ color: 'var(--accent)' }}>
          🔥 {streak}일째 이어가는 중
          <span className="ml-2" style={{ color: 'var(--ink-faint)' }}>하루 {threshold}개 기준</span>
        </p>
      )}

      <ul className="space-y-3">
        {OFFICES.map((o) => {
          const done = completed.has(o.id)
          // 지금 드릴 기도를 절기색으로 채워 먼저 눈에 들게 한다
          const now = isToday && !done && o.id === current
          return (
            <li key={o.id}>
              <button
                onClick={() => onOpen(o.id)}
                className="card flex w-full items-center gap-4 px-4 py-3.5 text-left transition-transform active:scale-[0.985]"
                style={now ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--paper)' } : undefined}
              >
                <span
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl"
                  style={now ? { background: 'color-mix(in srgb, var(--paper) 18%, transparent)' }
                    : done ? { background: 'var(--accent)', color: 'var(--paper)' }
                    : { background: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <Icon name={done ? 'check' : o.id} size="24px" />
                </span>
                <span className="flex-1">
                  <span className="block title text-[1.18em] leading-snug font-bold">{o.title}</span>
                  <span className="block mt-0.5 text-sm leading-snug" style={now ? { opacity: 0.9 } : { color: 'var(--ink-muted)' }}>{o.when} · {o.note}</span>
                </span>
                <Icon name="right" size="20px" className="opacity-50" />
              </button>
            </li>
          )
        })}
      </ul>

      <button className="no-print btn mt-4" onClick={onGuide}>
        성무일과 지침<Icon name="right" size="1.1em" className="-mr-1" />
      </button>

      {lectionary && (
        <section className="card mt-7 p-5">
          <h2 className="mb-3 font-semibold" style={{ color: 'var(--accent)' }}>오늘의 전례독서</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex gap-3">
              <dt className="w-14 shrink-0" style={{ color: 'var(--ink-faint)' }}>시편</dt>
              <dd>
                아침 {psalmList(lectionary.morningPsalms) || '—'}
                <span style={{ color: 'var(--ink-faint)' }}> ✛ </span>
                저녁 {psalmList(lectionary.eveningPsalms) || '—'}
              </dd>
            </div>
            {readingRows(lectionary).map(([name, text]) => (
              <div className="flex gap-3" key={name}>
                <dt className="w-14 shrink-0" style={{ color: 'var(--ink-faint)' }}>{name}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs" style={{ color: 'var(--ink-faint)' }}>
            기도서 {lectionary.day.page}쪽 「{lectionary.day.label}」
            {lectionary.eve && ` · 저녁 「${lectionary.eve.label}」`}
          </p>
        </section>
      )}
    </div>
  )
}
