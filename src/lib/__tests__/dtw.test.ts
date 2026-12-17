import { describe, expect, it } from 'vitest'
import {
  WORD_MATCH_THRESHOLD,
  dtwScore,
  pickScoringReferenceIds,
  scoreAgainstReferences,
  trimToMotion,
} from '../dtw'
import { mirrorSequence } from '../handVector'

// Frames that change shape over time, so the sequence really "moves".
const frame = (t: number) => Array.from({ length: 42 }, (_, i) => Math.sin(0.3 * i + 0.4 * t) + 0.2 * Math.cos(1.7 * i * t))
const moving = (n = 24, shift = 0) => Array.from({ length: n }, (_, t) => frame(t + shift))
const still = (n: number) => Array.from({ length: n }, () => frame(0))

describe('dtwScore', () => {
  it('scores a sequence against itself at the maximum', () => {
    expect(dtwScore(moving(), moving())).toBe(100)
  })

  it('treats a mirrored copy as the same sign (left- vs right-handed)', () => {
    expect(dtwScore(mirrorSequence(moving()), moving())).toBe(100)
  })

  it('tolerates a different speed of the same motion', () => {
    const slow = moving(24).flatMap((f) => [f, f]) // same path, half the speed
    expect(dtwScore(slow, moving(24))).toBeGreaterThan(98)
  })

  it('scores an unrelated motion lower than the same motion', () => {
    expect(dtwScore(moving(24, 40), moving())).toBeLessThan(dtwScore(moving(), moving()))
  })
})

describe('trimToMotion', () => {
  it('cuts the idle lead-in and lead-out around real motion', () => {
    const padded = [...still(12), ...moving(20), ...still(12)]
    const trimmed = trimToMotion(padded)
    expect(trimmed.length).toBeLessThan(padded.length)
    expect(trimmed.length).toBeGreaterThanOrEqual(20)
  })

  it('leaves a motionless or very short recording alone', () => {
    expect(trimToMotion(still(30))).toHaveLength(30)
    expect(trimToMotion(moving(3))).toHaveLength(3)
  })
})

describe('scoreAgainstReferences', () => {
  it('keeps the best score across every signer reference', () => {
    const good = moving()
    const bad = moving(24, 40)
    expect(scoreAgainstReferences(good, [bad, good])).toBe(100)
    expect(scoreAgainstReferences(good, [good, bad])).toBe(100)
  })

  it('passes a correct attempt and rejects an unrelated one at the word pass mark', () => {
    expect(scoreAgainstReferences(moving(), [moving()])).toBeGreaterThanOrEqual(WORD_MATCH_THRESHOLD)
    expect(scoreAgainstReferences(moving(24, 60), [moving()])).toBeLessThan(100)
  })

  it('scores a motion with different hand shapes far below the pass mark, not in the 80s', () => {
    let s = 12345
    const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32) - 0.5
    const other = Array.from({ length: 24 }, () => Array.from({ length: 42 }, () => rand()))
    expect(scoreAgainstReferences(other, [moving()])).toBeLessThan(WORD_MATCH_THRESHOLD - 30)
  })
})

describe('pickScoringReferenceIds', () => {
  it('skips mirrors and near-static references when healthy ones exist', () => {
    const ids = pickScoringReferenceIds([
      { id: 'a_REAL01', motion: 0.02 },
      { id: 'a_REAL01-mirror', motion: 0.02 },
      { id: 'a_REAL02', motion: 0 },
      { id: 'a_REAL03', motion: 0.004 },
    ])
    expect(ids).toEqual(['a_REAL01', 'a_REAL03'])
  })

  it('falls back to every non-mirror reference when none move', () => {
    const ids = pickScoringReferenceIds([
      { id: 'b_REAL01', motion: 0 },
      { id: 'b_REAL01-mirror', motion: 0 },
      { id: 'b_REAL02' },
    ])
    expect(ids).toEqual(['b_REAL01', 'b_REAL02'])
  })
})
