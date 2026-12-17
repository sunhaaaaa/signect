// "시니" (Sini) — Signect's mascot: a round mochi-blob with tiny ears, rosy
// hatched cheeks and a little hand held up in a wave (the sign-language nod).
// Soft thick outline + flat pastel fill, same idea as the "small round
// creature" sticker style — drawn from scratch, not a copy of any character.
//
// The export name stays `PixelMascot` (a leftover from the old pixel-grid
// version) so Header/Home/Login/MyPage/NotFound and lib/mascotItems.ts keep
// working untouched; only the drawing changed.
//
// `variant="icon"`: head + waving hand (logo, hero, 404).
// `variant="full"`: the same blob grown into a bean body with feet, equippable
// hat / necklace and shorts, used by the mascot-customization panel — item
// data lives in lib/mascotItems.ts.
import { useId, type ReactNode } from 'react'
import styled, { css, keyframes } from 'styled-components'

export type HatId = 'none' | 'beanie' | 'ribbon' | 'crown'
export type NecklaceId = 'none' | 'chain' | 'pendant'

const INK = '#2F2528' // warm near-black — softer than pure black on pastel fills
const BLUSH = '#FF9FB2'
const BLUSH_INK = '#E9708A'
const SW = 3.2 // outline width in viewBox units

/** Mixes a #rrggbb color toward white so every palette item stays a soft pastel and the dark face stays legible. */
function pastel(hex: string, amount = 0.42): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return hex
  const n = parseInt(m[1], 16)
  const mix = (c: number) => Math.round(c + (255 - c) * amount)
  const r = mix((n >> 16) & 255)
  const g = mix((n >> 8) & 255)
  const b = mix(n & 255)
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

/**
 * Draws `children` as one merged silhouette with a clean outer outline:
 * a fat ink-stroked copy underneath, the fill-only copy on top. Overlapping
 * shapes therefore fuse without internal seams (no path union needed).
 */
function Silhouette({ children, fill, ink, sw = SW }: { children: ReactNode; fill: string; ink: string; sw?: number }) {
  return (
    <>
      <g fill={ink} stroke={ink} strokeWidth={sw * 2} strokeLinejoin="round">
        {children}
      </g>
      <g fill={fill}>{children}</g>
    </>
  )
}

const wave = keyframes`
  0%, 55%, 100% { transform: rotate(0deg); }
  62% { transform: rotate(14deg); }
  70% { transform: rotate(-8deg); }
  78% { transform: rotate(12deg); }
  86% { transform: rotate(-4deg); }
`

// transform-box: fill-box makes the origin the hand's own bounding box, so it
// pivots at its wrist (bottom-center) rather than the SVG's top-left corner.
const WaveGroup = styled.g<{ $on: boolean }>`
  transform-box: fill-box;
  transform-origin: 50% 90%;
  ${({ $on }) =>
    $on
      ? css`
          animation: ${wave} 3.2s ease-in-out infinite;
        `
      : ''}
`

function HandShapes() {
  return (
    <>
      <rect x={-10.2} y={-21} width={5.8} height={17} rx={2.9} />
      <rect x={-3} y={-26} width={6} height={22} rx={3} />
      <rect x={3.6} y={-22.5} width={5.8} height={18.5} rx={2.9} />
      <rect x={9.6} y={-16.5} width={5} height={13.5} rx={2.5} />
      <ellipse cx={-11} cy={2.5} rx={4.8} ry={7} transform="rotate(-38 -11 2.5)" />
      <ellipse cx={0} cy={1} rx={11.5} ry={10.5} />
    </>
  )
}

function Hand({ x, y, rotate, fill, animated }: { x: number; y: number; rotate: number; fill: string; animated: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <WaveGroup $on={animated}>
        <Silhouette fill={fill} ink={INK}>
          <HandShapes />
        </Silhouette>
        {/* knuckle creases — keep the mitten reading as fingers */}
        <g fill="none" stroke={INK} strokeWidth={1.7} strokeLinecap="round">
          <path d="M -3.7 -10 V -4.5" />
          <path d="M 3.3 -10 V -4.5" />
          <path d="M 9.5 -6 V -2" />
        </g>
      </WaveGroup>
    </g>
  )
}

function Face({ cx = 53, y = 60, simple }: { cx?: number; y?: number; simple: boolean }) {
  if (simple) return null
  const eyeDx = 17
  const cheekDx = 25
  return (
    <g>
      {/* cheeks: soft blush with three hatch ticks */}
      {[-1, 1].map((s) => {
        const x = cx + s * cheekDx
        return (
          <g key={s}>
            <ellipse cx={x} cy={y + 9} rx={8.2} ry={5.6} fill={BLUSH} />
            <g stroke={BLUSH_INK} strokeWidth={1.5} strokeLinecap="round">
              <path d={`M ${x - 3.6} ${y + 10.8} l 1.6 -3.6`} />
              <path d={`M ${x - 0.4} ${y + 10.8} l 1.6 -3.6`} />
              <path d={`M ${x + 2.8} ${y + 10.8} l 1.6 -3.6`} />
            </g>
          </g>
        )
      })}
      {/* eyes: glossy ovals with a big + small highlight */}
      {[-1, 1].map((s) => {
        const x = cx + s * eyeDx
        return (
          <g key={s}>
            <ellipse cx={x} cy={y} rx={4.6} ry={5.6} fill={INK} />
            <circle cx={x + 1.5} cy={y - 2.1} r={1.9} fill="#fff" />
            <circle cx={x - 1.4} cy={y + 2.3} r={0.9} fill="#fff" />
          </g>
        )
      })}
      {/* tiny "w" mouth */}
      <path
        d={`M ${cx - 5} ${y + 7} q 2.5 4.6 5 0 q 2.5 4.6 5 0`}
        fill="none"
        stroke={INK}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  )
}

// --- head ------------------------------------------------------------------
const HEAD_PATH =
  'M 8 62 C 8 38 28 22 53 22 C 78 22 98 38 98 62 C 98 86 78 98 53 98 C 28 98 8 86 8 62 Z'

function Ears({ body, ink }: { body: string; ink: string }) {
  return (
    <>
      <Silhouette fill={body} ink={ink}>
        <circle cx={27} cy={27} r={11.5} />
        <circle cx={79} cy={27} r={11.5} />
      </Silhouette>
      <circle cx={27.6} cy={28.2} r={6} fill={BLUSH} opacity={0.75} />
      <circle cx={78.4} cy={28.2} r={6} fill={BLUSH} opacity={0.75} />
    </>
  )
}

function Hat({ hat, color }: { hat: Exclude<HatId, 'none'>; color: string }) {
  const stroke = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const }
  if (hat === 'beanie') {
    return (
      <g>
        <circle cx={53} cy={4} r={6.2} fill="#fff" {...stroke} />
        <path d="M 28 27 C 28 6 78 6 78 27 Z" fill={color} {...stroke} />
        <rect x={25.5} y={23} width={55} height={10} rx={5} fill={color} {...stroke} />
        <g stroke={INK} strokeWidth={1.4} strokeLinecap="round" opacity={0.35}>
          <path d="M 36 24 V 32" />
          <path d="M 44.5 24 V 32" />
          <path d="M 53 24 V 32" />
          <path d="M 61.5 24 V 32" />
          <path d="M 70 24 V 32" />
        </g>
      </g>
    )
  }
  if (hat === 'ribbon') {
    return (
      <g transform="translate(80 15)">
        <ellipse cx={-8} cy={-1} rx={8} ry={5.6} transform="rotate(-24 -8 -1)" fill={color} {...stroke} />
        <ellipse cx={8} cy={-1} rx={8} ry={5.6} transform="rotate(24 8 -1)" fill={color} {...stroke} />
        <circle cx={0} cy={1} r={3.8} fill={color} {...stroke} />
        <circle cx={-0.8} cy={0} r={1} fill="#fff" opacity={0.6} />
      </g>
    )
  }
  return (
    <g>
      <path d="M 33 27 L 35 6 L 44.5 16 L 53 2 L 61.5 16 L 71 6 L 73 27 Z" fill={color} {...stroke} />
      <circle cx={53} cy={22} r={2.3} fill="#FF6B8A" />
      <circle cx={42} cy={22.5} r={1.7} fill="#5BC0FF" />
      <circle cx={64} cy={22.5} r={1.7} fill="#5BC0FF" />
    </g>
  )
}

function Necklace({ necklace, color, y = 90 }: { necklace: Exclude<NecklaceId, 'none'>; color: string; y?: number }) {
  const d = `M 34 ${y - 4} Q 53 ${y + 9} 72 ${y - 4}`
  return (
    <g>
      <path d={d} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
      {necklace === 'pendant' && (
        <>
          <circle cx={53} cy={y + 4.2} r={4.8} fill={color} stroke={INK} strokeWidth={2.6} />
          <circle cx={51.8} cy={y + 2.8} r={1.1} fill="#fff" opacity={0.8} />
        </>
      )}
    </g>
  )
}

export function PixelMascot({
  size = 96,
  handColor = '#FFC93C',
  outlineColor = INK,
  simple = false,
  variant = 'icon',
  outfitColor = '#2E9BFF',
  hat = 'none',
  necklace = 'none',
  waving = false,
}: {
  /** Width in px for the icon variant, height in px for the full variant. */
  size?: number
  /** Body color — softened toward white so every palette stays pastel. */
  handColor?: string
  outlineColor?: string
  /** No face — for tiny silhouette contexts. Ignored when variant="full". */
  simple?: boolean
  /** "icon" (default): head + waving hand. "full": whole body + equipment. */
  variant?: 'icon' | 'full'
  /** Shorts color (full variant only). */
  outfitColor?: string
  hat?: HatId
  necklace?: NecklaceId
  /** Loops a periodic hand wave (respects prefers-reduced-motion via the global override). */
  waving?: boolean
}) {
  const uid = useId()
  const body = pastel(handColor)

  if (variant === 'full') {
    const clipId = `sini-body-${uid.replace(/:/g, '')}`
    // Bean body: the head blob stretched down into a soft rounded-rectangle.
    const bodyPath =
      'M 8 62 C 8 38 28 22 53 22 C 78 22 98 38 98 62 C 98 76 97 88 98 102 C 99 122 80 132 53 132 C 26 132 7 122 8 102 C 9 88 8 76 8 62 Z'
    return (
      <svg
        width={(size * 124) / 158}
        height={size}
        viewBox="0 -6 124 158"
        role="img"
        aria-label="시니"
        style={{ overflow: 'visible' }}
      >
        <ellipse cx={53} cy={145} rx={34} ry={4.6} fill={INK} opacity={0.1} />
        {/* feet */}
        <Silhouette fill={body} ink={outlineColor}>
          <ellipse cx={36} cy={134} rx={11} ry={7} />
          <ellipse cx={70} cy={134} rx={11} ry={7} />
        </Silhouette>
        <Ears body={body} ink={outlineColor} />
        <Silhouette fill={body} ink={outlineColor}>
          <path d={bodyPath} />
        </Silhouette>
        <clipPath id={clipId}>
          <path d={bodyPath} />
        </clipPath>
        {/* shorts */}
        <g clipPath={`url(#${clipId})`}>
          <rect x={0} y={103} width={110} height={40} fill={outfitColor} />
          <rect x={0} y={103} width={110} height={4} fill="#fff" opacity={0.22} />
          <path d="M 0 103 H 110" stroke={outlineColor} strokeWidth={2.4} />
          <path d="M 53 118 V 134" stroke={outlineColor} strokeWidth={2.4} strokeLinecap="round" />
        </g>
        <path d={bodyPath} fill="none" stroke={outlineColor} strokeWidth={SW} strokeLinejoin="round" />
        <path d="M 22 46 Q 28 36 40 32" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.5} />
        <Face simple={false} y={58} />
        {necklace !== 'none' && <Necklace necklace={necklace} color={necklaceColorFor(necklace)} y={92} />}
        {hat !== 'none' && <Hat hat={hat} color={hatColorFor(hat)} />}
        {/* little side arm + waving hand */}
        <Hand x={107} y={74} rotate={12} fill={body} animated={waving} />
        <Silhouette fill={body} ink={outlineColor}>
          <ellipse cx={5} cy={90} rx={6} ry={9} transform="rotate(14 5 90)" />
        </Silhouette>
      </svg>
    )
  }

  return (
    <svg
      width={size}
      height={(size * 108) / 124}
      viewBox="0 0 124 108"
      role="img"
      aria-label="시니"
      style={{ overflow: 'visible' }}
    >
      <ellipse cx={53} cy={103} rx={34} ry={4.2} fill={INK} opacity={0.08} />
      <Ears body={body} ink={outlineColor} />
      <Silhouette fill={body} ink={outlineColor}>
        <path d={HEAD_PATH} />
      </Silhouette>
      <path d="M 22 46 Q 28 36 40 32" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.5} />
      <Face simple={simple} />
      <Hand x={104} y={62} rotate={12} fill={body} animated={waving} />
    </svg>
  )
}

function hatColorFor(hat: Exclude<HatId, 'none'>): string {
  return { beanie: '#5BA8FF', ribbon: '#FF6F96', crown: '#FFCB3D' }[hat]
}

function necklaceColorFor(necklace: Exclude<NecklaceId, 'none'>): string {
  return { chain: '#AEBFD3', pendant: '#FFCB3D' }[necklace]
}
