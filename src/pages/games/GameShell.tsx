import styled from 'styled-components'
import { Link } from 'react-router-dom'
import { Card } from '../../components/ui/Card'

const Back = styled(Link)`
  font-size: ${({ theme }) => theme.fontSize.label};
  font-weight: 700;
  color: ${({ theme }) => theme.colors.primaryDark};
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  margin-bottom: ${({ theme }) => theme.space.xs};
`

const TitleRow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.space.md};
  justify-content: space-between;
  margin-bottom: ${({ theme }) => theme.space.lg};
`

const Title = styled.h2`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSize.title};
  color: ${({ theme }) => theme.colors.primaryDark};
`

// 'wide' (default) suits a board that genuinely wants the bigger column.
// 'compact' hugs a board that's narrower than its column regardless of
// screen size (Sudoku's 380px grid, Kkoddle's ~294px tile row) so the
// camera/practice side gets the freed width instead of dead whitespace.
// 'even' is for shells where the "board" slot isn't a board at all but a
// teaching aid (WordQuiz's sign animation) that deserves equal footing
// with the camera column, not a board-biased split.
const Grid = styled.div<{ $boardWidth: 'wide' | 'compact' | 'even' }>`
  display: grid;
  grid-template-columns: ${({ $boardWidth }) =>
    $boardWidth === 'compact' ? 'minmax(0, 420px) 1fr' : $boardWidth === 'even' ? '1fr 1fr' : '1.2fr 1fr'};
  gap: ${({ theme }) => theme.space.lg};
  // The board card hugs its content; stretching it to the (taller) camera
  // column left a big empty white slab under the board.
  align-items: start;

  @media (max-width: 780px) {
    grid-template-columns: 1fr;
  }
`

const CameraBox = styled.div`
  aspect-ratio: 4 / 3;
  border-radius: ${({ theme }) => theme.radius.lg};
  background: #0d1020;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9aa0c3;
  font-size: ${({ theme }) => theme.fontSize.body};
`

export function GameShell({
  title,
  actions,
  board,
  camera,
  children,
  boardWidth = 'wide',
}: {
  title: string
  actions?: React.ReactNode
  board: React.ReactNode
  /** Overrides the default static camera placeholder with a real camera panel. */
  camera?: React.ReactNode
  children?: React.ReactNode
  /** How much column width the board slot gets relative to the camera slot. See Grid above. */
  boardWidth?: 'wide' | 'compact' | 'even'
}) {
  return (
    <>
      <Back to="/games">← 게임 목록으로 돌아가기</Back>
      <TitleRow>
        <Title>{title}</Title>
        {actions}
      </TitleRow>
      <Grid $boardWidth={boardWidth}>
        <Card>{board}</Card>
        <div>
          {camera ?? (
            <Card>
              <CameraBox>카메라</CameraBox>
            </Card>
          )}
          {children}
        </div>
      </Grid>
    </>
  )
}
