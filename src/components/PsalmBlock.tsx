import type { Psalm } from '../lib/types'
import { versePlace, type PsalmSpec } from '../lib/lectionary'
import type { LiturgicalColor } from '../lib/churchCalendar'
import { Selectable } from './Selectable'

interface Props {
  spec: PsalmSpec
  psalm?: Psalm
  color: LiturgicalColor
  showGloria?: boolean
}

export function PsalmBlock({ spec, psalm, color, showGloria = true }: Props) {
  const label = spec.verses ? `시편 ${spec.number}:${spec.verses}` : `시편 ${spec.number}편`
  if (!psalm) {
    return <p className="text-sm" style={{ color: 'var(--ink-faint)' }}>{label} — 본문을 찾지 못했습니다.</p>
  }

  // ¶ 는 앞 절을 두 절로 나눈 표시이므로 앞 절의 범위를 따른다
  const verses: Array<(typeof psalm.verses)[number] & { optional?: boolean }> = []
  let last: ReturnType<typeof versePlace> = 'out'
  for (const v of psalm.verses) {
    if (v.part) continue                  // 낭송 구분 표시는 절이 아니다
    if (v.n !== '¶') last = versePlace(v.n, spec.verses)
    if (last !== 'out') verses.push({ ...v, optional: last === 'optional' })
  }

  // 즐겨찾기·공유카드에도 절 번호가 함께 남도록 한다
  const plain = verses.map((v) => `${v.n ?? ''} ${v.text ?? ''}`.trim()).join('\n')

  return (
    <section className="office-section mb-7">
      <h4 className="mb-2.5 font-semibold" style={{ color: 'var(--accent)' }}>
        {label}
        {spec.optional && <span className="ml-2 font-sans text-sm font-normal" style={{ color: 'var(--ink-faint)' }}>(선택)</span>}
        {spec.alternative && <span className="ml-2 font-sans text-sm font-normal" style={{ color: 'var(--ink-faint)' }}>(또는)</span>}
        {verses.some((v) => v.optional) && (
          <span className="ml-2 font-sans text-xs font-normal" style={{ color: 'var(--ink-faint)' }}>괄호 안의 절은 생략할 수 있습니다</span>
        )}
      </h4>
      <Selectable reference={label} text={plain} type="psalm" color={color}>
        {/* 번호만 왼쪽 좁은 칸에 걸어 두고, 본문은 첫 줄과 이어지는 줄이
            모두 같은 자리에서 시작하게 한다(매달림 들여쓰기). */}
        <ol className="prayer-text space-y-2 print:space-y-1.5">
          {verses.map((v, i) => (
            <li key={i} className="flex gap-1.5" style={v.optional ? { color: 'var(--ink-muted)' } : undefined}>
              <span
                className="shrink-0 pt-[0.15em] text-[0.75em] tabular-nums"
                style={{ color: 'var(--ink-faint)', minWidth: '1.7em', textAlign: 'right' }}
                aria-hidden={v.n === '¶'}
              >{v.n === '¶' ? '¶' : v.n}</span>
              <span className="min-w-0 flex-1">{v.text}</span>
            </li>
          ))}
        </ol>
      </Selectable>
      {showGloria && psalm.gloria && (
        <p className="prayer-text mt-3" style={{ color: 'var(--ink-muted)' }}>
          <span style={{ color: 'var(--accent)' }}>◎ </span>{psalm.gloria}
        </p>
      )}
    </section>
  )
}
