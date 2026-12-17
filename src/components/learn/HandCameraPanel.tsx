import type { RefObject } from 'react'
import styled, { keyframes } from 'styled-components'
import { Button } from '../ui/Button'

// A brief, single-shot pulse the instant the border goes correct — plays
// once per fresh correct (CSS restarts a keyframe animation whenever the
// element's animation-name toggles off then on, which $status flipping away
// from 'correct' and back does), and simply holds at its end state if
// correct persists across many frames, so continuous-recognition callers
// (the games) don't get a looping distraction.
const correctPulse = keyframes`
  0% { box-shadow: inset 0 0 0 4px rgba(52, 199, 89, 1), inset 0 0 0 0 rgba(52, 199, 89, 0.4); }
  45% { box-shadow: inset 0 0 0 4px rgba(52, 199, 89, 1), inset 0 0 28px 6px rgba(52, 199, 89, 0.38); }
  100% { box-shadow: inset 0 0 0 4px rgba(52, 199, 89, 1), inset 0 0 0 0 rgba(52, 199, 89, 0); }
`

const Box = styled.div<{ $status: 'idle' | 'correct' | 'incorrect'; $fillHeight: boolean }>`
  position: relative;
  ${({ $fillHeight }) => ($fillHeight ? 'width: 100%; height: 100%;' : 'aspect-ratio: 4 / 3;')}
  background: #0d1020;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: ${({ theme }) => theme.radius.lg};

  /* Ring drawn inside the box so a parent's overflow can never clip it. */
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 3;
    border-radius: inherit;
    pointer-events: none;
    box-shadow: inset 0 0 0 4px
      ${({ $status, theme }) =>
        $status === 'correct'
          ? theme.colors.success
          : $status === 'incorrect'
            ? theme.colors.error
            : 'transparent'};
    transition: box-shadow 0.2s ease;
    animation: ${({ $status }) => ($status === 'correct' ? correctPulse : 'none')} 0.6s ease-out;
  }
`

const Video = styled.video`
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scaleX(-1);
`

const LandmarkCanvas = styled.canvas`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transform: scaleX(-1);
  pointer-events: none;
`

const LiveBadge = styled.span`
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 2;
  background: ${({ theme }) => theme.colors.error};
  border-radius: ${({ theme }) => theme.radius.pill};
  color: white;
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.caption};
  padding: 4px 10px;
`

const StatusBadge = styled.span`
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 2;
  background: rgba(0, 0, 0, 0.55);
  border-radius: ${({ theme }) => theme.radius.pill};
  color: #f1f1f5;
  font-size: ${({ theme }) => theme.fontSize.label};
  font-weight: 600;
  padding: 4px 10px;
`

const FooterBadgeSlot = styled.div`
  position: absolute;
  bottom: 12px;
  left: 12px;
  z-index: 2;
`

const Placeholder = styled.div`
  color: #9aa0c3;
  font-size: ${({ theme }) => theme.fontSize.body};
  text-align: center;
  padding: 0 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
`

interface HandCameraPanelProps {
  videoRef: RefObject<HTMLVideoElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  isActive: boolean
  error: string | null
  onStart: () => void
  statusText?: string
  footer?: React.ReactNode
  borderStatus?: 'idle' | 'correct' | 'incorrect'
  /** Full-box overlay (z-index above statusText/footer) — e.g. MatchCelebration.
   * Caller is responsible for not also passing statusText when this covers it. */
  overlay?: React.ReactNode
  /** Default (false): self-sizes via aspect-ratio 4:3, as every existing
   * caller (the games) relies on. Pass true only when the parent already
   * provides a definite height to fill (e.g. PracticeStage's columns). */
  fillHeight?: boolean
}

/** Reusable webcam + hand-landmark overlay panel, shared by Learn and the sign-input games. */
export function HandCameraPanel({
  videoRef,
  canvasRef,
  isActive,
  error,
  onStart,
  statusText,
  footer,
  borderStatus = 'idle',
  overlay,
  fillHeight = false,
}: HandCameraPanelProps) {
  return (
    <Box $status={isActive ? borderStatus : 'idle'} $fillHeight={fillHeight}>
      {isActive && <LiveBadge>● LIVE</LiveBadge>}
      {isActive && statusText && <StatusBadge>{statusText}</StatusBadge>}
      {isActive && overlay}
      <Video ref={videoRef} autoPlay playsInline muted aria-label="내 카메라 화면" style={{ display: isActive ? 'block' : 'none' }} />
      <LandmarkCanvas ref={canvasRef} aria-hidden="true" />
      {!isActive && (
        <Placeholder>
          <span>{error ?? '카메라를 켜고 손 모양으로 입력해보세요'}</span>
          <Button onClick={onStart}>카메라 시작</Button>
        </Placeholder>
      )}
      {isActive && footer && <FooterBadgeSlot>{footer}</FooterBadgeSlot>}
    </Box>
  )
}
