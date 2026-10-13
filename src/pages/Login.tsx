import { useState } from 'react'
import styled from 'styled-components'
import { useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Logo } from '../components/brand/Logo'
import { useAuth } from '../hooks/useAuth'

// Bottom-anchored, not centered-stack: identity sits up top with room to
// breathe, the one real decision (sign in) is docked near the thumb at the
// bottom — closer to how a real mobile auth screen reads than everything
// clustered in the middle of an empty page.
const Screen = styled.section`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  min-height: 74vh;
  padding: ${({ theme }) => theme.space.xxl} 0;

  /* On a wide viewport the docked-to-bottom CTA floats ~160px away from the
     identity block; keep them together as one centered group instead. */
  @media (min-width: 900px) {
    justify-content: center;
    gap: ${({ theme }) => theme.space.xxl};
    min-height: 60vh;
  }
`

const Identity = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: ${({ theme }) => theme.space.xl};
`

const Title = styled.h1`
  font-size: ${({ theme }) => theme.fontSize.title};
  font-weight: 800;
  margin: ${({ theme }) => theme.space.lg} 0 ${({ theme }) => theme.space.xs};
  color: ${({ theme }) => theme.colors.text};
`

const Subtitle = styled.p`
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
  margin: 0;
  word-break: keep-all;
`

const CtaGroup = styled.div`
  width: 100%;
  max-width: 340px;
`

const KakaoButton = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.space.xs};
  padding: ${({ theme }) => theme.space.md};
  border: none;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: #fee500;
  color: #191600;
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 800;
  font-size: ${({ theme }) => theme.fontSize.bodyLg};
  box-shadow: 0 8px 18px rgba(254, 229, 0, 0.4);
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  &:active:not(:disabled) {
    transform: scale(0.96);
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`

const Notice = styled.p<{ $tone?: 'error' }>`
  margin: ${({ theme }) => theme.space.sm} 0 0;
  font-size: ${({ theme }) => theme.fontSize.caption};
  text-align: center;
  color: ${({ theme, $tone }) => ($tone === 'error' ? theme.colors.error : theme.colors.textMuted)};
`

export default function Login() {
  const navigate = useNavigate()
  const { user, isLoading, isFirebaseConfigured, signInWithKakao } = useAuth()
  const [isSigningIn, setIsSigningIn] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleKakaoLogin = async () => {
    if (isSigningIn) return
    setError(null)
    setIsSigningIn(true)
    try {
      await signInWithKakao()
      navigate('/mypage')
    } catch (err) {
      // Popup closed / a second popup request raced the first — the user
      // backed out on purpose, not a real failure, so don't scare them.
      const code = (err as { code?: string } | undefined)?.code
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setError('카카오 로그인에 실패했습니다. 잠시 후 다시 시도해주세요.')
      }
    } finally {
      setIsSigningIn(false)
    }
  }

  if (isLoading) {
    return (
      <Screen>
        <Identity>
          <Logo iconSize={56} fontSize={30} />
          <Subtitle style={{ marginTop: 12 }}>로그인 상태를 확인하는 중...</Subtitle>
        </Identity>
      </Screen>
    )
  }

  if (user) {
    return (
      <Screen>
        <Identity>
          <Logo iconSize={56} fontSize={30} />
          <Title>이미 로그인되어 있어요</Title>
        </Identity>
        <CtaGroup>
          <Button style={{ width: '100%' }} onClick={() => navigate('/mypage')}>
            마이페이지로 이동
          </Button>
        </CtaGroup>
      </Screen>
    )
  }

  return (
    <Screen>
      <Identity>
        <Logo iconSize={56} fontSize={30} />
        <Title>로그인</Title>
        <Subtitle>카카오 계정으로 간편하게 시작해요</Subtitle>
      </Identity>

      <CtaGroup>
        <KakaoButton onClick={handleKakaoLogin} disabled={isSigningIn || !isFirebaseConfigured}>
          {isSigningIn ? '로그인 중...' : '카카오로 시작하기'}
        </KakaoButton>

        {error && <Notice $tone="error">{error}</Notice>}
        {!isFirebaseConfigured ? (
          <Notice $tone="error">아직 로그인 기능이 준비되지 않았어요.</Notice>
        ) : (
          <Notice>로그인하면 학습 기록이 기기와 상관없이 이어집니다.</Notice>
        )}
      </CtaGroup>
    </Screen>
  )
}
