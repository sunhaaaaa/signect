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
function handSpan(points: { x: number; y: number }[], aspect: number): number {
  const wrist = points[WRIST]
  const mid = points[MIDDLE_MCP]
  const span = Math.hypot((mid.x - wrist.x) * aspect, mid.y - wrist.y)
  return span > 1e-6 ? span : 1
}

/**
 * Same as {@link normalizeLandmarks}, but additionally divides by hand span
 * and undoes MediaPipe's per-axis normalization.
 *
 * MediaPipe reports x as a fraction of the frame WIDTH and y as a fraction of
 * the frame HEIGHT, so on a 16:9 webcam a horizontal step looks 56% as long as
 * an equal vertical one. The AIHub references are in square pixels, so left
 * alone, every live hand arrives horizontally squashed and cosine/DTW scores
 * drop (measured offline: AUC 0.897 -> 0.886 at 16:9, correct-sign acceptance
 * 88% -> 85%). Passing `aspect` = videoWidth / videoHeight rescales x back to
 * the same units as y. Defaults to 1 (no correction) when unknown.
 *
 * Dividing by span also keeps frames comparable within one recording as the
 * hand drifts toward or away from the camera.
 */
export function normalizeLandmarksScaled(landmarks: NormalizedLandmark[], aspect = 1): number[] {
  const wrist = landmarks[WRIST]
  const span = handSpan(landmarks, aspect)
  const vector: number[] = []
  for (const point of landmarks) {
    vector.push(((point.x - wrist.x) * aspect) / span, (point.y - wrist.y) / span)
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
  // Word references ship with an empty `vector` (see scripts/slim-word-references.mjs);
  // comparing against one must read as "no similarity", not NaN.
  if (a.length !== b.length || a.length === 0) return 0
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

/**
 * Subtracts the centroid of the hand's (x, y) landmarks from every point.
 *
 * Wrist-relative vectors of ANY two hands share one big component: the
 * fingers all radiate away from the wrist. Plain cosine on them therefore
 * rates two unrelated hand shapes at 0.5–0.9 — which, after the old
 * (cos+1)/2 mapping, read as 75–95 points for a wrong sign. Removing the
 * centroid leaves only what makes the shapes differ.
 */
export function centerVector(vector: number[]): number[] {
  const pairs = Math.floor(vector.length / 2)
  if (pairs === 0) return []
  let mx = 0
  let my = 0
  for (let i = 0; i < pairs; i++) {
    mx += vector[2 * i]
    my += vector[2 * i + 1]
  }
  mx /= pairs
  my /= pairs
  return vector.map((value, i) => (i % 2 === 0 ? value - mx : value - my))
}

/** Cosine similarity after {@link centerVector} — the shape-similarity used for scoring. */
export function centeredCosineSimilarity(a: number[], b: number[]): number {
  return cosineSimilarity(centerVector(a), centerVector(b))
}

type ScoreCurve = ReadonlyArray<readonly [similarity: number, score: number]>

/**
 * Calibration anchors measured on the offline benchmarks (centered cosine):
 *  - static signs (41 captured 자음/모음/숫자, noisy live-like queries): same sign
 *    sits at 0.96–0.99, a different sign has a median of ~0.2, so 0.90 is the
 *    decision boundary (TPR 93–100%, FPR ≤2%).
 *  - words (DTW average, cross-signer, scripts/eval-realistic.mjs): wrong words
 *    have a median of ~0.55, right ones ~0.94; 0.82 is the decision boundary
 *    (TPR 89%, FPR 5%).
 * Both boundaries map to {@link PASS_SCORE}, so "80점 이상" means the same
 * thing everywhere and an unrelated sign reads as a low score, not 80+.
 */
export const PASS_SCORE = 80
export const STATIC_SCORE_CURVE: ScoreCurve = [
  [0.4, 0],
  [0.9, PASS_SCORE],
  [0.97, 93],
  [1, 100],
]
export const WORD_SCORE_CURVE: ScoreCurve = [
  [0.3, 0],
  [0.55, 30],
  [0.82, PASS_SCORE],
  [0.94, 92],
  [1, 100],
]

/** Piecewise-linear lookup through the anchors, clamped to 0..100. */
export function applyScoreCurve(similarity: number, curve: ScoreCurve): number {
  if (!(similarity > curve[0][0])) return curve[0][1]
  const last = curve[curve.length - 1]
  if (similarity >= last[0]) return last[1]
  for (let i = 1; i < curve.length; i++) {
    const [x1, y1] = curve[i]
    if (similarity <= x1) {
      const [x0, y0] = curve[i - 1]
      return Math.round(y0 + ((similarity - x0) / (x1 - x0)) * (y1 - y0))
    }
  }
  return last[1]
}

/** Centered-cosine similarity of a static hand shape → 0-100 score. */
export const staticSimilarityToScore = (similarity: number) => applyScoreCurve(similarity, STATIC_SCORE_CURVE)
/** DTW-averaged centered-cosine similarity of a word motion → 0-100 score. */
export const wordSimilarityToScore = (similarity: number) => applyScoreCurve(similarity, WORD_SCORE_CURVE)

export function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i]
    sum += diff * diff
  }
  return Math.sqrt(sum)
}
