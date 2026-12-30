import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import type { Psalm } from './types'

/**
 * PDF는 양쪽 맞추기 조판이라 줄 끝에 공백 글리프가 남지 않는다. 그래서 줄이
 * 어절 중간에서 끊겼는지 어절 경계에서 끊겼는지를 통계로 판정한다
 * (tools/joinwords.py). 앞 토막이 한 글자뿐이고 뒤 토막이 홀로는 쓰이지 않는
 * 낱말일 때 판정이 띄우는 쪽으로 기울어 '불 리우는'처럼 갈라지는 일이 있었다.
 *
 * 819쪽의 줄바꿈 7,984곳을 공동번역 성서 57만 어절과 견주어 43곳을 바로잡았다.
 * 데이터를 다시 뽑을 때 그 표가 빠지면 여기서 걸린다.
 */
const text = ['public/data/offices.json', 'public/data/psalter.json',
  'public/data/canticles.json']
  .map((p) => readFileSync(p, 'utf8'))
  .join('\n')

// 바로잡은 43곳 가운데 사람이 눈으로 확인한 것들
const 갈라졌던_곳: Array<[string, string]> = [
  ['불 리는', '불리는'],
  ['아 니하리라', '아니하리라'],
  ['하 느님이시다', '하느님이시다'],
  ['세 우셨습니다', '세우셨습니다'],
  ['아 들이시나', '아들이시나'],
  ['분 이시어라', '분이시어라'],
  ['도 망쳐라', '도망쳐라'],
  ['말 지니라', '말지니라'],
  ['속 량하셨습니다', '속량하셨습니다'],
  ['설 레설레', '설레설레'],
  ['나 서넋을잃고', '나서 넋을 잃고'],
]

// 반대로 붙어 버렸던 곳. 서울교구 「성공회사목예식서」와 대조해 찾았고,
// 붙인 꼴이 공동번역 성서 전체에 한 번도 나오지 않는 것만 골랐다.
const 붙어버렸던_곳: Array<[string, string]> = [
  ['턱을치시고', '턱을 치시고'],
  ['끝도없이', '끝도 없이'],
  ['들수가', '들 수가'],
  ['깨뜨린일도', '깨뜨린 일도'],
  ['뛰게하신다', '뛰게 하신다'],
  ['잡아먹을듯', '잡아먹을 듯'],
  ['생명들도다', '생명들도 다'],
  ['아시기때문이다', '아시기 때문이다'],
  ['반기지않으신다', '반기지 않으신다'],
]

describe('줄바꿈으로 갈라졌던 낱말', () => {
  for (const [갈라진꼴, 바른꼴] of 갈라졌던_곳) {
    it(`${갈라진꼴} → ${바른꼴}`, () => {
      expect(text).not.toContain(갈라진꼴)
      expect(text).toContain(바른꼴)
    })
  }

  it('한 글자가 홀로 떨어져 나온 자리가 남아 있지 않다', () => {
    // 앞말이 한 글자짜리 낱말이고 뒷말이 홀로 못 서는 토막으로 시작하는 꼴.
    // ('주께서 밟으신'처럼 앞말이 여러 글자인 것은 정상이므로 뒤돌아보기로 제외한다)
    const 의심 = text.match(/(?<![가-힣])[가-힣] (?:이시|니하|느님|드셨|드소|라진|라질|았구|았습|러앉|려받|밟으|아지들)/g)
    expect(의심 ?? []).toEqual([])
  })

  for (const [붙은꼴, 바른꼴] of 붙어버렸던_곳) {
    it(`${붙은꼴} → ${바른꼴}`, () => {
      expect(text).not.toContain(붙은꼴)
      expect(text).toContain(바른꼴)
    })
  }
})

/**
 * 이 PDF에는 공백 글리프가 실제로 찍혀 있어 간격으로 만들어 낸 공백과 겹치고,
 * 여는 따옴표는 글자틀 안에서 오른쪽으로 쏠려 있어 공백이 뒤에 붙은 것처럼 잡힌다.
 * tools/extract.py 의 tidy() 가 걷어낸다.
 */
/**
 * 이 앱이 함께 싣는 공동번역 개정판은 「이집트」로 적는다(813회). 기도서 시편과
 * 축일표만 「에집트」였던 것을 서울교구 「성공회사목예식서」를 따라 맞췄다.
 */
describe('책마다 다르던 표기', () => {
  const 전부 = ['public/data/psalter.json', 'public/data/feasts.json',
    'public/data/offices.json', 'public/data/canticles.json', 'public/data/collects.json']
    .map((p) => readFileSync(p, 'utf8')).join('\n')

  it('에집트가 남아 있지 않다', () => {
    expect(전부).not.toContain('에집트')
    expect(전부).toContain('이집트')
  })
})

describe('문장부호 둘레 공백', () => {
  const 본문 = [
    'public/data/psalter.json', 'public/data/collects.json',
    'public/data/lectionary.json',
  ].map((p) => JSON.stringify(JSON.parse(readFileSync(p, 'utf8')))).join('\n')

  it('두 칸으로 벌어진 곳이 없다', () => {
    expect(본문.match(/[가-힣.,:;!?] {2,}[가-힣“‘]/g) ?? []).toEqual([])
  })

  it('여는 따옴표 뒤에 공백이 붙어 있지 않다', () => {
    expect(본문.match(/[“‘] /g) ?? []).toEqual([])
  })

  it('여는 따옴표가 글자에 붙어 있지 않다', () => {
    expect(본문.match(/[가-힣○◎●][“‘]/g) ?? []).toEqual([])
  })

  it('인용을 맺는 자리가 뒤집혀 있지 않다', () => {
    expect(본문.match(/[“‘][.,!?]/g) ?? []).toEqual([])
  })
})

it('시편의 「야훼」는 기도서에 있는 네 절에만 나온다', () => {
  const { psalms }: { psalms: Psalm[] } = JSON.parse(readFileSync('public/data/psalter.json', 'utf8'))
  const found = psalms.flatMap((p) => p.verses.filter((v) => v.text?.includes('야훼')).map((v) => `${p.number}:${v.n}`))
  expect(found).toEqual(['20:7', '81:10', '83:18', '113:5'])
})

it('시편의 한 줄에는 쉼 표시가 한 번만 나온다', () => {
  const { psalms }: { psalms: Psalm[] } = JSON.parse(readFileSync('public/data/psalter.json', 'utf8'))
  const 여러번 = psalms.flatMap((p) => p.verses
    .filter((v) => (('text' in v && v.text) || '').split('○').length > 2).map((v) => `${p.number}:${v.n}`))
  expect(여러번).toEqual([])
})
