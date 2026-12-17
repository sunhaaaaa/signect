import { useMemo } from 'react'
import styled, { keyframes } from 'styled-components'

const fall = keyframes`
  0% { opacity: 1; transform: translate(0, 0) rotate(0deg); }
  100% { opacity: 0; transform: translate(var(--dx), var(--dy)) rotate(var(--rot)); }
`

const Layer = styled.div`
  position: fixed;
  inset: 0;
  z-index: 60;
  pointer-events: none;
  overflow: hidden;
`

const Piece = styled.span`
  position: absolute;
  left: 50%;
  top: 38%;
  width: var(--w);
  height: var(--h);
  border-radius: var(--r);
  background: var(--c);
  animation: ${fall} var(--t) cubic-bezier(0.2, 0.7, 0.4, 1) var(--d) both;
`

const COLORS = ['#FFC93C', '#2E9BFF', '#34C759', '#FF6B8B', '#8E7CFF']

// Deterministic spread (no Math.random during render) so a burst looks the
// same on every re-render of the same key.
function spec(i: number, count: number) {
  const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.35
  const power = 150 + ((i * 53) % 190)
  return {
    dx: Math.cos(angle) * power,
    dy: Math.sin(angle) * power * 0.7 + 150 + ((i * 29) % 90),
    rot: ((i * 97) % 720) - 360,
    w: 6 + (i % 3) * 3,
    h: 8 + ((i + 1) % 3) * 4,
    r: i % 4 === 0 ? '50%' : '2px',
    c: COLORS[i % COLORS.length],
    t: 0.9 + ((i * 7) % 6) / 10,
    d: ((i * 11) % 8) / 100,
  }
}

const reduced = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** One-shot celebration: remount with a new `burstKey` to fire again. */
export function Confetti({ burstKey, count = 36 }: { burstKey: string | number; count?: number }) {
  const pieces = useMemo(() => Array.from({ length: count }, (_, i) => spec(i, count)), [count])
  if (reduced()) return null

  return (
    <Layer key={burstKey} aria-hidden="true">
      {pieces.map((p, i) => (
        <Piece
          key={i}
          style={
            {
              '--dx': `${p.dx}px`,
              '--dy': `${p.dy}px`,
              '--rot': `${p.rot}deg`,
              '--w': `${p.w}px`,
              '--h': `${p.h}px`,
              '--r': p.r,
              '--c': p.c,
              '--t': `${p.t}s`,
              '--d': `${p.d}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </Layer>
  )
}
