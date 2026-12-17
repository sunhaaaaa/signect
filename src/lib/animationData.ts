export type Point = [number, number]

export interface AnimFrame {
  pose: Point[]
  left: Point[]
  right: Point[]
}

export interface AnimData {
  id: string
  label: string
  fps: number
  frames: AnimFrame[]
}

const animationCache = new Map<string, Promise<AnimData | null>>()

export function fetchAnimation(baseId: string): Promise<AnimData | null> {
  if (!animationCache.has(baseId)) {
    animationCache.set(
      baseId,
      fetch(`/data/animations/${baseId}.json`)
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
        .catch(() => {
          // Drop the cache entry rather than permanently caching a `null`
          // result — a transient network blip or a word whose animation
          // file genuinely hadn't landed yet (the reference dataset is
          // actively growing) would otherwise "not found" that word for
          // the rest of the session with no way to recover short of a full
          // reload. This caller still resolves to null so it isn't left
          // hanging; the next fetchAnimation(baseId) call just retries.
          animationCache.delete(baseId)
          return null
        }),
    )
  }
  return animationCache.get(baseId)!
}

function isValidPoint([x, y]: Point) {
  return x >= 0 && y >= 0
}

const MIDDLE_MCP = 9

/** Same hand-span concept as handVector.ts's handSpan, over raw pixel points. */
function handSpan(hand: Point[]): number {
  const [wx, wy] = hand[0]
  const [mx, my] = hand[MIDDLE_MCP]
  const span = Math.hypot(mx - wx, my - wy)
  return span > 1e-6 ? span : 1
}

/**
 * Extracts a wrist-relative (x, y) vector sequence for whichever hand has
 * more valid frames — the same "active hand" a live single-hand recording
 * would produce, so the two are directly comparable via DTW. Each frame is
 * also divided by that frame's own hand span (wrist-to-middle-MCP
 * distance), matching useMotionRecorder's normalizeLandmarksScaled — see
 * that function's docstring for what this scaling does and doesn't fix
 * (keeps frames internally consistent despite hand-distance drift within a
 * clip; does not by itself correct AIHub's studio camera vs. a learner's
 * webcam having different pixel scales, which cosine similarity already
 * tolerates for the isotropic part anyway).
 */
export function extractDominantHandSequence(data: AnimData): number[][] {
  let leftValid = 0
  let rightValid = 0
  for (const frame of data.frames) {
    if (isValidPoint(frame.left[0])) leftValid++
    if (isValidPoint(frame.right[0])) rightValid++
  }
  const useLeft = leftValid >= rightValid

  const sequence: number[][] = []
  for (const frame of data.frames) {
    const hand = useLeft ? frame.left : frame.right
    const wrist = hand[0]
    if (!isValidPoint(wrist) || !isValidPoint(hand[MIDDLE_MCP])) continue
    const span = handSpan(hand)
    const vector: number[] = []
    for (const [x, y] of hand) vector.push((x - wrist[0]) / span, (y - wrist[1]) / span)
    sequence.push(vector)
  }
  return sequence
}
