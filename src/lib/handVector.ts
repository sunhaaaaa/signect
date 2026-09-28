import type { NormalizedLandmark } from '@mediapipe/tasks-vision'

const WRIST = 0
const MIDDLE_MCP = 9

/**
 * Flattens 21 hand landmarks into a 42-dim (x, y) vector, relative to the
 * wrist. Cosine similarity is naturally scale-invariant for uniform zoom, so
 * no explicit scale normalization is applied here — only translation.
 *
 * z is intentionally dropped: MediaPipe's monocular z is noisy, and the
 * AIHub reference dataset (OpenPose-derived) has no z at all — keeping
 * vectors 2D-only means live camera vectors and pre-built reference vectors
 * stay directly comparable.
 *
 * Used for consonant/vowel/number matching, where every reference was
 * captured through this exact function via /dev/capture — live and
 * reference vectors are self-consistent by construction, so this is left
 * untouched rather than switched to the hand-scaled variant below (which
 * would require re-capturing all of them).
 */
export function normalizeLandmarks(landmarks: NormalizedLandmark[]): number[] {
  const wrist = landmarks[WRIST]
  const vector: number[] = []
  for (const point of landmarks) {
    vector.push(point.x - wrist.x, point.y - wrist.y)
  }
  return vector
}

/** Euclidean distance from the wrist to the middle-finger MCP knuckle — a
 * roughly constant "bone length" reference. */
function handSpan(points: { x: number; y: number }[]): number {
  const wrist = points[WRIST]
  const mid = points[MIDDLE_MCP]
  const span = Math.hypot(mid.x - wrist.x, mid.y - wrist.y)
  return span > 1e-6 ? span : 1
}

/**
 * Same as {@link normalizeLandmarks}, but additionally divides by hand span.
 *
 * NOTE on what this does and doesn't fix: cosine similarity already ignores
 * a single uniform scalar applied to an entire vector, so dividing a whole
 * *frame* by one span value does not, by itself, correct for a live
 * camera's resolution/distance differing from AIHub's studio camera — that
 * mismatch is anisotropic (MediaPipe normalizes x by frame width and y by
 * frame height separately, two different divisors), and per-frame division
 * by a single scalar can't undo an anisotropic distortion. Measured this
 * directly: a synthetic same-camera-vs-different-camera DTW test scored
 * ~99.5/100 either way.
 *
 * What this DOES help with is *within* a single recording: the hand's
 * apparent size drifts a little frame to frame as the signer's hand moves
 * closer to or further from the camera during the sign, and MediaPipe's
 * tracking jitters the span slightly too — dividing each frame by its own
 * span keeps frames comparable to each other despite that drift, which the
 * plain wrist-relative version doesn't. Real but modest (~0.5pt score
 * improvement in testing); kept for that reason, not as a fix for the
 * camera-to-camera scale gap (a true fix for that needs the live frame's
 * actual pixel width/height, not implemented here — see conversation notes).
 */
export function normalizeLandmarksScaled(landmarks: NormalizedLandmark[]): number[] {
  const wrist = landmarks[WRIST]
  const span = handSpan(landmarks)
  const vector: number[] = []
  for (const point of landmarks) {
    vector.push((point.x - wrist.x) / span, (point.y - wrist.y) / span)
  }
  return vector
}

/**
 * Horizontally flips a wrist-relative (x, y) vector — negates every x
 * component, keeps y. A left hand's shape and its mirror-image right hand
 * produce vectors related exactly this way, so matching a live vector
 * against both a reference and its mirror makes left/right-handed signers
 * (and camera-mirroring differences) match equally well.
 */
export function mirrorVector(vector: number[]): number[] {
  const mirrored = new Array(vector.length)
  for (let i = 0; i < vector.length; i += 2) {
    mirrored[i] = -vector[i]
    mirrored[i + 1] = vector[i + 1]
  }
  return mirrored
}

export function mirrorSequence(sequence: number[][]): number[][] {
  return sequence.map(mirrorVector)
}

export function averageVectors(vectors: number[][]): number[] {
  if (vectors.length === 0) return []
  const length = vectors[0].length
  const sum = new Array(length).fill(0)
  for (const vector of vectors) {
    for (let i = 0; i < length; i++) sum[i] += vector[i]
  }
  return sum.map((value) => value / vectors.length)
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  if (normA === 0 || normB === 0) return 0
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

export function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i]
    sum += diff * diff
  }
  return Math.sqrt(sum)
}

/** Maps cosine similarity (-1..1) to a 0-100 match score. */
export function similarityToScore(similarity: number): number {
  const clamped = Math.min(1, Math.max(-1, similarity))
  return Math.round(((clamped + 1) / 2) * 100)
}
