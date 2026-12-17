import styled from 'styled-components'

// Guide-as-hero composition shared by Learn's practice screen and Lesson's
// 배우기/확인 phases: the reference guide (what to imitate) is the large
// primary panel, the learner's own camera shrinks to a compact secondary
// panel underneath it. Both columns share the stage's own height instead of
// each deriving its height from an aspect-ratio. Fills 100% of whatever
// height its parent gives it — the caller is responsible for that parent
// being height-bounded (see useStageHeight + the PracticeScreenWrap/StagePop
// flex chain both Learn.tsx and Lesson.tsx use) so the whole practice screen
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

const GuideColumn = styled.div<{ $equal: boolean }>`
  flex: ${({ $equal }) => ($equal ? '1 1 0' : '1.7 1 0')};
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

// Guide and camera labels share one size/line-height so the two stage panels
// start on the same y (they were 16.5px vs 19px tall, shifting the camera
// panel 2.5px lower than the guide).
const CameraLabel = styled.div`
  font-size: ${({ theme }) => theme.fontSize.label};
  line-height: 1.4;
  font-weight: 700;
  color: ${({ theme }) => theme.colors.textMuted};
  margin-bottom: ${({ theme }) => theme.space.sm};
  flex-shrink: 0;
`

const GuideLabel = CameraLabel

export function PracticeStage({
  camera,
  cameraLabel,
  guide,
  guideLabel,
  equalWidth = false,
}: {
  camera: React.ReactNode
  cameraLabel: string
  guide: React.ReactNode
  guideLabel: string
  /** Give the guide and the camera the same width (Learn's practice screen), instead of the guide-as-hero 1.7 : 1 split. */
  equalWidth?: boolean
}) {
  return (
    <StageGrid>
      <GuideColumn $equal={equalWidth}>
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
