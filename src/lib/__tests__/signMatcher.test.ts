import { describe, expect, it } from 'vitest'
import { DEFAULT_MATCH_THRESHOLD, findBestMatch, matchAgainstReference } from '../signMatcher'
import { centeredCosineSimilarity, cosineSimilarity, mirrorVector } from '../handVector'
import { signReferences } from '../../data/signReferences'

const statics = signReferences.filter((r) => r.category !== 'word')

describe('static sign matching on the shipped references', () => {
  it('every sign passes against itself, and against its mirror image', () => {
    for (const ref of statics) {
      expect(matchAgainstReference(ref.vector, ref).isMatch).toBe(true)
      expect(matchAgainstReference(mirrorVector(ref.vector), ref).score).toBe(100)
    }
  })

  it('rarely lets one sign pass for another (it was 28% of pairs with the old (cos+1)/2 score)', () => {
    let pass = 0
    let total = 0
    for (const a of statics) {
      for (const b of statics) {
        if (a.label === b.label) continue
        total++
        if (matchAgainstReference(a.vector, b).score >= DEFAULT_MATCH_THRESHOLD) pass++
      }
    }
    expect(pass / total).toBeLessThan(0.05)
  })

  it('scores a typical wrong sign far below the pass mark, not in the 80s', () => {
    const scores: number[] = []
    for (const a of statics) {
      for (const b of statics) if (a.label !== b.label) scores.push(matchAgainstReference(a.vector, b).score)
    }
    scores.sort((x, y) => x - y)
    expect(scores[Math.floor(scores.length / 2)]).toBeLessThan(30)
  })

  it('centering pulls different signs apart compared with plain wrist-relative cosine', () => {
    const raw: number[] = []
    const centered: number[] = []
    for (const a of statics) {
      for (const b of statics) {
        if (a.label === b.label) continue
        raw.push(cosineSimilarity(a.vector, b.vector))
        centered.push(centeredCosineSimilarity(a.vector, b.vector))
      }
    }
    const median = (xs: number[]) => [...xs].sort((x, y) => x - y)[Math.floor(xs.length / 2)]
    expect(median(centered)).toBeLessThan(median(raw) - 0.15)
  })

  it('picks the right candidate and keeps the closest one even when nothing matches', () => {
    const target = statics[5]
    expect(findBestMatch(target.vector, statics).reference?.label).toBe(target.label)
    const none = findBestMatch(new Array(42).fill(0), statics)
    expect(none.reference).not.toBeNull()
    expect(none.isMatch).toBe(false)
  })
})
