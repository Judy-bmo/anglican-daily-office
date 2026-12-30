import type { OfficeBlock } from '../lib/types'

/** 예식문 한 조각 — 성무일과와 감사성찬례가 같은 꼴로 그린다. */
export function OfficeBlockView({ block: b, id, speaking }: {
  block: OfficeBlock
  id: string
  speaking: boolean
}) {
  switch (b.type) {
    case 'title':
      return null
    case 'rubric':
      return (
        <p id={id} className="my-4 text-[0.9em] italic" style={{ color: 'var(--accent)' }}>
          {b.text}
        </p>
      )
    case 'section':
      return (
        <h3 id={id} className="mt-10 mb-3 flex items-baseline gap-2 border-b pb-1 text-[1.05em] font-semibold"
            style={{ borderColor: 'var(--rule)' }}>
          <span className="tabular-nums" style={{ color: 'var(--accent)' }}>{b.n}</span>
          {b.title}
        </h3>
      )
    case 'heading':
      return <p id={id} className="my-2 text-[0.9em]" style={{ color: 'var(--ink-muted)' }}>{b.text}</p>
    case 'versicle':
    case 'response':
      return (
        <p id={id} className={`prayer-text versicle-pair my-1.5 flex gap-2.5 ${speaking ? 'speaking' : ''}`}>
          <span aria-hidden className="shrink-0" style={{ color: 'var(--accent)' }}>{b.marker}</span>
          <span className={`whitespace-pre-line ${b.type === 'response' ? 'font-medium' : ''}`}>{b.text}</span>
        </p>
      )
    case 'verse':
      return (
        <p id={id} className={`prayer-text my-1 flex gap-3 ${speaking ? 'speaking' : ''}`}>
          <span className="shrink-0 pt-1 text-xs tabular-nums" style={{ color: 'var(--ink-faint)', minWidth: '1.9rem', textAlign: 'right' }}>
            {b.n}
          </span>
          <span>{b.text}</span>
        </p>
      )
    default: {
      // 송가는 행마다 줄이 바뀌므로, 짧은 행이면 간격을 좁혀 한 덩어리로 읽히게 한다
      const short = (b.text ?? '').length < 40
      return (
        <p
          id={id}
          className={`prayer-text ${short ? 'verse-line my-0.5' : 'my-2'} ${speaking ? 'speaking' : ''}`}
        >
          {b.text}
        </p>
      )
    }
  }
}
