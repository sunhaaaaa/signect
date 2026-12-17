import { useEffect } from 'react'
import styled, { keyframes } from 'styled-components'
import { haptic, playSfx } from '../../lib/sfx'
import { shake } from '../../styles/motion'

const popIn = keyframes`
  0% { opacity: 0; transform: scale(0.5) translateY(8px); }
  65% { transform: scale(1.12) translateY(0); }
  100% { opacity: 1; transform: scale(1) translateY(0); }
`

const ringFill = keyframes`
  from { stroke-dashoffset: 352; }
`

const checkDraw = keyframes`
  from { stroke-dashoffset: 22; }
  to { stroke-dashoffset: 0; }
`

const burst = keyframes`
  0% { opacity: 1; transform: translate(0, 0) scale(1); }
  100% { opacity: 0; transform: translate(var(--bx), var(--by)) scale(0.3); }
`

const Overlay = styled.div`
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: center;
`

const Ring = styled.div`
  animation: ${popIn} 0.5s cubic-bezier(0.3, 0.7, 0.3, 1.4) both;
  position: relative;
  width: 132px;
  height: 132px;
  display: flex;
  align-items: center;
  justify-content: center;
`

const RingSvg = styled.svg`
  position: absolute;
  inset: 0;
  transform: rotate(-90deg);
`

const RingFillCircle = styled.circle<{ $offset: number }>`
  animation: ${ringFill} 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) 0.05s both;
  stroke-dashoffset: ${({ $offset }) => $offset};
`

const Content = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
`

const CheckPath = styled.path`
  stroke-dasharray: 22;
  animation: ${checkDraw} 0.32s ease-out 0.18s both;
`

const Score = styled.div`
  font-size: 26px;
  font-weight: 900;
  color: #fff;
`

const Caption = styled.div`
  font-size: 10.5px;
  font-weight: 700;
  color: #b9f3c9;
`

const BurstDot = styled.span<{ $bx: number; $by: number; $delay: number; $size: number; $color: string }>`
  position: absolute;
  width: ${({ $size }) => $size}px;
  height: ${({ $size }) => $size}px;
  border-radius: 999px;
  background: ${({ $color }) => $color};
  animation: ${burst} 0.6s ease-out ${({ $delay }) => $delay}s both;
  --bx: ${({ $bx }) => $bx}px;
  --by: ${({ $by }) => $by}px;
`

const BURST_DOTS = [
  { bx: -46, by: -30, delay: 0, size: 6, color: '#FFC93C' },
  { bx: 48, by: -26, delay: 0.04, size: 5, color: '#2E9BFF' },
  { bx: -40, by: 34, delay: 0.08, size: 5, color: '#34C759' },
  { bx: 44, by: 32, delay: 0.05, size: 6, color: '#FFC93C' },
]

/** The "just verified correct" moment for word matching — a filling
 * success ring, a drawn-in checkmark, and a small particle burst, replacing
 * a plain "일치도 96%" text badge for the one event that's the whole point
 * of the app (실시간 검증). Circumference below matches r=56. */
export function MatchCelebration({ score }: { score: number }) {
  const circumference = 352
  // Mounting == "just verified correct", so the chime lives with the visual.
  useEffect(() => {
    playSfx('correct')
    haptic(18)
  }, [])
  const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100)

  return (
    <Overlay>
      <Ring>
        <RingSvg width="132" height="132" viewBox="0 0 132 132">
          <circle cx="66" cy="66" r="56" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="10" />
          <RingFillCircle
            $offset={offset}
            cx="66"
            cy="66"
            r="56"
            fill="none"
            stroke="#34C759"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
          />
        </RingSvg>
        <Content>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#34C759" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <CheckPath d="M4 12.5 9.5 18 20 6" />
          </svg>
          <Score>{score}%</Score>
          <Caption>정답</Caption>
        </Content>
        {BURST_DOTS.map((d, i) => (
          <BurstDot key={i} $bx={d.bx} $by={d.by} $delay={d.delay} $size={d.size} $color={d.color} />
        ))}
      </Ring>
    </Overlay>
  )
}

const xDraw = keyframes`
  from { stroke-dashoffset: 34; }
  to { stroke-dashoffset: 0; }
`

const MissRing = styled.div`
  animation:
    ${popIn} 0.5s cubic-bezier(0.3, 0.7, 0.3, 1.4) both,
    ${shake} 0.5s ease-out 0.08s both;
  position: relative;
  width: 132px;
  height: 132px;
  display: flex;
  align-items: center;
  justify-content: center;
`

const XPath = styled.path`
  stroke-dasharray: 17;
  animation: ${xDraw} 0.26s ease-out 0.18s both;
`

const MissCaption = styled.div`
  font-size: 10.5px;
  font-weight: 700;
  color: #f7b4b4;
`

/** The "just verified wrong" counterpart to MatchCelebration — same ring
 * language (so a learner reads "attempt scored" either way) but in the
 * app's error red, a drawn-in X instead of a check, and a short shake
 * instead of a particle burst (a miss isn't a reward moment). Score still
 * shows — "68%, so close" is more useful feedback than nothing. */
export function MatchMiss({ score }: { score: number }) {
  const circumference = 352
  useEffect(() => {
    playSfx('wrong')
    haptic([30, 40, 30])
  }, [])
  const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100)

  return (
    <Overlay>
      <MissRing>
        <RingSvg width="132" height="132" viewBox="0 0 132 132">
          <circle cx="66" cy="66" r="56" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="10" />
          <RingFillCircle
            $offset={offset}
            cx="66"
            cy="66"
            r="56"
            fill="none"
            stroke="#E5383B"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
          />
        </RingSvg>
        <Content>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#E5383B" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <XPath d="M6 6 18 18" />
            <XPath d="M18 6 6 18" />
          </svg>
          <Score>{score}%</Score>
          <MissCaption>오답</MissCaption>
        </Content>
      </MissRing>
    </Overlay>
  )
}
