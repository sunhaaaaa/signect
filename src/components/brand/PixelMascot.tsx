// "시니" (Sini) — Signect's mascot: a friendly open hand with a face, drawn
// as soft rounded-capsule shapes (not the old pixel-rect grid) to match the
// app's trendy-flat redesign. Overlapping same-color capsules merge into one
// smooth silhouette without needing a hand-authored path union.
//
// `variant="full"` extends the same hand/face as a head onto a full body
// (torso, arms, legs) with equippable hat/necklace/outfit layers, used by
// the mascot-customization panel — see lib/mascotItems.ts for the item data.
type Rect = [number, number, number, number]

// Capsule fingers (rx = w/2 rounds both ends into a pill), overlapping the
// palm base so the fill merges seamlessly.
const FINGER_PIXELS: Rect[] = [
  [3.4, 1.8, 2.5, 7.6], // index
  [6.55, -0.2, 2.7, 9.7], // middle
  [9.7, 1.8, 2.5, 7.6], // ring
  [12.5, 3.8, 2.2, 5.7], // pinky
]
const THUMB_PIXELS: Rect[] = [[-0.6, 7.2, 4.6, 6]]
const PALM_PIXELS: Rect[] = [[1.4, 6.6, 13.2, 9.6]]
const HAND_PIXELS: Rect[] = [...FINGER_PIXELS, ...THUMB_PIXELS, ...PALM_PIXELS]

// --- full-body extension, same coordinate space, placed below the head ---
const TORSO_PIXELS: Rect[] = [[4.6, 17, 6.8, 8.4]]
const ARM_PIXELS: Rect[] = [
  [0.8, 18, 3.2, 6.6], // left arm
  [12, 18, 3.2, 6.6], // right arm
]
const LEG_PIXELS: Rect[] = [
  [4.2, 25, 3.2, 7.2], // left leg
  [8.6, 25, 3.2, 7.2], // right leg
]

// Torso/arms share the head's skin tone (`handColor`) — not part of the
// customizable "outfit" slot. `outfitColor` colors only the legs (shorts),
// see lib/mascotItems.ts.

export type HatId = 'none' | 'beanie' | 'ribbon' | 'crown'
export type NecklaceId = 'none' | 'chain' | 'pendant'

function RoundRects({ rects, fill }: { rects: Rect[]; fill: string }) {
  return (
    <g fill={fill}>
      {rects.map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} rx={Math.min(w, h) / 2} />
      ))}
    </g>
  )
}

function Hat({ hat, color }: { hat: Exclude<HatId, 'none'>; color: string }) {
  if (hat === 'beanie') {
    return (
      <g fill={color}>
        <rect x={4.4} y={-4.4} width={7.2} height={5.2} rx={2.6} />
        <rect x={3.8} y={-0.6} width={8.4} height={1.6} rx={0.8} />
      </g>
    )
  }
  if (hat === 'ribbon') {
    return (
      <g fill={color}>
        <circle cx={6.2} cy={-1.6} r={1.9} />
        <circle cx={9.8} cy={-1.6} r={1.9} />
        <circle cx={8} cy={-1.6} r={1.1} fill="#fff" opacity={0.35} />
      </g>
    )
  }
  return (
    <g fill={color}>
      <path d="M 3.8 -1.5 L 5.6 -5 L 8 -2 L 10.4 -5 L 12.2 -1.5 Z" />
      <rect x={3.8} y={-1.8} width={8.4} height={2} rx={1} />
    </g>
  )
}

function Necklace({ necklace, color }: { necklace: Exclude<NecklaceId, 'none'>; color: string }) {
  if (necklace === 'chain') {
    return <rect x={5} y={17.2} width={6} height={1.4} rx={0.7} fill={color} />
  }
  return (
    <g fill={color}>
      <rect x={5} y={17.2} width={6} height={1.4} rx={0.7} />
      <circle cx={8} cy={19.4} r={1.3} />
    </g>
  )
}

export function PixelMascot({
  size = 96,
  handColor = '#FFC93C',
  outlineColor = '#16161D',
  simple = false,
  variant = 'icon',
  outfitColor = '#2E9BFF',
  hat = 'none',
  necklace = 'none',
}: {
  size?: number
  handColor?: string
  outlineColor?: string
  /** Silhouette only — no face. For small icon contexts (header badge, favicon). Ignored when variant="full". */
  simple?: boolean
  /** "icon" (default): head/hand only, matches existing usage. "full": whole body + equipment. */
  variant?: 'icon' | 'full'
  /** Shorts color (legs only) — torso/arms follow `handColor` instead. */
  outfitColor?: string
  hat?: HatId
  necklace?: NecklaceId
}) {
  if (variant === 'full') {
    return (
      <svg
        width={(size * 16) / 34}
        height={size}
        viewBox="-2 -7 20 41"
        role="img"
        aria-label="시니"
      >
        <ellipse cx={8} cy={33.4} rx={6.5} ry={1.3} fill="#16161D" opacity={0.1} />
        <RoundRects rects={ARM_PIXELS} fill={handColor} />
        <RoundRects rects={TORSO_PIXELS} fill={handColor} />
        <RoundRects rects={LEG_PIXELS} fill={outfitColor} />
        <RoundRects rects={HAND_PIXELS} fill={handColor} />
        <circle cx={5.5} cy={10.4} r={0.85} fill={outlineColor} />
        <circle cx={9.3} cy={10.4} r={0.85} fill={outlineColor} />
        <path
          d="M 5.5 13 Q 7.4 14.7 9.3 13"
          fill="none"
          stroke={outlineColor}
          strokeWidth={0.9}
          strokeLinecap="round"
        />
        {hat !== 'none' && <Hat hat={hat} color={hatColorFor(hat)} />}
        {necklace !== 'none' && <Necklace necklace={necklace} color={necklaceColorFor(necklace)} />}
      </svg>
    )
  }

  return (
    <svg width={size} height={(size * 18) / 16} viewBox="-1 0 17 18" role="img" aria-label="시니">
      <RoundRects rects={HAND_PIXELS} fill={handColor} />
      {!simple && (
        <>
          <circle cx={5.5} cy={10.4} r={0.9} fill={outlineColor} />
          <circle cx={9.3} cy={10.4} r={0.9} fill={outlineColor} />
          <path
            d="M 5.5 13 Q 7.4 14.7 9.3 13"
            fill="none"
            stroke={outlineColor}
            strokeWidth={0.95}
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  )
}

function hatColorFor(hat: Exclude<HatId, 'none'>): string {
  return { beanie: '#2E9BFF', ribbon: '#E5527A', crown: '#FFC93C' }[hat]
}

function necklaceColorFor(necklace: Exclude<NecklaceId, 'none'>): string {
  return { chain: '#C9D6E3', pendant: '#FFC93C' }[necklace]
}
