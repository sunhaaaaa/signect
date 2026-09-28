import { Component, type ErrorInfo, type ReactNode } from 'react'
import styled from 'styled-components'
import { Link } from 'react-router-dom'
import { Button } from './ui/Button'

const Wrap = styled.div`
  text-align: center;
  padding: ${({ theme }) => theme.space.xxl} ${({ theme }) => theme.space.sm};
`

const Title = styled.div`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 900;
  font-size: ${({ theme }) => theme.fontSize.heading};
  color: ${({ theme }) => theme.colors.primaryDark};
  margin-bottom: ${({ theme }) => theme.space.sm};
`

const Message = styled.p`
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
  margin: 0 0 ${({ theme }) => theme.space.xl};
`

const DefaultFallback = (
  <Wrap>
    <Title>문제가 발생했어요</Title>
    <Message>페이지를 불러오는 중 오류가 생겼어요. 다시 시도해주세요.</Message>
    <Link to="/">
      <Button>홈으로 돌아가기</Button>
    </Link>
  </Wrap>
)

interface Props {
  children: ReactNode
  /** Overrides the default fallback. The app-root boundary (App.tsx) passes
   * a plain-HTML one instead — if something below ThemeProvider/BrowserRouter
   * itself is what broke, the default fallback's styled-components/Link
   * dependencies can't be trusted to still work either. */
  fallback?: ReactNode
}

interface State {
  hasError: boolean
}

/**
 * Catches render/lifecycle errors anywhere below it so one broken component
 * shows a recoverable message instead of a blank white page (there was no
 * error boundary anywhere in the app before this). Does NOT catch errors in
 * event handlers or async code — those need their own try/catch (see the
 * attemptError-style state in Learn.tsx/Lesson.tsx for that class of
 * failure) — only errors thrown during render/commit.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) return this.props.fallback ?? DefaultFallback
    return this.props.children
  }
}
