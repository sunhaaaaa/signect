import styled from 'styled-components'
import { PixelMascot } from './PixelMascot'

const Lockup = styled.span<{ $gap: number }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ $gap }) => $gap}px;
`

const Wordmark = styled.span<{ $size: number; $hideOnMobile: boolean }>`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 900;
  font-size: ${({ $size }) => $size}px;
  color: ${({ theme }) => theme.colors.text};
  letter-spacing: -0.01em;

  @media (max-width: 480px) {
    display: ${({ $hideOnMobile }) => ($hideOnMobile ? 'none' : 'inline')};
  }
`

const Accent = styled.span`
  color: ${({ theme }) => theme.colors.primary};
`

/** Signect's brand lockup — mascot mark + wordmark, used by Header and Home. */
export function Logo({
  iconSize = 32,
  fontSize = 18,
  handColor,
  hideWordmarkOnMobile = false,
}: {
  iconSize?: number
  fontSize?: number
  handColor?: string
  /** Drop the text below 480px, keeping just the mark — for tight spaces like the top nav bar. */
  hideWordmarkOnMobile?: boolean
}) {
  return (
    <Lockup $gap={Math.round(fontSize * 0.4)}>
      <PixelMascot size={iconSize} handColor={handColor} />
      <Wordmark $size={fontSize} $hideOnMobile={hideWordmarkOnMobile}>
        <Accent>Sign</Accent>ect
      </Wordmark>
    </Lockup>
  )
}
