import styled from 'styled-components'

// Camera-as-hero composition shared by Learn's practice screen and Lesson's
// 배우기 phase: the learner's own camera is the large primary panel (what
// you're actively doing), the reference guide shrinks to a compact
// secondary panel (what to imitate) instead of the two competing 50/50 for
// attention. Replaces two copies of the same equal-split grid.
const StageGrid = styled.div`
  display: grid;
  grid-template-columns: 1.7fr 1fr;
  gap: ${({ theme }) => theme.space.md};
  align-items: start;

  @media (max-width: 720px) {
    grid-template-columns: 1fr;
  }
`

const CameraColumn = styled.div``

const GuideColumn = styled.div`
  @media (max-width: 720px) {
    max-width: 170px;
    margin: 0 auto;
  }
`

const CameraLabel = styled.div`
  font-size: ${({ theme }) => theme.fontSize.body};
  font-weight: 700;
  color: ${({ theme }) => theme.colors.textMuted};
  margin-bottom: ${({ theme }) => theme.space.sm};
`

const GuideLabel = styled(CameraLabel)`
  font-size: ${({ theme }) => theme.fontSize.label};
`

export function PracticeStage({
  camera,
  cameraLabel,
  guide,
  guideLabel,
}: {
  camera: React.ReactNode
  cameraLabel: string
  guide: React.ReactNode
  guideLabel: string
}) {
  return (
    <StageGrid>
      <CameraColumn>
        <CameraLabel>{cameraLabel}</CameraLabel>
        {camera}
      </CameraColumn>
      <GuideColumn>
        <GuideLabel>{guideLabel}</GuideLabel>
        {guide}
      </GuideColumn>
    </StageGrid>
  )
}
