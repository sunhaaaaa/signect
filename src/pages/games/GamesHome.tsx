import styled from 'styled-components'
import { useNavigate } from 'react-router-dom'
import { Card } from '../../components/ui/Card'
import { enterUp } from '../../styles/motion'
import { Button } from '../../components/ui/Button'
import { PixelGlyph, type PixelGlyphKind } from '../../components/brand/PixelTopicIcon'

const Header = styled.div`
  text-align: center;
  margin-bottom: ${({ theme }) => theme.space.xl};
`

const Title = styled.h1`
  font-size: ${({ theme }) => theme.fontSize.display};
  font-weight: 900;
  margin: 0 0 ${({ theme }) => theme.space.sm};
  color: ${({ theme }) => theme.colors.primaryDark};
`

// Only Sudoku and WordQuiz share this row now — Kkoddle (the one daily-reset
// game) gets its own featured card above instead of sitting as a third
// uniform tile, see FeaturedCard.
const SecondaryGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: ${({ theme }) => theme.space.lg};

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`

const ICON_TONE = {
  primary: { bg: 'primarySoft', fg: 'primaryDark' },
  accent: { bg: 'accentSoft', fg: 'accentDark' },
  secondary: { bg: 'goldSoft', fg: 'goldDark' },
} as const

const GameIcon = styled.div<{ $variant: 'primary' | 'accent' | 'secondary' }>`
  width: 48px;
  height: 48px;
  border-radius: ${({ theme }) => theme.radius.md};
  background: ${({ theme, $variant }) => theme.colors[ICON_TONE[$variant].bg]};
  color: ${({ theme, $variant }) => theme.colors[ICON_TONE[$variant].fg]};
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: ${({ theme }) => theme.space.sm};
`

// Kkoddle resets once a day (like the streak/daily-quest loop elsewhere in
// the app), so it's the one game worth surfacing as a habit rather than a
// pick-anytime option — a wider card up top instead of a third equal tile.
const GameCard = styled(Card)<{ $i: number }>`
  ${({ $i }) => enterUp($i, 0.08)}
`

const FeaturedCard = styled(Card)`
  ${enterUp(0)}
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: ${({ theme }) => theme.space.lg};
  margin-bottom: ${({ theme }) => theme.space.lg};

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
    text-align: center;
    justify-items: center;
  }
`

const FeaturedIcon = styled.div<{ $variant: 'primary' | 'accent' | 'secondary' }>`
  width: 64px;
  height: 64px;
  flex-shrink: 0;
  border-radius: ${({ theme }) => theme.radius.lg};
  background: ${({ theme, $variant }) => theme.colors[ICON_TONE[$variant].bg]};
  color: ${({ theme, $variant }) => theme.colors[ICON_TONE[$variant].fg]};
  display: flex;
  align-items: center;
  justify-content: center;
`

const DailyBadge = styled.span`
  display: inline-block;
  font-size: ${({ theme }) => theme.fontSize.caption};
  font-weight: 700;
  color: ${({ theme }) => theme.colors.accentInk};
  background: ${({ theme }) => theme.colors.accentSoft};
  border-radius: ${({ theme }) => theme.radius.pill};
  padding: ${({ theme }) => theme.space.xs} ${({ theme }) => theme.space.sm};
  margin-bottom: ${({ theme }) => theme.space.xs};
`

const FeaturedTitle = styled.h3`
  margin: 0 0 ${({ theme }) => theme.space.xs};
  font-size: ${({ theme }) => theme.fontSize.title};
`

const FeaturedDesc = styled.p`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
`

const GameTitle = styled.h3`
  margin: 0 0 ${({ theme }) => theme.space.xs};
  font-size: ${({ theme }) => theme.fontSize.body};
`

const GameDesc = styled.p`
  margin: 0 0 ${({ theme }) => theme.space.sm};
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
`

const Difficulty = styled.span`
  font-size: ${({ theme }) => theme.fontSize.label};
  color: ${({ theme }) => theme.colors.textMuted};
  display: block;
  margin-bottom: ${({ theme }) => theme.space.sm};
`

const games: {
  icon: PixelGlyphKind
  title: string
  desc: string
  difficulty: string
  path: string
  variant: 'primary' | 'accent' | 'secondary'
  daily?: boolean
}[] = [
  {
    icon: 'handFist',
    title: '수어 꼬들',
    desc: '지문자로 단어를 맞추는 게임',
    difficulty: '난이도: 보통',
    path: '/games/sign-kkoddle',
    variant: 'accent',
    daily: true,
  },
  {
    icon: 'hash',
    title: '지숫자 스도쿠',
    desc: '수어 숫자를 입력하여 스도쿠를 풀어보세요',
    difficulty: '난이도: 쉬움 - 어려움',
    path: '/games/sign-sudoku',
    variant: 'primary',
  },
  {
    icon: 'book',
    title: '맞춤형 단어 퀴즈',
    desc: '나만의 단어장으로 복습하기',
    difficulty: '난이도: 보통',
    path: '/games/word-quiz',
    variant: 'secondary',
  },
]

export default function GamesHome() {
  const navigate = useNavigate()
  // Falls back to the first game if nothing is flagged daily, so an edit to
  // the `games` list above can't crash this whole page on a missing flag.
  const featured = games.find((g) => g.daily) ?? games[0]
  const rest = games.filter((g) => g !== featured)

  return (
    <>
      <Header>
        <Title>Game</Title>
      </Header>

      <FeaturedCard>
        <FeaturedIcon $variant={featured.variant}>
          <PixelGlyph kind={featured.icon} />
        </FeaturedIcon>
        <div>
          <DailyBadge>오늘의 도전</DailyBadge>
          <FeaturedTitle>{featured.title}</FeaturedTitle>
          <FeaturedDesc>{featured.desc} · 매일 자정 새 단어로 초기화</FeaturedDesc>
        </div>
        <Button $variant={featured.variant} onClick={() => navigate(featured.path)}>
          게임 시작 →
        </Button>
      </FeaturedCard>

      <SecondaryGrid>
        {rest.map((g, i) => {
          return (
            <GameCard key={g.title} $i={i + 1}>
              <GameIcon $variant={g.variant}>
                <PixelGlyph kind={g.icon} />
              </GameIcon>
              <GameTitle>{g.title}</GameTitle>
              <GameDesc>{g.desc}</GameDesc>
              <Difficulty>{g.difficulty}</Difficulty>
              <Button $variant={g.variant} style={{ width: '100%' }} onClick={() => navigate(g.path)}>
                게임 시작 →
              </Button>
            </GameCard>
          )
        })}
      </SecondaryGrid>
    </>
  )
}
