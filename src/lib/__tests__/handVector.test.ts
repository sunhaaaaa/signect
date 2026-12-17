import { describe, expect, it } from 'vitest'
import type { NormalizedLandmark } from '@mediapipe/tasks-vision'
import {
  PASS_SCORE,
  applyScoreCurve,
  centerVector,
  centeredCosineSimilarity,
  cosineSimilarity,
  mirrorSequence,
  mirrorVector,
  normalizeLandmarksScaled,
  staticSimilarityToScore,
  STATIC_SCORE_CURVE,
  wordSimilarityToScore,
  WORD_SCORE_CURVE,
} from '../handVector'

// A hand laid out in square pixels, then "captured" the way MediaPipe reports
// it: x as a fraction of frame width, y as a fraction of frame height.
const W = 1280
const H = 720
const pixelHand = Array.from({ length: 21 }, (_, i) => ({ x: 400 + 13 * i + 5 * (i % 3), y: 300 + 9 * i - 4 * (i % 4) }))
const asLandmarks = (frameW: number, frameH: number): NormalizedLandmark[] =>
  pixelHand.map((p) => ({ x: p.x / frameW, y: p.y / frameH, z: 0, visibility: 1 }))

describe('normalizeLandmarksScaled', () => {
  const truth = normalizeLandmarksScaled(asLandmarks(1, 1))

  it('recovers square-pixel vectors when given the frame aspect ratio', () => {
    const corrected = normalizeLandmarksScaled(asLandmarks(W, H), W / H)
    corrected.forEach((v, i) => expect(v).toBeCloseTo(truth[i], 9))
  })

  it('is squashed horizontally without the correction', () => {
    const naive = normalizeLandmarksScaled(asLandmarks(W, H))
    expect(cosineSimilarity(naive, truth)).toBeLessThan(0.999)
  })

  it('does not depend on the camera resolution once corrected', () => {
    const a = normalizeLandmarksScaled(asLandmarks(640, 480), 640 / 480)
    const b = normalizeLandmarksScaled(asLandmarks(1920, 1080), 1920 / 1080)
    a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 9))
  })

  it('puts the wrist at the origin and the middle knuckle at unit distance', () => {
    const v = normalizeLandmarksScaled(asLandmarks(W, H), W / H)
    expect(v[0]).toBe(0)
    expect(v[1]).toBe(0)
    expect(Math.hypot(v[18], v[19])).toBeCloseTo(1, 9)
  })
})

describe('mirroring and scoring', () => {
  it('mirrorVector negates x only and is its own inverse', () => {
    const v = [1, 2, -3, 4]
    expect(mirrorVector(v)).toEqual([-1, 2, 3, 4])
    expect(mirrorVector(mirrorVector(v))).toEqual(v)
    expect(mirrorSequence([v, v])).toEqual([mirrorVector(v), mirrorVector(v)])
  })

  it('treats an empty or mismatched vector as no similarity instead of NaN', () => {
    expect(cosineSimilarity([1, 2, 3], [])).toBe(0)
    expect(cosineSimilarity([], [])).toBe(0)
    expect(cosineSimilarity([1, 2], [1, 2, 3])).toBe(0)
    expect(cosineSimilarity([1, 2, 3], [1, 2, 3])).toBeCloseTo(1, 9)
  })

})

describe('centered cosine', () => {
  // Two different hand shapes that share the "fingers radiate from the wrist" layout.
  const hand = (curl: number) =>
    Array.from({ length: 42 }, (_, i) => (i % 2 === 0 ? 0.2 + 0.05 * (i / 2) : 0.5 + 0.1 * (i / 2) - curl * Math.sin(i)))
  const open = hand(0)
  const curled = hand(0.35)

  it('puts the centroid at the origin', () => {
    const c = centerVector(open)
    const mx = c.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0) / 21
    const my = c.filter((_, i) => i % 2 === 1).reduce((a, b) => a + b, 0) / 21
    expect(mx).toBeCloseTo(0, 9)
    expect(my).toBeCloseTo(0, 9)
    expect(centerVector([])).toEqual([])
  })

  it('is 1 for the same shape, at any scale', () => {
    expect(centeredCosineSimilarity(open, open)).toBeCloseTo(1, 9)
    expect(centeredCosineSimilarity(open, open.map((v) => v * 2.5))).toBeCloseTo(1, 9)
  })

  it('rates a different shape lower than plain cosine does', () => {
    expect(centeredCosineSimilarity(open, curled)).toBeLessThan(cosineSimilarity(open, curled))
  })
})

describe('score calibration', () => {
  it('maps both decision boundaries to the same pass mark', () => {
    expect(staticSimilarityToScore(0.9)).toBe(PASS_SCORE)
    expect(wordSimilarityToScore(0.82)).toBe(PASS_SCORE)
  })

  it('anchors 1 at 100 and floors unrelated shapes at 0', () => {
    expect(staticSimilarityToScore(1)).toBe(100)
    expect(wordSimilarityToScore(1)).toBe(100)
    expect(staticSimilarityToScore(0.2)).toBe(0)
    expect(wordSimilarityToScore(-1)).toBe(0)
    expect(wordSimilarityToScore(5)).toBe(100)
  })

  it('never scores a clearly different shape near the pass mark (the old (cos+1)/2 gave 75+)', () => {
    expect(staticSimilarityToScore(0.55)).toBeLessThan(PASS_SCORE - 40)
    expect(wordSimilarityToScore(0.55)).toBeLessThan(PASS_SCORE - 40)
  })

  it('is monotonic along each curve', () => {
    for (const curve of [STATIC_SCORE_CURVE, WORD_SCORE_CURVE]) {
      let prev = -1
      for (let s = -0.2; s <= 1.0001; s += 0.01) {
        const score = applyScoreCurve(s, curve)
        expect(score).toBeGreaterThanOrEqual(prev)
        prev = score
      }
    }
  })
})
