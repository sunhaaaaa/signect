import { PASS_SCORE, centerVector, cosineSimilarity, mirrorSequence, wordSimilarityToScore } from './handVector'

// Below this frame-to-frame shape change, a frame counts as "not really
// moving yet/anymore" for trimming purposes — same order of magnitude as
// the near-static threshold used to flag bad AIHub reference data
// elsewhere, since it's measuring the same thing (avg 1-cosineSimilarity
// between consecutive frames).
const MOTION_THRESHOLD = 0.0015
// Frames of slack kept on each side of the detected motion, so the trim
// doesn't clip the pose right at the edge of the real sign.
const TRIM_PADDING = 2
const MIN_TRIMMED_LENGTH = 5

/**
 * Trims the near-static lead-in/lead-out from a live recording before DTW
 * scoring. AIHub reference sequences are pre-cut to the labeled motion
 * window; a user's own recording is bounded by button-press reaction time
 * instead, which routinely leaves a few "hand not moving yet" frames at the
 * start and "already stopped" frames at the end — DTW has to spend part of
 * its alignment budget absorbing that dead time, which drags the score down
 * even for an otherwise-correct attempt. Trims to the span between the
 * first and last frame whose change from its neighbor exceeds
 * MOTION_THRESHOLD, plus a little padding. Falls back to the untrimmed
 * sequence whenever the result would be ambiguous or too short (no motion
 * found at all, or trimming would leave too few frames) — worst case this
 * is a no-op, never a more aggressive cut than the untrimmed original.
 */
export function trimToMotion(sequence: number[][]): number[][] {
  if (sequence.length < MIN_TRIMMED_LENGTH) return sequence

  const frameCost: number[] = []
  for (let i = 1; i < sequence.length; i++) {
    frameCost.push(1 - cosineSimilarity(sequence[i - 1], sequence[i]))
  }

  let firstMoving = -1
  let lastMoving = -1
  for (let i = 0; i < frameCost.length; i++) {
    if (frameCost[i] > MOTION_THRESHOLD) {
      if (firstMoving === -1) firstMoving = i
      lastMoving = i
    }
  }
  if (firstMoving === -1) return sequence // no detected motion — leave it alone

  const start = Math.max(0, firstMoving - TRIM_PADDING)
  const end = Math.min(sequence.length, lastMoving + 1 + TRIM_PADDING)
  const trimmed = sequence.slice(start, end)
  return trimmed.length >= MIN_TRIMMED_LENGTH ? trimmed : sequence
}

/** Centered and scaled to unit length; a degenerate (all-equal) frame becomes all zeros, i.e. similarity 0. */
function centeredUnit(frame: number[]): number[] {
  const centered = centerVector(frame)
  let norm = 0
  for (const v of centered) norm += v * v
  if (norm === 0) return centered
  const inv = 1 / Math.sqrt(norm)
  return centered.map((v) => v * inv)
}

/**
 * Dynamic Time Warping between two sequences of hand vectors. Unlike a
 * single averaged vector, this compares the actual motion path — needed for
 * signs where the movement itself (not just one held hand shape) carries
 * the meaning. Sequences don't need to be the same length or speed; DTW
 * finds the best alignment between them.
 */
export function dtwAlignedSimilarity(rawA: number[][], rawB: number[][]): number {
  const n = rawA.length
  const m = rawB.length
  if (n === 0 || m === 0) return 0

  // Frames are compared as centered unit vectors (see centerVector for why
  // plain wrist-relative cosine can't tell different hand shapes apart), so
  // the per-frame cost is just 1 - dot product. Normalised once up front
  // instead of inside the n*m loop.
  const seqA = rawA.map(centeredUnit)
  const seqB = rawB.map(centeredUnit)
  const cost = (a: number[], b: number[]) => {
    let dot = 0
    for (let i = 0; i < a.length; i++) dot += a[i] * b[i]
    return 1 - dot
  }

  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity))
  // Tracks the actual number of steps taken to reach dp[i][j], since the
  // optimal warping path's real length varies (anywhere from max(n,m) to
  // n+m-1 depending on how much diagonal-stepping it uses) — dividing by a
  // fixed n+m systematically under-counts steps and inflates the average
  // similarity, more so for attempts whose length differs from the
  // reference's.
  const steps: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0))
  dp[0][0] = 0

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const c = cost(seqA[i - 1], seqB[j - 1])
      const candidates: [number, number][] = [
        [dp[i - 1][j], steps[i - 1][j]],
        [dp[i][j - 1], steps[i][j - 1]],
        [dp[i - 1][j - 1], steps[i - 1][j - 1]],
      ]
      let best = candidates[0]
      for (const candidate of candidates) if (candidate[0] < best[0]) best = candidate
      dp[i][j] = c + best[0]
      steps[i][j] = best[1] + 1
    }
  }

  const avgCost = dp[n][m] / steps[n][m]
  const avgSimilarity = 1 - avgCost
  return avgSimilarity
}

/**
 * Maps a DTW-aligned average similarity to a calibrated 0-100 score (see
 * WORD_SCORE_CURVE). Checks seqB's mirror image too and keeps whichever aligns
 * better, so left/right-handed signers score the same.
 */
export function dtwScore(seqA: number[][], seqB: number[][]): number {
  const direct = dtwAlignedSimilarity(seqA, seqB)
  const mirrored = dtwAlignedSimilarity(seqA, mirrorSequence(seqB))
  return wordSimilarityToScore(Math.max(direct, mirrored))
}

/**
 * Word-verification pass mark. On the cross-signer benchmark (150 words, the
 * app's own scoring code) this accepts ~89% of correct attempts and ~5% of
 * wrong words; the old raw-cosine score at its best pass mark accepted a
 * similar share of correct attempts but ~17% of wrong ones. A wrong word's
 * median score is now ~30 instead of ~86.
 */
export const WORD_MATCH_THRESHOLD = PASS_SCORE

// Same cut the build script uses to call a reference "healthy" (it actually moves).
const HEALTHY_MOTION = 0.001

/**
 * Which reference ids to score a word against: every signer's non-mirror
 * entry that really moves, or all of them when none do (better a weak
 * yardstick than none). Mirrors are skipped — dtwScore already checks them.
 */
export function pickScoringReferenceIds(targets: { id: string; motion?: number }[]): string[] {
  const real = targets.filter((t) => !t.id.endsWith('-mirror'))
  const healthy = real.filter((t) => (t.motion ?? 0) >= HEALTHY_MOTION)
  return (healthy.length > 0 ? healthy : real).map((t) => t.id)
}

/**
 * Scores a recording against every available signer's reference of the same
 * word and keeps the best. Signers differ in speed and style, so one take is
 * a noisy yardstick; a learner who matches *any* natural variant is accepted.
 * (Benchmarked against averaging the top two/three: the best-of-all score
 * separated right from wrong words more cleanly once the references were
 * built from the signing hand.)
 */
export function scoreAgainstReferences(recording: number[][], references: number[][][]): number {
  const trimmed = trimToMotion(recording)
  return Math.max(...references.map((reference) => dtwScore(trimmed, reference)))
}
