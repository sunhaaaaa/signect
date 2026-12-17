import { lazy } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ThemeProvider } from 'styled-components'
import { theme } from './styles/theme'
import { GlobalStyle } from './styles/GlobalStyle'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Layout } from './components/layout/Layout'
import Home from './pages/Home'
import NotFound from './pages/NotFound'

// Every page except Home loads on demand: the first visit only downloads what
// it shows instead of the whole app (MediaPipe glue, Firebase, all games).
const Login = lazy(() => import('./pages/Login'))
const Dictionary = lazy(() => import('./pages/Dictionary'))
const Learn = lazy(() => import('./pages/Learn'))
const Path = lazy(() => import('./pages/Path'))
const Lesson = lazy(() => import('./pages/Lesson'))
const MyPage = lazy(() => import('./pages/MyPage'))
const GamesHome = lazy(() => import('./pages/games/GamesHome'))
const SignSudoku = lazy(() => import('./pages/games/SignSudoku'))
const SignKkoddle = lazy(() => import('./pages/games/SignKkoddle'))
const WordQuiz = lazy(() => import('./pages/games/WordQuiz'))
const CaptureReference = lazy(() => import('./pages/dev/CaptureReference'))

// Plain HTML/inline styles, no styled-components or router dependency —
// this is the last-resort fallback if something below ThemeProvider or
// BrowserRouter itself breaks, so it can't assume either still works.
const rootFallback = (
  <div style={{ textAlign: 'center', padding: '64px 16px', fontFamily: 'sans-serif' }}>
    <div style={{ fontWeight: 900, fontSize: 22, marginBottom: 8 }}>문제가 발생했어요</div>
    <p style={{ color: '#6A7280', margin: '0 0 24px' }}>페이지를 불러오는 중 오류가 생겼어요. 새로고침해주세요.</p>
    <a
      href="/"
      style={{
        display: 'inline-block',
        padding: '12px 24px',
        borderRadius: 999,
        background: '#2E9BFF',
        color: '#fff',
        fontWeight: 800,
        textDecoration: 'none',
      }}
    >
      새로고침
    </a>
  </div>
)

export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <GlobalStyle />
      <ErrorBoundary fallback={rootFallback}>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/dictionary" element={<Dictionary />} />
              <Route path="/learn" element={<Learn />} />
              <Route path="/path" element={<Path />} />
              <Route path="/lesson/:nodeIndex" element={<Lesson />} />
              <Route path="/games" element={<GamesHome />} />
              <Route path="/games/sign-sudoku" element={<SignSudoku />} />
              <Route path="/games/sign-kkoddle" element={<SignKkoddle />} />
              <Route path="/games/word-quiz" element={<WordQuiz />} />
              <Route path="/mypage" element={<MyPage />} />
              <Route path="/dev/capture" element={<CaptureReference />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ErrorBoundary>
    </ThemeProvider>
  )
}
