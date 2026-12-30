import { useEffect, useMemo, useState } from 'react'
import { formatKoreanDate } from '../components/DayHeader'
import { OfficeBlockView } from '../components/OfficeBlockView'
import { TtsBar } from '../components/TtsBar'
import type { ChurchDay } from '../lib/churchCalendar'
import { loadEucharist } from '../lib/data'
import {
  composeEucharist, defaultPostCommunion, properFor, takesPreface, type EucharistChoice,
} from '../lib/eucharist'
import { officePrintTitle, printWithTitle } from '../lib/print'
import { speechText } from '../lib/tts'
import type { EucharistDoc, Feast, ProperItem } from '../lib/types'

interface Props {
  day: ChurchDay
  feasts: Feast[]
  speechRate: number
  onBack: () => void
}

export function EucharistPage(props: Props) {
  const [doc, setDoc] = useState<EucharistDoc | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    loadEucharist()
      .then((d) => alive && setDoc(d))
      .catch((e: Error) => alive && setError(e.message))
    return () => { alive = false }
  }, [])

  if (!doc) {
    return (
      <div>
        <BackButton onBack={props.onBack} />
        <p style={{ color: 'var(--ink-faint)' }}>{error ?? '불러오는 중…'}</p>
      </div>
    )
  }
  return <Eucharist {...props} doc={doc} />
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button className="tap -ml-2 px-2 text-sm" style={{ color: 'var(--ink-muted)' }} onClick={onBack}>
      ← 오늘
    </button>
  )
}

const itemLabel = (x: ProperItem, i: number) => `${i + 1}) ${x.label ?? `${x.text.slice(0, 28)}…`}`

function Eucharist({ doc, day, feasts, speechRate, onBack }: Props & { doc: EucharistDoc }) {
  const suggested = useMemo(() => {
    const name = properFor(day, feasts)
    return doc.propers.findIndex((p) => p.name === name)
  }, [doc, day, feasts])
  const [choice, setChoice] = useState<EucharistChoice>(() => ({
    prayer: 0, proper: suggested, preface: 0, postCommunion: defaultPostCommunion(doc, suggested),
  }))
  const [speakingId, setSpeakingId] = useState<string | null>(null)

  const blocks = useMemo(() => composeEucharist(doc, choice), [doc, choice])
  const chunks = useMemo(
    () => blocks
      .map((b, i) => ({ id: `euc-${i}`, text: speechText(b.text ?? b.title ?? '') }))
      .filter((c) => c.text),
    [blocks],
  )
  const proper = doc.propers[choice.proper]
  const groups = [...new Set(doc.propers.map((p) => p.group))]
  const hasPreface = takesPreface(doc, choice.prayer)

  const select = (
    id: string, label: string, value: number, onChange: (v: number) => void, options: React.ReactNode,
  ) => (
    <label className="block text-sm" htmlFor={id}>
      <span className="mb-1 block" style={{ color: 'var(--ink-muted)' }}>{label}</span>
      <select
        id={id}
        className="tap w-full min-w-0 rounded-lg border px-3 py-2 text-sm"
        style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)', color: 'var(--ink)' }}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      >{options}</select>
    </label>
  )

  return (
    <div>
      <div className="no-print mb-5 flex items-center justify-between">
        <BackButton onBack={onBack} />
        <button
          className="tap px-2 text-sm" style={{ color: 'var(--ink-muted)' }}
          onClick={() => printWithTitle(officePrintTitle(day, doc.title))}
        >인쇄 · PDF</button>
      </div>

      <header className="mb-6">
        <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
          {formatKoreanDate(day.date)} · {day.name}
        </p>
        <h1 className="mt-1 text-[1.7em] font-semibold">{doc.title}</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--ink-muted)' }}>
          성찬기도부터 영성체 후 기도까지
        </p>
      </header>

      <section className="no-print mb-7 grid gap-3 rounded-2xl border p-5" style={{ borderColor: 'var(--rule)' }}>
        {select('euc-prayer', '성찬기도', choice.prayer,
          (prayer) => setChoice((c) => ({ ...c, prayer })),
          doc.prayers.map((p, i) => <option key={p.n} value={i}>{p.title}</option>))}
        {select('euc-proper', '절기 · 축일', choice.proper,
          (i) => setChoice((c) => ({
            ...c, proper: i, preface: 0, postCommunion: defaultPostCommunion(doc, i),
          })),
          <>
            <option value={-1}>고르지 않음</option>
            {groups.map((g) => (
              <optgroup key={g} label={g}>
                {doc.propers.map((p, i) => p.group === g && (
                  <option key={p.name} value={i}>{p.name}{i === suggested ? ' (오늘)' : ''}</option>
                ))}
              </optgroup>
            ))}
          </>)}
        {suggested < 0 && (
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>이날은 기도서에 정해진 특정문이 없습니다.</p>
        )}
        {proper && hasPreface && proper.prefaces.items.length > 1
          && select('euc-preface', '감사서문 특송', choice.preface,
            (preface) => setChoice((c) => ({ ...c, preface })),
            proper.prefaces.items.map((x, i) => <option key={i} value={i}>{itemLabel(x, i)}</option>))}
        {!hasPreface && (
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>이 양식에는 절기 특송을 넣는 자리가 없습니다.</p>
        )}
        {proper && select('euc-post', '영성체 후 기도', choice.postCommunion,
          (postCommunion) => setChoice((c) => ({ ...c, postCommunion })),
          <>
            <option value={-1}>기본 기도 (260쪽)</option>
            {proper.postCommunions.items.map((x, i) => <option key={i} value={i}>{itemLabel(x, i)}</option>)}
          </>)}
      </section>

      <div className="mb-7">
        {/* 고른 것이 바뀌면 읽던 자리도 달라지므로 낭독을 새로 시작한다 */}
        <TtsBar key={JSON.stringify(choice)} chunks={chunks} rate={speechRate} onSpeaking={setSpeakingId} />
      </div>

      <article>
        {blocks.map((b, i) => (
          <OfficeBlockView key={i} block={b} id={`euc-${i}`} speaking={speakingId === `euc-${i}`} />
        ))}
      </article>

      <p className="mt-10 text-xs" style={{ color: 'var(--ink-faint)' }}>
        「대한성공회 기도서」(2004) {doc.pages[0]}–{doc.pages[1]}쪽
        {proper && ` · 특정문 「${proper.name}」 ${hasPreface ? `${proper.prefaces.page}, ` : ''}${proper.postCommunions.page}쪽`}
        {proper && choice.postCommunion >= 0 && '. 절기별 영성체 후 기도에는 책에 맺음말이 인쇄되어 있지 않습니다.'}
      </p>
    </div>
  )
}
