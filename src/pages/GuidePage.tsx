import { FontSizeButtons, type FontSizeProps } from '../components/FontSizeButtons'
import { Icon } from '../components/Icon'
import { TopBar } from '../components/TopBar'
import { GUIDELINES } from '../lib/guidelines'

const SUB = ['가', '나', '다', '라', '마']

/** 성무일과를 드리는 지침 (기도서 「성무일과」 첫머리) */
export function GuidePage({ onBack, fontScale, onFontScale }: { onBack: () => void } & FontSizeProps) {
  return (
    <div>
      <TopBar>
        <button className="btn" onClick={onBack}>
          <Icon name="left" size="1.15em" className="-ml-1" />오늘
        </button>
        <FontSizeButtons fontScale={fontScale} onFontScale={onFontScale} />
      </TopBar>
      <h1 className="mb-6 text-[1.8em] font-bold">성무일과 지침</h1>
      <ol className="space-y-5">
        {GUIDELINES.map((g, i) => (
          <li key={i} className="flex gap-3">
            <span className="shrink-0 tabular-nums" style={{ color: 'var(--accent)' }}>{i + 1}.</span>
            <div className="min-w-0 flex-1">
              <p className="prayer-text">{g.text}</p>
              {g.items && (
                <ol className="mt-2 space-y-1">
                  {g.items.map((t, k) => (
                    <li key={t} className="prayer-text flex gap-2">
                      <span className="shrink-0" style={{ color: 'var(--ink-faint)' }}>{SUB[k]}.</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-8 text-xs" style={{ color: 'var(--ink-faint)' }}>
        「대한성공회 기도서」 「성무일과」
      </p>
    </div>
  )
}
