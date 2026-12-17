import { useEffect, useMemo } from 'react'
import styled, { css, keyframes } from 'styled-components'
import { useNavigate } from 'react-router-dom'
import { Card } from '../components/ui/Card'
import { enterUp, enterPop } from '../styles/motion'
import { useAuth } from '../hooks/useAuth'
import { useSignReferences } from '../hooks/useSignReferences'
import { buildLevelPath } from '../lib/levelPath'
import { useProgress } from '../hooks/useProgress'

const currentPulse = keyframes`
  0%, 100% { box-shadow: 0 0 0 0 rgba(255, 201, 60, 0.55); }
  50% { box-shadow: 0 0 0 14px rgba(255, 201, 60, 0); }
`

const StatCard = styled.div`
  ${enterUp(0)}
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.space.md};
  background: ${({ theme }) => theme.colors.surface};
  border-radius: ${({ theme }) => theme.radius.lg};
  box-shadow: ${({ theme }) => theme.shadow.card};
  padding: ${({ theme }) => theme.space.lg};
  margin-bottom: ${({ theme }) => theme.space.xl};
`

const LevelBlock = styled.div``

const LevelLabel = styled.div`
  font-size: ${({ theme }) => theme.fontSize.label};
  color: ${({ theme }) => theme.colors.textMuted};
  font-weight: 700;
`

const LevelBig = styled.div`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 900;
  font-size: ${({ theme }) => theme.fontSize.display};
  color: ${({ theme }) => theme.colors.primaryDark};
`

const PathTrack = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: ${({ theme }) => theme.space.lg} 0 ${({ theme }) => theme.space.xxl};
`

// Sits on whichever side of the node has more room: the zigzag offset
// ([0,46,0,-46] on PathNodeButton) can already push the current node toward
// one edge of the content column, so anchoring the pill to a fixed side
// (always right) could shove it past the column edge on some widths. Picking
// the side opposite the node's own shift keeps it pulling back toward center
// instead of compounding the offset.
const StartPill = styled.button<{ $side: 'left' | 'right' }>`
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  white-space: nowrap;
  padding: ${({ theme }) => theme.space.xs} ${({ theme }) => theme.space.md};
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 800;
  font-size: ${({ theme }) => theme.fontSize.label};
  border: none;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.gold};
  color: ${({ theme }) => theme.colors.text};
  box-shadow: ${({ theme }) => theme.shadow.glowGold};

  ${({ $side, theme }) =>
    $side === 'right'
      ? css`
          left: 100%;
          margin-left: ${theme.space.sm};
        `
      : css`
          right: 100%;
          margin-right: ${theme.space.sm};
        `}

  @media (max-width: 480px) {
    left: 50%;
    right: auto;
    top: 100%;
    transform: translateX(-50%);
    margin-left: 0;
    margin-right: 0;
    margin-top: ${({ theme }) => theme.space.xs};
  }
`

const PathRowWrap = styled.div<{ $i: number }>`
  ${({ $i }) => enterPop(Math.min($i, 8), 0.06)}
  display: flex;
  flex-direction: column;
  align-items: center;
`

const PathConnector = styled.div<{ $filled: boolean }>`
  width: 4px;
  height: 22px;
  border-radius: 2px;
  background: ${({ theme, $filled }) => ($filled ? theme.colors.accent : theme.colors.border)};
`

const NodeWrap = styled.div`
  position: relative;
`

const PathNodeButton = styled.button<{ $state: 'done' | 'current' | 'locked' }>`
  position: relative;
  width: 66px;
  height: 66px;
  flex-shrink: 0;
  border-radius: 50%;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 800;
  font-size: ${({ theme }) => theme.fontSize.title};
  background: ${({ theme, $state }) =>
    $state === 'done' ? theme.colors.accent : $state === 'current' ? theme.colors.gold : theme.colors.surface};
  color: ${({ theme }) => theme.colors.text}; /* white on the green 'done' fill was 2.2:1 */
  box-shadow: ${({ theme, $state }) =>
    $state === 'locked' ? 'none' : $state === 'current' ? theme.shadow.glowGold : theme.shadow.cardSm};
  opacity: ${({ $state }) => ($state === 'locked' ? 0.45 : 1)};
  ${({ $state }) =>
    $state === 'current'
      ? css`
          animation: ${currentPulse} 1.8s ease-out infinite;
        `
      : ''}
  cursor: ${({ $state }) => ($state === 'locked' ? 'not-allowed' : 'pointer')};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease;

  &:active:not(:disabled) {
    transform: scale(0.92);
  }
`

const DoneBadge = styled.span`
  position: absolute;
  top: -6px;
  right: -6px;
  z-index: 1;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.success};
  box-shadow: 0 2px 6px rgba(22, 22, 29, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.text};
`

const MoreNote = styled.p`
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
  text-align: center;
  margin: ${({ theme }) => theme.space.xs} 0 0;
`

// Rendering all ~500 nodes at once is wasted work for a path the learner
// walks linearly — show recent history behind + a solid run ahead instead.
const BEHIND = 3
const AHEAD = 20

export default function Path() {
  const navigate = useNavigate()
  const { user, isLoading: isAuthLoading } = useAuth()
  const { references, isLoading: isReferencesLoading } = useSignReferences()
  const [progress] = useProgress()

  useEffect(() => {
    if (!isAuthLoading && !user) navigate('/login', { replace: true })
  }, [isAuthLoading, user, navigate])

  const levelPath = useMemo(
    () => (progress ? buildLevelPath(references, progress) : null),
    [references, progress],
  )

  if (isAuthLoading || !user || isReferencesLoading || !levelPath) {
    return (
      <Card>
        <p style={{ color: '#6B7290', fontSize: 13 }}>학습 경로를 불러오는 중...</p>
      </Card>
    )
  }

  const start = Math.max(0, levelPath.currentIndex - BEHIND)
  const end = Math.min(levelPath.nodes.length, levelPath.currentIndex + AHEAD)
  const visible = levelPath.nodes.slice(start, end)
  const remaining = levelPath.nodes.length - end

  return (
    <>
      <StatCard>
        <LevelBlock>
          <LevelLabel>현재 레벨</LevelLabel>
          <LevelBig>Lv.{levelPath.level}</LevelBig>
        </LevelBlock>
      </StatCard>

      <PathTrack>
        {visible.map((node, i) => {
          const globalIndex = start + i
          const state: 'done' | 'current' | 'locked' =
            node.done ? 'done' : globalIndex === levelPath.currentIndex ? 'current' : 'locked'
          const clickable = state !== 'locked'
          const offset = [0, 46, 0, -46][globalIndex % 4]

          return (
            <PathRowWrap key={node.id} $i={i}>
              {i > 0 && <PathConnector $filled={visible[i - 1].done} />}
              <div style={{ transform: `translateX(${offset}px)`, marginBottom: 24 }}>
                <NodeWrap>
                  <PathNodeButton
                    type="button"
                    $state={state}
                    disabled={!clickable}
                    onClick={() => clickable && navigate(`/lesson/${node.index}`)}
                    title={clickable ? `레슨 ${node.index} 시작하기` : '이전 레슨을 먼저 완료하세요'}
                  >
                    {node.index}
                  </PathNodeButton>
                  {state === 'done' && <DoneBadge>✓</DoneBadge>}
                  {state === 'current' && (
                    <StartPill $side={offset > 0 ? 'left' : 'right'} onClick={() => navigate(`/lesson/${node.index}`)}>
                      시작하기
                    </StartPill>
                  )}
                </NodeWrap>
              </div>
            </PathRowWrap>
          )
        })}
        {remaining > 0 && <MoreNote>+ {remaining}개 레슨 더 (계속 진행하면 나타납니다)</MoreNote>}
      </PathTrack>
    </>
  )
}
