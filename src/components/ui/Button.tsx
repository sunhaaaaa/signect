import styled, { css } from 'styled-components'

export const Button = styled.button<{ $variant?: 'primary' | 'secondary' | 'accent' | 'gold' }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: ${({ theme }) => theme.space.md} ${({ theme }) => theme.space.lg};
  border: none;
  // A capped radius rather than a literal pill (999px) — some buttons carry
  // dynamic status text (recognition feedback, recording state) that can
  // wrap to multiple lines in a narrow flex column; a true pill balloons
  // into a distorted stadium shape once height exceeds width. This still
  // reads as fully rounded on the common single-line case.
  border-radius: ${({ theme }) => theme.radius.lg};
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.body};
  font-weight: 800;
  transition:
    transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow 0.15s ease;

  &:active:not(:disabled) {
    transform: scale(0.96);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  ${({ theme, $variant = 'primary' }) => {
    if ($variant === 'secondary') {
      return css`
        background: ${theme.colors.surface};
        color: ${theme.colors.text};
        box-shadow: ${theme.shadow.cardSm};
      `
    }
    if ($variant === 'accent') {
      return css`
        background: ${theme.colors.accent};
        /* White on this green is 2.2:1; dark text is 8:1. */
        color: ${theme.colors.text};
        box-shadow: ${theme.shadow.glowAccent};
      `
    }
    if ($variant === 'gold') {
      return css`
        background: ${theme.colors.gold};
        color: ${theme.colors.text};
        box-shadow: ${theme.shadow.glowGold};
      `
    }
    return css`
      background: ${theme.colors.primary};
      color: white;
      box-shadow: ${theme.shadow.glowPrimary};
    `
  }}
`
