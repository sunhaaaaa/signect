import styled from 'styled-components'
import { Button } from './Button'

const Wrap = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.space.sm};
  padding: ${({ theme }) => theme.space.xl} ${({ theme }) => theme.space.md};
  text-align: center;
`

const Title = styled.p`
  margin: 0;
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 800;
  font-size: ${({ theme }) => theme.fontSize.bodyLg};
  color: ${({ theme }) => theme.colors.text};
`

const Hint = styled.p`
  margin: 0 0 ${({ theme }) => theme.space.sm};
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
`

/** Shown when the word data could not be downloaded, with a way to try again. */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <Wrap role="alert">
      <Title>단어 목록을 불러오지 못했어요</Title>
      <Hint>인터넷 연결을 확인한 뒤 다시 시도해 주세요.</Hint>
      <Button type="button" $variant="secondary" onClick={onRetry}>
        다시 시도
      </Button>
    </Wrap>
  )
}
