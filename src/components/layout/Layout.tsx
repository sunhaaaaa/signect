import styled from 'styled-components'
import { Outlet, useLocation } from 'react-router-dom'
import { Header } from './Header'
import { ErrorBoundary } from '../ErrorBoundary'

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

export function Layout() {
  const location = useLocation()
  const isHome = location.pathname === '/'

  return (
    <Shell>
      <Header />
      <Main $flush={isHome}>
        {/* Keyed by path so a crash on one page doesn't keep showing the
            fallback after the user navigates elsewhere — remounts the
            boundary (clearing hasError) on every route change. */}
        <ErrorBoundary key={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </Main>
    </Shell>
  )
}
