import styled from 'styled-components'

export const Card = styled.div`
  background: ${({ theme }) => theme.colors.surface};
  border-radius: ${({ theme }) => theme.radius.lg};
  box-shadow: ${({ theme }) => theme.shadow.card};
  padding: ${({ theme }) => theme.space.lg};
`

export const AccentCard = styled(Card)<{ $accent?: 'primary' | 'success' }>`
  background: ${({ theme, $accent }) =>
    $accent === 'success' ? theme.colors.accentSoft : theme.colors.primarySoft};
`
