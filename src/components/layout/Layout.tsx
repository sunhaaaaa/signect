import { Suspense, useEffect } from 'react'
import styled from 'styled-components'
import { Outlet, useLocation } from 'react-router-dom'
import { Header } from './Header'
import { ErrorBoundary } from '../ErrorBoundary'
import { SoundToggle } from '../ui/SoundToggle'
import { useGlobalTapSound } from '../../hooks/useSound'
import { fadeIn } from '../../styles/motion'

const Shell = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
`

// Home renders its own full-bleed hero (background dots, roaming mascot)
// and manages its own horizontal padding per-section, so it opts out of
// Main's page padding via $flush rather than being squeezed into it.
const Main = styled.main<{ $flush: boolean }>`
  max-width: 1120px;
  margin: 0 auto;
  width: 100%;
  ${({ $flush, theme }) => ($flush ? 'padding: 0;' : `padding: ${theme.space.xl} ${theme.space.xl} 80px;`)}

  @media (max-width: 480px) {
    ${({ $flush, theme }) => ($flush ? '' : `padding: ${theme.space.lg} ${theme.space.md} 64px;`)}
  }
`

const DEFAULT_TITLE = 'Signect · 게임처럼 배우는 수어'
const ROUTE_TITLES: [prefix: string, title: string][] = [
  ['/games/sign-sudoku', '지숫자 스도쿠'],
  ['/games/sign-kkoddle', '수어 꼬들'],
  ['/games/word-quiz', '맞춤형 단어 퀴즈'],
  ['/games', '게임'],
  ['/dictionary', '수어사전'],
  ['/learn', '학습하기'],
  ['/lesson', '레슨'],
  ['/path', '레벨 경로'],
  ['/mypage', '마이페이지'],
  ['/login', '로그인'],
]

function titleFor(pathname: string) {
  const hit = ROUTE_TITLES.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  return hit ? `${hit[1]} · Signect` : DEFAULT_TITLE
}

// Opacity only, deliberately: Learn/Lesson measure their stage height from
// getBoundingClientRect().top once on mount, so a translate/scale on this
// wrapper would skew that measurement. Pages add their own transform-based
// entrances (enterUp) on elements that aren't measured.
const PageFade = styled.div`
  animation: ${fadeIn} 0.32s ease-out backwards;
`

const PageFallback = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 40vh;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSize.body};
`

export function Layout() {
  const location = useLocation()
  const isHome = location.pathname === '/'
  useGlobalTapSound()

  useEffect(() => {
    document.title = titleFor(location.pathname)
  }, [location.pathname])

  return (
    <Shell>
      <Header />
      <Main $flush={isHome}>
        {/* Keyed by path so a crash on one page doesn't keep showing the
            fallback after the user navigates elsewhere — remounts the
            boundary (clearing hasError) on every route change. The same key
            replays the page fade-in on every navigation. */}
        <PageFade key={location.pathname}>
          <ErrorBoundary>
            <Suspense fallback={<PageFallback role="status">불러오는 중이에요…</PageFallback>}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </PageFade>
      </Main>
      <SoundToggle />
    </Shell>
  )
}
