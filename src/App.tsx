import { useCallback, useEffect, useMemo, useState } from 'react'
import { addDays, isoDate, parseIso, toUtcDay } from './lib/churchCalendar'
import { useAppData, useDay, useRecords, useSeasonColor, useSettings } from './lib/useApp'
import { Icon, type IconName } from './components/Icon'
import { InstallPrompt } from './components/InstallPrompt'
import { TodayPage } from './pages/TodayPage'
import { OfficePage } from './pages/OfficePage'
import { CalendarPage } from './pages/CalendarPage'
import { FavoritesPage } from './pages/FavoritesPage'
import { GuidePage } from './pages/GuidePage'
import { SettingsPage } from './pages/SettingsPage'
import type { OfficeId } from './lib/types'

type View = 'today' | 'office' | 'guide' | 'calendar' | 'favorites' | 'settings'

const NAV: Array<{ id: View; label: string; icon: IconName }> = [
  { id: 'today', label: '오늘', icon: 'book' },
  { id: 'calendar', label: '달력', icon: 'calendar' },
  { id: 'favorites', label: '즐겨찾기', icon: 'star' },
  { id: 'settings', label: '설정', icon: 'sliders' },
]

export default function App() {
  const { data, error } = useAppData()
  const { settings, update, ready } = useSettings()
  const today = isoDate(toUtcDay(new Date()))
  const [date, setDate] = useState(today)
  const [view, setView] = useState<View>('today')
  const [office, setOffice] = useState<OfficeId>('morning')

  const daily = useDay(date, data)
  const { todays, streak, toggle } = useRecords(date, settings.streakThreshold)
  useSeasonColor(daily?.day.color)

  const fontSize = { fontScale: settings.fontScale, onFontScale: (fontScale: number) => update({ fontScale }) }

  const doc = useMemo(() => data?.offices.find((o) => o.office === office), [data, office])

  const shiftDay = useCallback((delta: number) => {
    setDate((d) => isoDate(addDays(parseIso(d), delta)))
  }, [])

  // 알림: 앱이 열려 있는 동안 정해진 시각에 알려 준다.
  useEffect(() => {
    if (!ready || !('Notification' in window) || Notification.permission !== 'granted') return
    const fired = new Set<string>()
    const id = window.setInterval(() => {
      const now = new Date()
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      for (const [key, time] of Object.entries(settings.reminders)) {
        const tag = `${isoDate(toUtcDay(now))}-${key}`
        if (time === hhmm && !fired.has(tag)) {
          fired.add(tag)
          const label = { morning: '아침기도', noon: '낮기도', evening: '저녁기도', night: '밤기도' }[key as OfficeId]
          new Notification('성무일과', { body: `${label} 시간입니다.`, tag })
        }
      }
    }, 30_000)
    return () => window.clearInterval(id)
  }, [settings.reminders, ready])

  if (error) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="mb-3 text-xl">데이터를 불러오지 못했습니다</h1>
        <p style={{ color: 'var(--ink-muted)' }}>{error}</p>
      </main>
    )
  }

  if (!data || !daily || !ready) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16" aria-busy="true">
        <p style={{ color: 'var(--ink-faint)' }}>불러오는 중…</p>
      </main>
    )
  }

  const pendingToday = date === today && todays.size < settings.streakThreshold

  return (
    <div className={`min-h-dvh pb-32 ${view === 'today' ? 'season-wash' : ''}`}>
      <InstallPrompt />
      <main key={view} className="fade-in mx-auto max-w-2xl px-5 pt-8">
        {view === 'today' && (
          <TodayPage
            daily={daily}
            completed={todays} streak={streak} threshold={settings.streakThreshold}
            isToday={date === today}
            onOpen={(o) => { setOffice(o); setView('office') }}
            onShiftDay={shiftDay}
            onGuide={() => { setView('guide'); window.scrollTo(0, 0) }}
          />
        )}
        {view === 'office' && doc && (
          <OfficePage
            doc={doc} daily={daily} data={data}
            showBibleText={settings.showBibleText} speechRate={settings.speechRate}
            completed={todays.has(office)}
            onToggleComplete={() => toggle(office)}
            onBack={() => setView('today')}
            {...fontSize}
          />
        )}
        {view === 'guide' && <GuidePage onBack={() => setView('today')} {...fontSize} />}
        {view === 'calendar' && (
          <CalendarPage date={date} data={data} onPick={(d) => { setDate(d); setView('today') }} />
        )}
        {view === 'favorites' && <FavoritesPage color={daily.day.color} {...fontSize} />}
        {view === 'settings' && <SettingsPage settings={settings} update={update} />}
      </main>

      <nav
        className="no-print fixed inset-x-0 bottom-0 border-t pb-[env(safe-area-inset-bottom)]"
        style={{ borderColor: 'color-mix(in srgb, var(--control) 45%, transparent)', background: 'var(--bar)' }}
        aria-label="주요 화면"
      >
        <ul className="mx-auto flex max-w-2xl">
          {NAV.map((n) => {
            const active = view === n.id || (n.id === 'today' && (view === 'office' || view === 'guide'))
            return (
              <li key={n.id} className="flex-1">
                <button
                  onClick={() => setView(n.id)}
                  aria-current={active ? 'page' : undefined}
                  className="tap flex w-full flex-col items-center gap-0.5 pt-2 pb-2.5 text-xs"
                  style={{ color: active ? 'var(--accent)' : 'var(--ink-muted)', fontWeight: active ? 700 : undefined }}
                >
                  <span
                    className="relative grid h-8 w-14 place-items-center rounded-full transition-colors"
                    style={active ? { background: 'var(--accent)', color: 'var(--paper)' } : undefined}
                  >
                    <Icon name={n.icon} size="22px" />
                    {n.id === 'today' && pendingToday && !active && (
                      <span className="absolute top-0.5 right-3 h-2 w-2 rounded-full" style={{ background: 'var(--accent)' }} />
                    )}
                  </span>
                  {n.label}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
