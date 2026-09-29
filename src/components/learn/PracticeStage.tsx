import styled from 'styled-components'

// Guide-as-hero composition shared by Learn's practice screen and Lesson's
// 배우기/확인 phases: the reference guide (what to imitate) is the large
// primary panel, the learner's own camera shrinks to a compact secondary
// panel underneath it. Both columns share the stage's own height instead of
// each deriving its height from an aspect-ratio. Fills 100% of whatever
// height its parent gives it — the caller is responsible for that parent
// being height-bounded (see useStageHeight + the flex:1/min-height:0
// wrapper both Learn.tsx and Lesson.tsx use) so the whole practice screen
// fits one viewport without the page needing to scroll.
const StageGrid = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.space.md};
  align-items: stretch;
  height: 100%;
  min-height: 220px;

  @media (max-width: 720px) {
    flex-direction: column;
    height: auto;
    min-height: 0;
  }
`

const GuideColumn = styled.div`
  flex: 1.7 1 0;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;

  @media (max-width: 720px) {
    flex: none;
    max-height: 46vh;
  }
`

const CameraColumn = styled.div`
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;

  @media (max-width: 720px) {
    flex: none;
    max-width: 200px;
    margin: 0 auto;
    max-height: 26vh;
  }
`

const StageContent = styled.div`
  flex: 1 1 auto;
  min-height: 0;
`

const CameraLabel = styled.div`
  font-size: ${({ theme }) => theme.fontSize.body};
  font-weight: 700;
  color: ${({ theme }) => theme.colors.textMuted};
  margin-bottom: ${({ theme }) => theme.space.sm};
  flex-shrink: 0;
`

const GuideLabel = styled(CameraLabel)`
  font-size: ${({ theme }) => theme.fontSize.label};
`

export function PracticeStage({
  camera,
  cameraLabel,
  guide,
  guideLabel,
  maxHeight = '52vh',
}: {
  camera: React.ReactNode
  cameraLabel: string
  guide: React.ReactNode
  guideLabel: string
  /** Stage height on wide screens (CSS length) — pass a value measured
   * against the actual rendered chrome above/below it so the page doesn't
   * scroll; falls back to a reasonable default. */
  maxHeight?: string
}) {
  return (
    <StageGrid $maxHeight={maxHeight}>
      <GuideColumn>
        <GuideLabel>{guideLabel}</GuideLabel>
        <StageContent>{guide}</StageContent>
      </GuideColumn>
      <CameraColumn>
        <CameraLabel>{cameraLabel}</CameraLabel>
        <StageContent>{camera}</StageContent>
      </CameraColumn>
    </StageGrid>
  )
}
