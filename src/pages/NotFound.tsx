import styled from 'styled-components'
import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { PixelMascot } from '../components/brand/PixelMascot'

const Wrap = styled.div`
  text-align: center;
  padding: ${({ theme }) => theme.space.xxl} ${({ theme }) => theme.space.sm};
  display: flex;
  flex-direction: column;
  align-items: center;
`

const Code = styled.div`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 900;
  font-size: ${({ theme }) => theme.fontSize.display};
  color: ${({ theme }) => theme.colors.primaryDark};
  margin-bottom: ${({ theme }) => theme.space.sm};
`

const Message = styled.p`
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
  margin: 0 0 ${({ theme }) => theme.space.xl};
`

/** Catches every unmatched route — without this, a mistyped or stale URL
 * rendered a completely blank page (no header, no way back). */
export default function NotFound() {
  return (
    <Wrap>
      <PixelMascot size={110} waving />
      <Code>404</Code>
      <Message>페이지를 찾을 수 없어요.</Message>
      {/* Render the button AS the link — a <button> nested in an <a> is
          invalid HTML and gave two focus stops / two rings per control. */}
      <Button as={Link} to="/" style={{ minHeight: 48 }}>
        홈으로 돌아가기
      </Button>
    </Wrap>
  )
}
